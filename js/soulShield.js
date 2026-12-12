(function (ns) {
  'use strict';

  /*
   * Soul Shield Registry
   * --------------------
   * Validates Riot IDs, enforces client-side rate limits (including the 14
   * souls/hour user quota), and guards every harvest with a fixed 1-hour Soul
   * Shield cooldown before reapCount can ever increment. Persistence is
   * delegated to ns.SoulStoreService so the app syncs globally via /api/souls
   * and falls back cleanly to localStorage offline.
   */

  var LEGACY_COOLDOWN_KEY = 'soul_harvester_shield_cooldown_v1';
  var HOURLY_QUOTA_KEY = 'soul_harvester_hourly_limit_v1';
  var HOUR_MS = 60 * 60 * 1000;

  var LIMITS = {
    minGameNameLen: 2,
    maxGameNameLen: 32,
    maxTagLen: 10,
    maxCrimeLen: 60,
    // Rate limits (client-side anti-spam)
    reapMinGapMs: 2500,
    reapWindowMs: 60 * 1000,
    reapMaxPerWindow: 6,
    searchMinGapMs: 500,
    searchWindowMs: 60 * 1000,
    searchMaxPerWindow: 20,
  };

  var URL_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
  var HTML_PATTERN = /<[^>]*>/;
  var CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;

  /**
   * Normalize a Riot ID into a stable lookup key.
   *   "  xXMidOrFeedXx  #NA1 " -> key "xxmidorfeedxx#na1", display "xXMidOrFeedXx#NA1"
   * Returns null for empty / unusable input.
   */
  function normalizeRiotId(raw) {
    if (raw === null || raw === undefined) return null;
    var str = String(raw);
    if (typeof str.normalize === 'function') str = str.normalize('NFKC');
    str = str.replace(CONTROL_CHARS, '').trim();
    if (!str) return null;

    var hashIdx = str.indexOf('#');
    var gameName = (hashIdx >= 0 ? str.slice(0, hashIdx) : str).replace(/\s+/g, ' ').trim();
    var tag = hashIdx >= 0 ? str.slice(hashIdx + 1).replace(/[\s#]+/g, '') : '';
    if (!gameName) return null;

    var display = tag ? gameName + '#' + tag : gameName;
    return {
      key: display.toLowerCase(),
      display: display,
      gameName: gameName,
      tag: tag,
      hasTag: Boolean(tag),
    };
  }

  /**
   * Strict input validation for Riot IDs (rejects malformed or spam payloads).
   * Returns { ok: true, id } or { ok: false, message }.
   */
  function validateRiotId(raw) {
    if (raw === null || raw === undefined) {
      return { ok: false, message: 'Speak a Riot ID for the lantern to claim.' };
    }
    var str = String(raw);
    if (typeof str.normalize === 'function') str = str.normalize('NFKC');
    str = str.replace(CONTROL_CHARS, '').trim();

    if (!str) {
      return { ok: false, message: 'Speak a Riot ID for the lantern to claim.' };
    }
    if (URL_PATTERN.test(str) || HTML_PATTERN.test(str)) {
      return { ok: false, message: 'The mist rejects links and stray runes. Enter a Riot ID only.' };
    }

    var hashCount = (str.match(/#/g) || []).length;
    if (hashCount > 1) {
      return { ok: false, message: 'Use a single # between GameName and TAG (e.g. Yasuo#EUW).' };
    }

    if (hashCount === 1) {
      var afterHash = str.slice(str.indexOf('#') + 1).replace(/\s+/g, '');
      if (!afterHash) {
        return { ok: false, message: 'Finish the #TAG after the hash (e.g. Name#NA1).' };
      }
      if (afterHash.length > LIMITS.maxTagLen || !/^[a-zA-Z0-9]+$/.test(afterHash)) {
        return { ok: false, message: 'Tags must be 1\u201310 letters or numbers (e.g. #EUW, #NA1).' };
      }
    }

    var id = normalizeRiotId(str);
    if (!id || id.gameName.length < LIMITS.minGameNameLen) {
      return { ok: false, message: 'That name is too faint for the lantern (at least 2 characters).' };
    }
    if (id.gameName.length > LIMITS.maxGameNameLen) {
      return { ok: false, message: 'Name is too long for the iron seal (max 32 characters).' };
    }

    return { ok: true, id: id };
  }

  function sanitizeCrime(rawCrime) {
    if (!rawCrime) return '';
    var cleaned = String(rawCrime)
      .replace(CONTROL_CHARS, '')
      .replace(HTML_PATTERN, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (URL_PATTERN.test(cleaned)) return '';
    return cleaned.slice(0, LIMITS.maxCrimeLen);
  }

  /** "19h 03m 12s" / "03m 12s" / "12s" */
  function formatCountdown(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var pad = function (n) {
      return n < 10 ? '0' + n : String(n);
    };
    if (h > 0) return h + 'h ' + pad(m) + 'm ' + pad(s) + 's';
    if (m > 0) return pad(m) + 'm ' + pad(s) + 's';
    return s + 's';
  }

  /** Lightweight sliding-window + minimum-gap client rate limiter. */
  function RateLimiter(minGapMs, windowMs, maxPerWindow) {
    this.minGapMs = minGapMs;
    this.windowMs = windowMs;
    this.maxPerWindow = maxPerWindow;
    this.timestamps = [];
  }

  RateLimiter.prototype.consume = function (now) {
    var ts = now || Date.now();
    var cutoff = ts - this.windowMs;
    this.timestamps = this.timestamps.filter(function (t) {
      return t > cutoff;
    });

    if (this.timestamps.length > 0) {
      var last = this.timestamps[this.timestamps.length - 1];
      var gapRemaining = this.minGapMs - (ts - last);
      if (gapRemaining > 0) {
        return { ok: false, retryAfterMs: gapRemaining };
      }
    }

    if (this.timestamps.length >= this.maxPerWindow) {
      var oldest = this.timestamps[0];
      var windowRemaining = this.windowMs - (ts - oldest);
      return { ok: false, retryAfterMs: Math.max(1000, windowRemaining) };
    }

    this.timestamps.push(ts);
    return { ok: true, retryAfterMs: 0 };
  };

  function SoulShieldRegistry(config, store) {
    this.config = config || ns.SOUL_SHIELD || {};
    this.cooldownMs = (this.config.cooldownHours || 1) * HOUR_MS;
    this.hourlyLimit = Math.max(1, Number(this.config.hourlyReapLimit) || 14);
    this.store = store || new ns.SoulStoreService();
    this.reapLimiter = new RateLimiter(LIMITS.reapMinGapMs, LIMITS.reapWindowMs, LIMITS.reapMaxPerWindow);
    this.searchLimiter = new RateLimiter(LIMITS.searchMinGapMs, LIMITS.searchWindowMs, LIMITS.searchMaxPerWindow);
    this.inFlight = {};
    this.dropLegacySettings();
  }

  SoulShieldRegistry.prototype.getHourlyQuotaStatus = function (nowMs) {
    var ts = nowMs || Date.now();
    var hourBucket = Math.floor(ts / HOUR_MS);
    var resetAt = (hourBucket + 1) * HOUR_MS;
    var used = 0;

    try {
      var raw = localStorage.getItem(HOURLY_QUOTA_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.hourBucket === hourBucket && typeof parsed.count === 'number') {
          used = Math.max(0, Math.floor(parsed.count));
        }
      }
    } catch (_err) {
      // ignore
    }

    return {
      hourBucket: hourBucket,
      used: used,
      limit: this.hourlyLimit,
      remaining: Math.max(0, this.hourlyLimit - used),
      resetAt: resetAt,
      retryAfterMs: Math.max(1000, resetAt - ts),
    };
  };

  SoulShieldRegistry.prototype.recordHourlyReap = function (nowMs) {
    var status = this.getHourlyQuotaStatus(nowMs);
    var nextUsed = status.used + 1;
    try {
      localStorage.setItem(
        HOURLY_QUOTA_KEY,
        JSON.stringify({ hourBucket: status.hourBucket, count: nextUsed })
      );
    } catch (_err) {
      // ignore
    }
    return {
      hourBucket: status.hourBucket,
      used: nextUsed,
      limit: status.limit,
      remaining: Math.max(0, status.limit - nextUsed),
      resetAt: status.resetAt,
      retryAfterMs: status.retryAfterMs,
    };
  };

  SoulShieldRegistry.prototype.syncHourlyQuotaFromServer = function (used, resetAt) {
    if (typeof used !== 'number') return;
    var ts = Date.now();
    var hourBucket = typeof resetAt === 'number' ? Math.floor((resetAt - 1) / HOUR_MS) : Math.floor(ts / HOUR_MS);
    try {
      localStorage.setItem(
        HOURLY_QUOTA_KEY,
        JSON.stringify({ hourBucket: hourBucket, count: Math.max(0, Math.floor(used)) })
      );
    } catch (_err) {
      // ignore
    }
  };

  SoulShieldRegistry.prototype.dropLegacySettings = function () {
    try {
      localStorage.removeItem(LEGACY_COOLDOWN_KEY);
    } catch (_err) {
      // ignore
    }
  };

  SoulShieldRegistry.prototype.getCooldownHours = function () {
    return this.cooldownMs / HOUR_MS;
  };

  SoulShieldRegistry.prototype.getStoreMode = function () {
    return this.store.getMode();
  };

  SoulShieldRegistry.prototype.getStoreModeLabel = function () {
    return this.store.getModeLabel();
  };

  SoulShieldRegistry.prototype.getShieldUntil = function (rec) {
    if (!rec) return 0;
    if (typeof rec.shieldUntil === 'number' && rec.shieldUntil > 0) {
      return rec.shieldUntil;
    }
    return typeof rec.reapedAt === 'number' ? rec.reapedAt + this.cooldownMs : 0;
  };

  SoulShieldRegistry.prototype.buildStatus = function (id, rec) {
    if (!rec) {
      return { id: id, status: 'unknown', record: null, remainingMs: 0 };
    }
    rec.shieldUntil = this.getShieldUntil(rec);
    var remainingMs = Math.max(0, rec.shieldUntil - Date.now());
    return {
      id: id,
      status: remainingMs > 0 ? 'shielded' : 'vulnerable',
      record: rec,
      remainingMs: remainingMs,
    };
  };

  /**
   * Search the store for an exact Riot ID.
   * Returns Promise<{ ok, reason?, message?, retryAfterMs?, status? }>.
   */
  SoulShieldRegistry.prototype.lookup = function (rawRiotId, opts) {
    var skipRateLimit = opts && opts.skipRateLimit;
    var validation = validateRiotId(rawRiotId);
    if (!validation.ok) {
      return Promise.resolve({ ok: false, reason: 'invalid', message: validation.message });
    }

    if (!skipRateLimit) {
      var rate = this.searchLimiter.consume();
      if (!rate.ok) {
        var secs = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
        return Promise.resolve({
          ok: false,
          reason: 'rate_limited',
          retryAfterMs: rate.retryAfterMs,
          message: 'The mist is swirling too fast. Peer again in ' + secs + 's.',
        });
      }
    }

    var self = this;
    var id = validation.id;
    return this.store.searchSoulRecords(id.display).then(function (matches) {
      var rec = null;
      if (Array.isArray(matches)) {
        for (var i = 0; i < matches.length; i++) {
          if (matches[i] && matches[i].key === id.key) {
            rec = matches[i];
            break;
          }
        }
      }
      return { ok: true, status: self.buildStatus(id, rec) };
    });
  };

  /**
   * Attempt to reap a soul.
   * 1) Validates Riot ID, ritual, region, and crime text
   * 2) Enforces client-side rate limit, 14/hour user quota & per-key in-flight lock
   * 3) Reads current record via getSoulRecord(key) and enforces 1h cooldown
   *    BEFORE incrementing reapCount or calling upsertSoulRecord
   */
  SoulShieldRegistry.prototype.tryReap = function (rawRiotId, ritualId, crime, region, reaper) {
    var validation = validateRiotId(rawRiotId);
    if (!validation.ok) {
      return Promise.resolve({ ok: false, reason: 'invalid', message: validation.message });
    }

    var id = validation.id;
    if (this.inFlight[id.key]) {
      return Promise.resolve({
        ok: false,
        reason: 'rate_limited',
        retryAfterMs: 1000,
        message: 'A ritual for this soul is already underway.',
      });
    }

    var hourly = this.getHourlyQuotaStatus();
    if (hourly.used >= hourly.limit) {
      return Promise.resolve({
        ok: false,
        reason: 'hourly_limit',
        retryAfterMs: hourly.retryAfterMs,
        hourly: hourly,
        message:
          'Hourly harvest limit reached (' +
          hourly.limit +
          '/' +
          hourly.limit +
          '). The lantern resets in ' +
          formatCountdown(hourly.retryAfterMs) +
          '.',
      });
    }

    var rate = this.reapLimiter.consume();
    if (!rate.ok) {
      var secs = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
      return Promise.resolve({
        ok: false,
        reason: 'rate_limited',
        retryAfterMs: rate.retryAfterMs,
        message: 'Steady your scythe, reaper \u2014 wait ' + secs + 's before the next harvest.',
      });
    }

    var validRitual =
      ns.RITUALS &&
      ns.RITUALS.some(function (r) {
        return r.id === ritualId;
      });
    var safeRitualId = validRitual ? ritualId : ns.RITUALS[0].id;
    var safeRegion = ns.getRegion && ns.getRegion(region) ? ns.getRegion(region).id : null;
    var safeCrime = sanitizeCrime(crime);
    var safeReaperKey = reaper && reaper.key ? String(reaper.key) : null;
    var safeReaperRiotId = reaper && reaper.riotId ? String(reaper.riotId) : null;
    var safeReaperRegion =
      reaper && reaper.region && ns.getRegion && ns.getRegion(reaper.region)
        ? ns.getRegion(reaper.region).id
        : null;

    var self = this;
    this.inFlight[id.key] = true;

    return this.store
      .getSoulRecord(id.key)
      .then(function (existing) {
        var currentStatus = self.buildStatus(id, existing);

        // Enforce cooldown BEFORE incrementing reapCount
        if (currentStatus.status === 'shielded') {
          return { ok: false, reason: 'shielded', status: currentStatus };
        }

        var now = Date.now();
        var kalistaCfg = ns.KALISTA_EVENT || { chance: 0.01, protectionHours: 12 };
        var karthusCfg = ns.KARTHUS_EVENT || { chance: 0.01, bonusSouls: 3 };
        var isOfflineMode = self.getStoreMode() !== 'remote';
        var forceKalista = Boolean(ns._forceNextKalista);
        var forceKarthus = Boolean(ns._forceNextKarthus);
        if (forceKalista) ns._forceNextKalista = false;
        if (forceKarthus) ns._forceNextKarthus = false;

        // Mutually exclusive exact 1% partitioned RNG roll:
        // [0.00, 0.01) Kalista Fate's Call | [0.01, 0.02) Karthus Requiem | [0.02, 1.00) Normal
        var offlineRoll = Math.random();
        var kalistaChance = kalistaCfg.chance || 0.01;
        var karthusChance = karthusCfg.chance || 0.01;
        var offlineKalistaRoll = isOfflineMode && (forceKalista || (!forceKarthus && offlineRoll < kalistaChance));
        var offlineKarthusRoll =
          isOfflineMode &&
          !offlineKalistaRoll &&
          (forceKarthus || (offlineRoll >= kalistaChance && offlineRoll < kalistaChance + karthusChance));

        var payload;
        if (offlineKalistaRoll) {
          var kalistaMs = (kalistaCfg.protectionHours || 12) * HOUR_MS;
          payload = {
            key: id.key,
            riotId: id.display,
            region: safeRegion || (existing ? existing.region || null : null),
            reapedAt: existing && typeof existing.reapedAt === 'number' ? existing.reapedAt : now,
            shieldUntil: now + kalistaMs,
            shieldType: 'kalista',
            protectedBy: 'kalista',
            protectedAt: now,
            kalistaSaved: true,
            reapCount: existing && typeof existing.reapCount === 'number' ? existing.reapCount : 0,
            lastCrime: existing && existing.lastCrime ? existing.lastCrime : safeCrime,
            lastRitual: existing && existing.lastRitual ? existing.lastRitual : safeRitualId,
            lastReaperKey: existing ? existing.lastReaperKey || null : null,
            lastReaperRiotId: existing ? existing.lastReaperRiotId || null : null,
            lastReaperRegion: existing ? existing.lastReaperRegion || null : null,
          };
        } else {
          var bonusSouls = offlineKarthusRoll ? karthusCfg.bonusSouls || 3 : 1;
          payload = {
            key: id.key,
            riotId: id.display,
            region: safeRegion || (existing ? existing.region || null : null),
            reapedAt: now,
            shieldUntil: now + self.cooldownMs,
            shieldType: 'standard',
            protectedBy: null,
            protectedAt: null,
            karthusRequiem: offlineKarthusRoll,
            bonusSouls: bonusSouls,
            reapCount: (existing ? existing.reapCount || 0 : 0) + bonusSouls,
            lastCrime: safeCrime || (existing ? existing.lastCrime || '' : ''),
            lastRitual: offlineKarthusRoll ? 'karthus_requiem' : safeRitualId,
            lastReaperKey: safeReaperKey,
            lastReaperRiotId: safeReaperRiotId,
            lastReaperRegion: safeReaperRegion,
          };
        }

        return self.store.upsertSoulRecord(id.key, payload).then(
          function (saved) {
            if (saved && saved.kalistaSaved) {
              return {
                ok: false,
                prevented: true,
                reason: 'kalista_saved',
                record: saved,
                status: self.buildStatus(id, saved),
                hourly: hourly,
              };
            }
            var nextHourly = self.recordHourlyReap(now);
            var isKarthus = Boolean(saved && saved.karthusRequiem);
            return {
              ok: true,
              karthusRequiem: isKarthus,
              bonusSouls: isKarthus ? Number(saved.bonusSouls) || 3 : 1,
              record: saved,
              status: self.buildStatus(id, saved),
              hourly: nextHourly,
            };
          },
          function (err) {
            if (err && err.isDomainError && err.code === 'shielded' && err.record) {
              return {
                ok: false,
                reason: 'shielded',
                status: self.buildStatus(id, err.record),
              };
            }
            if (err && err.isDomainError && err.code === 'hourly_limit') {
              var retryMs = Math.max(1000, Number(err.retryAfterMs) || hourly.retryAfterMs);
              var lim = Number(err.limit) || self.hourlyLimit;
              self.syncHourlyQuotaFromServer(Number(err.used) || lim, err.resetAt);
              return {
                ok: false,
                reason: 'hourly_limit',
                retryAfterMs: retryMs,
                message:
                  'Hourly harvest limit reached (' +
                  lim +
                  '/' +
                  lim +
                  '). The lantern resets in ' +
                  formatCountdown(retryMs) +
                  '.',
              };
            }
            throw err;
          }
        );
      })
      .then(
        function (result) {
          delete self.inFlight[id.key];
          return result;
        },
        function (err) {
          delete self.inFlight[id.key];
          throw err;
        }
      );
  };

  /**
   * Clean pasted League of Legends lobby / chat lines into a bare Riot ID:
   *   "Yasuo010Spike #EUW joined the lobby"   -> "Yasuo010Spike#EUW"
   *   "[12:34] Faker #KR1 (Ahri): ff15"       -> "Faker#KR1"
   *   "TheBausffs #EUW left the lobby"        -> "TheBausffs#EUW"
   */
  function cleanLeagueChatPaste(raw) {
    if (raw === null || raw === undefined) return '';
    var text = String(raw);
    if (typeof text.normalize === 'function') text = text.normalize('NFKC');
    // Take first non-empty line if multiple lines were copied from lobby chat
    var lines = text.split(/\r?\n/);
    var line = '';
    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].replace(CONTROL_CHARS, '').trim();
      if (trimmed) {
        line = trimmed;
        break;
      }
    }
    if (!line) return '';

    // Strip optional chat timestamp prefix like "[12:34]" or "12:34 "
    line = line.replace(/^\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*/, '');
    // Strip League lobby join/leave/system suffixes
    line = line.replace(/\s+(joined|left)\s+the\s+(lobby|room|chat).*$/i, '');
    // Strip champion tag + chat message (e.g. "Faker #KR1 (Ahri): ff15" or "Faker #KR1: ff15")
    line = line.replace(/\s*\([^)]*\)\s*:.*$/, '');
    line = line.replace(/\s*:.*$/, '');
    // Collapse whitespace around #TAG (e.g. "TheBausffs  #EUW" -> "TheBausffs#EUW")
    line = line.replace(/\s*#\s*([a-zA-Z0-9]{1,10})\b.*$/, '#$1');
    return line.replace(/\s+/g, ' ').trim();
  }

  ns.cleanLeagueChatPaste = cleanLeagueChatPaste;
  ns.normalizeRiotId = normalizeRiotId;
  ns.validateRiotId = validateRiotId;
  ns.sanitizeCrime = sanitizeCrime;
  ns.formatCountdown = formatCountdown;
  ns.SoulShieldRegistry = SoulShieldRegistry;
})((window.SoulHarvester = window.SoulHarvester || {}));
