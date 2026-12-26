(function (ns) {
  'use strict';

  var LEGACY_COOLDOWN_KEY = 'soul_harvester_shield_cooldown_v1';
  var HOURLY_QUOTA_KEY = 'soul_harvester_hourly_limit_v1';
  var VIEGO_STATE_KEY = 'soul_harvester_viego_v1';
  var WISP_EMPOWERED_KEY = 'soul_harvester_wisp_empowered_v1';
  var HOUR_MS = 60 * 60 * 1000;

  var LIMITS = {
    minGameNameLen: 2,
    maxGameNameLen: 32,
    maxTagLen: 10,
    maxCrimeLen: 60,
    reapMinGapMs: 700,
    reapWindowMs: 60 * 1000,
    reapMaxPerWindow: 25,
    searchMinGapMs: 500,
    searchWindowMs: 60 * 1000,
    searchMaxPerWindow: 20,
  };

  function cleanUnicode(raw) {
    var str = String(raw);
    if (typeof str.normalize === 'function') str = str.normalize('NFKC');
    return str.replace(ns.utils.CONTROL_CHARS, '').trim();
  }

  function normalizeRiotId(raw) {
    if (raw === null || raw === undefined) return null;
    var str = cleanUnicode(raw);
    if (!str) return null;

    var hashIdx = str.indexOf('#');
    var gameName = (hashIdx >= 0 ? str.slice(0, hashIdx) : str).replace(/\s+/g, ' ').trim();
    var tag = hashIdx >= 0 ? str.slice(hashIdx + 1).replace(/[\s#]+/g, '') : '';
    if (!gameName) return null;

    var display = tag ? gameName + '#' + tag : gameName;
    return { key: display.toLowerCase(), display: display, gameName: gameName, tag: tag, hasTag: Boolean(tag) };
  }

  function validateRiotId(raw) {
    if (raw === null || raw === undefined) {
      return { ok: false, message: 'Speak a Riot ID for the lantern to claim.' };
    }
    var str = cleanUnicode(raw);
    if (!str) return { ok: false, message: 'Speak a Riot ID for the lantern to claim.' };
    if (ns.utils.URL_PATTERN.test(str) || ns.utils.HTML_PATTERN.test(str)) {
      return { ok: false, message: 'The mist rejects links and stray runes. Enter a Riot ID only.' };
    }

    var hashCount = (str.match(/#/g) || []).length;
    if (hashCount > 1) {
      return { ok: false, message: 'Use a single # between GameName and TAG (e.g. Yasuo#EUW).' };
    }
    if (hashCount === 1) {
      var afterHash = str.slice(str.indexOf('#') + 1).replace(/\s+/g, '');
      if (!afterHash) return { ok: false, message: 'Finish the #TAG after the hash (e.g. Name#NA1).' };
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
    return ns.utils.sanitizeText(rawCrime, LIMITS.maxCrimeLen, '', true);
  }

  function formatCountdown(ms) {
    var total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    if (h > 0) return h + 'h ' + pad(m) + 'm ' + pad(s) + 's';
    if (m > 0) return pad(m) + 'm ' + pad(s) + 's';
    return s + 's';
  }

  function cleanLeagueChatPaste(raw) {
    if (raw === null || raw === undefined) return '';
    var lines = String(raw).split(/\r?\n/);
    var line = '';
    for (var i = 0; i < lines.length; i++) {
      var trimmed = cleanUnicode(lines[i]);
      if (trimmed) {
        line = trimmed;
        break;
      }
    }
    if (!line) return '';

    line = line.replace(/^\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*/, '');
    line = line.replace(/\s+(joined|left)\s+the\s+(lobby|room|chat).*$/i, '');
    line = line.replace(/\s*\([^)]*\)\s*:.*$/, '');
    line = line.replace(/\s*:.*$/, '');
    line = line.replace(/\s*#\s*([a-zA-Z0-9]{1,10})\b.*$/, '#$1');
    return line.replace(/\s+/g, ' ').trim();
  }

  function formatHourlyLimitMessage(limit, retryAfterMs) {
    return (
      'Hourly harvest limit reached (' + limit + '/' + limit + '). The lantern resets in ' +
      formatCountdown(retryAfterMs) + '.'
    );
  }

  /* ---- Sliding-Window Rate Limiter ---- */

  function RateLimiter(minGapMs, windowMs, maxPerWindow) {
    this.minGapMs = minGapMs;
    this.windowMs = windowMs;
    this.maxPerWindow = maxPerWindow;
    this.timestamps = [];
  }

  RateLimiter.prototype.check = function (now) {
    var ts = now || Date.now();
    var cutoff = ts - this.windowMs;
    this.timestamps = this.timestamps.filter(function (t) { return t > cutoff; });

    if (this.timestamps.length > 0) {
      var gap = this.minGapMs - (ts - this.timestamps[this.timestamps.length - 1]);
      if (gap > 0) return { ok: false, retryAfterMs: gap };
    }
    if (this.timestamps.length >= this.maxPerWindow) {
      return { ok: false, retryAfterMs: Math.max(1000, this.windowMs - (ts - this.timestamps[0])) };
    }
    return { ok: true, retryAfterMs: 0, ts: ts };
  };

  RateLimiter.prototype.consume = function (now) {
    var res = this.check(now);
    if (res.ok) this.timestamps.push(res.ts);
    return res;
  };

  function isLocalDevHost() {
    if (typeof window === 'undefined' || !window.location) return false;
    var proto = window.location.protocol;
    var host = String(window.location.hostname || '').toLowerCase();
    return proto === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }

  /* ---- Soul Shield Registry ---- */

  function SoulShieldRegistry(config, store) {
    this.config = config || ns.SOUL_SHIELD || {};
    this.baseCooldownMs = (this.config.cooldownHours || 1) * HOUR_MS;
    this.cooldownMs = this.baseCooldownMs;
    this.isLocalDev = isLocalDevHost();
    this.baseHourlyLimit = this.isLocalDev ? 1000 : Math.max(1, Number(this.config.hourlyReapLimit) || 14);
    this.hourlyLimit = this.baseHourlyLimit;
    this.shopHourlyBonus = 0;
    this.bonuses = { rareChanceBonus: 0, shieldReductionMs: 0, hourlyLimitBonus: 0, viegoEchoBonus: 0, twinHarvestChance: 0 };
    this.store = store || new ns.SoulStoreService();
    this.reapLimiter = this.isLocalDev
      ? new RateLimiter(400, LIMITS.reapWindowMs, 1000)
      : new RateLimiter(LIMITS.reapMinGapMs, LIMITS.reapWindowMs, LIMITS.reapMaxPerWindow);
    this.searchLimiter = new RateLimiter(LIMITS.searchMinGapMs, LIMITS.searchWindowMs, LIMITS.searchMaxPerWindow);
    this.inFlight = {};
    this._previewViegoOverride = null;
    ns.utils.storage.remove(LEGACY_COOLDOWN_KEY);
  }

  SoulShieldRegistry.prototype.getHourlyQuotaStatus = function (nowMs) {
    var ts = nowMs || Date.now();
    var hourBucket = Math.floor(ts / HOUR_MS);
    var resetAt = (hourBucket + 1) * HOUR_MS;
    var parsed = ns.utils.storage.getJson(HOURLY_QUOTA_KEY, null);
    var used = 0;

    if (parsed && typeof parsed.count === 'number') {
      // Support server resetAt directly so small client/server clock skew never resets display to 0
      var matchesServerWindow = typeof parsed.resetAt === 'number' && parsed.resetAt > ts;
      if (matchesServerWindow || parsed.hourBucket === hourBucket) {
        used = Math.max(0, Math.floor(parsed.count));
        if (matchesServerWindow) resetAt = parsed.resetAt;
      }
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
    ns.utils.storage.setJson(HOURLY_QUOTA_KEY, {
      hourBucket: status.hourBucket,
      resetAt: status.resetAt,
      count: nextUsed,
    });
    return Object.assign({}, status, {
      used: nextUsed,
      remaining: Math.max(0, status.limit - nextUsed),
    });
  };

  SoulShieldRegistry.prototype.setAccountBonuses = function (bonuses) {
    var b = bonuses && typeof bonuses === 'object' ? bonuses : {};
    this.bonuses = {
      rareChanceBonus: Number(b.rareChanceBonus) || 0,
      shieldReductionMs: Number(b.shieldReductionMs) || 0,
      hourlyLimitBonus: Math.max(0, Math.floor(Number(b.hourlyLimitBonus) || 0)),
      viegoEchoBonus: Number(b.viegoEchoBonus) || 0,
      twinHarvestChance: Number(b.twinHarvestChance) || 0,
    };
    this.cooldownMs = Math.max(5 * 60 * 1000, this.baseCooldownMs - this.bonuses.shieldReductionMs);
    this.hourlyLimit = this.baseHourlyLimit + this.bonuses.hourlyLimitBonus + (this.shopHourlyBonus || 0);
  };

  SoulShieldRegistry.prototype.setShopHourlyBonus = function (bonus) {
    this.shopHourlyBonus = Math.max(0, Math.floor(Number(bonus) || 0));
    this.hourlyLimit = this.baseHourlyLimit + this.bonuses.hourlyLimitBonus + this.shopHourlyBonus;
  };

  SoulShieldRegistry.prototype.syncHourlyQuotaFromServer = function (used, resetAt, serverLimit) {
    if (typeof used !== 'number') return;
    if (!this.isLocalDev && typeof serverLimit === 'number' && serverLimit >= 1) {
      this.hourlyLimit = Math.floor(serverLimit);
    }
    var ts = Date.now();
    var hourBucket = Math.floor(ts / HOUR_MS);
    ns.utils.storage.setJson(HOURLY_QUOTA_KEY, {
      hourBucket: hourBucket,
      resetAt: typeof resetAt === 'number' && resetAt > ts ? resetAt : (hourBucket + 1) * HOUR_MS,
      count: Math.max(0, Math.floor(used)),
    });
  };

  SoulShieldRegistry.prototype.getViegoState = function (nowMs) {
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var hourly = this.getHourlyQuotaStatus(ts);
    var inactive = {
      active: false,
      hourBucket: hourly.hourBucket,
      resetAt: hourly.resetAt,
      triggeredAt: null,
      triggeredTarget: null,
      doubleProcs: 0,
      reapsUnderViego: 0,
      remainingReaps: hourly.remaining,
    };

    if (this._previewViegoOverride && this._previewViegoOverride.active) {
      return Object.assign({}, inactive, this._previewViegoOverride, { remainingReaps: Math.max(1, hourly.remaining) });
    }
    if (hourly.used >= hourly.limit) return inactive;

    var parsed = ns.utils.storage.getJson(VIEGO_STATE_KEY, null);
    var matchesWindow =
      parsed &&
      parsed.active &&
      ((typeof parsed.resetAt === 'number' && parsed.resetAt > ts) || parsed.hourBucket === hourly.hourBucket);
    if (!matchesWindow) return inactive;

    return {
      active: true,
      hourBucket: hourly.hourBucket,
      resetAt: typeof parsed.resetAt === 'number' && parsed.resetAt > ts ? parsed.resetAt : hourly.resetAt,
      triggeredAt: typeof parsed.triggeredAt === 'number' ? parsed.triggeredAt : ts,
      triggeredTarget: parsed.triggeredTarget || null,
      doubleProcs: Math.max(0, Number(parsed.doubleProcs) || 0),
      reapsUnderViego: Math.max(0, Number(parsed.reapsUnderViego) || 0),
      remainingReaps: hourly.remaining,
    };
  };

  SoulShieldRegistry.prototype.saveViegoState = function (viegoState) {
    this._previewViegoOverride = null;
    if (!viegoState || !viegoState.active) {
      ns.utils.storage.remove(VIEGO_STATE_KEY);
      return;
    }
    ns.utils.storage.setJson(VIEGO_STATE_KEY, viegoState);
  };

  SoulShieldRegistry.prototype.setPreviewViegoState = function (viegoState) {
    this._previewViegoOverride = viegoState && viegoState.active ? Object.assign({}, viegoState) : null;
  };

  SoulShieldRegistry.prototype.clearViegoState = function () {
    this.saveViegoState(null);
  };

  SoulShieldRegistry.prototype.isWispEmpowered = function () {
    return ns.utils.storage.get(WISP_EMPOWERED_KEY, '0') === '1';
  };

  SoulShieldRegistry.prototype.setWispEmpowered = function (active) {
    if (active) ns.utils.storage.set(WISP_EMPOWERED_KEY, '1');
    else ns.utils.storage.remove(WISP_EMPOWERED_KEY);
  };

  SoulShieldRegistry.prototype.syncActorStatusFromServer = function (statusData) {
    if (!statusData || typeof statusData !== 'object') return this.getViegoState();
    if (statusData.bonuses && typeof statusData.bonuses === 'object') {
      this.setAccountBonuses(statusData.bonuses);
    }
    if (statusData.hourly && typeof statusData.hourly.used === 'number') {
      this.syncHourlyQuotaFromServer(statusData.hourly.used, statusData.hourly.resetAt, statusData.hourly.limit);
    }
    if (statusData.viego && typeof statusData.viego === 'object') {
      this.saveViegoState(statusData.viego.active ? statusData.viego : null);
    }
    if (typeof statusData.wispEmpowered === 'boolean') {
      this.setWispEmpowered(statusData.wispEmpowered);
    }
    return this.getViegoState();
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
    if (typeof rec.shieldUntil === 'number' && rec.shieldUntil > 0) return rec.shieldUntil;
    return typeof rec.reapedAt === 'number' ? rec.reapedAt + this.cooldownMs : 0;
  };

  SoulShieldRegistry.prototype.buildStatus = function (id, rec) {
    if (!rec) return { id: id, status: 'unknown', record: null, remainingMs: 0 };
    var shieldUntil = this.getShieldUntil(rec);
    var copy = Object.assign({}, rec, { shieldUntil: shieldUntil });
    var remainingMs = Math.max(0, shieldUntil - Date.now());
    return {
      id: id,
      status: remainingMs > 0 ? 'shielded' : 'vulnerable',
      record: copy,
      remainingMs: remainingMs,
    };
  };

  SoulShieldRegistry.prototype.lookup = function (rawRiotId, opts) {
    var validation = validateRiotId(rawRiotId);
    if (!validation.ok) return Promise.resolve({ ok: false, reason: 'invalid', message: validation.message });

    if (!(opts && opts.skipRateLimit)) {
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

  SoulShieldRegistry.prototype.rollOfflineEncounter = function (now, hourly, id) {
    var forceKalista = Boolean(ns._forceNextKalista);
    var forceKarthus = Boolean(ns._forceNextKarthus);
    var forceViego = Boolean(ns._forceNextViego);
    var forceViegoDouble = Boolean(ns._forceNextViegoDouble);
    var forceSenna = Boolean(ns._forceNextSenna);
    ns._forceNextKalista = false;
    ns._forceNextKarthus = false;
    ns._forceNextViego = false;
    ns._forceNextViegoDouble = false;
    ns._forceNextSenna = false;

    var activeViego = this.getViegoState(now);
    var remainingAfterReap = Math.max(0, hourly.limit - (hourly.used + 1));
    var viegoCfg = ns.VIEGO_EVENT || { doubleChance: 0.1 };
    var res = {
      kalista: false,
      karthus: false,
      viegoTriggered: false,
      viegoDouble: false,
      viegoEnded: false,
      senna: false,
      nextViego: null,
    };

    var isForcedTest = Boolean(forceKalista || forceKarthus || forceViego || forceViegoDouble || forceSenna);

    if (activeViego.active && !forceKalista && !forceKarthus) {
      if (!isForcedTest && typeof ns.rollKindredIntervention === 'function') {
        var viegoKindred = ns.rollKindredIntervention({
          encounter: null,
          viegoActive: true,
          extraChance: (ns.shop && typeof ns.shop.getHubrisKindredBonus === 'function') ? ns.shop.getHubrisKindredBonus() : 0,
        });
        if (viegoKindred && viegoKindred.triggered) {
          return {
            kalista: false,
            karthus: false,
            viegoTriggered: false,
            viegoDouble: false,
            viegoEnded: true,
            nextViego: {
              active: false,
              hourBucket: hourly.hourBucket,
              resetAt: hourly.resetAt,
              triggeredAt: null,
              triggeredTarget: null,
              doubleProcs: 0,
              reapsUnderViego: 0,
              remainingReaps: remainingAfterReap,
            },
            kindredDenied: true,
            kindredInterrupted: 'viego',
          };
        }
      }
      var echoChance = (viegoCfg.doubleChance || 0.1) + ((this.bonuses && this.bonuses.viegoEchoBonus) || 0);
      res.viegoDouble = forceViegoDouble || Math.random() < echoChance;
      var stillActive = remainingAfterReap > 0;
      res.viegoEnded = !stillActive;
      res.nextViego = {
        active: stillActive,
        hourBucket: hourly.hourBucket,
        resetAt: hourly.resetAt,
        triggeredAt: activeViego.triggeredAt,
        triggeredTarget: activeViego.triggeredTarget,
        doubleProcs: activeViego.doubleProcs + (res.viegoDouble ? 1 : 0),
        reapsUnderViego: activeViego.reapsUnderViego + 1,
        remainingReaps: remainingAfterReap,
      };
      return res;
    }

    if (ns.shop && typeof ns.shop.ensureHexplateResolved === 'function') {
      ns.shop.ensureHexplateResolved(now);
    }

    var encounter = forceKalista
      ? 'kalista'
      : forceKarthus
        ? 'karthus'
        : forceSenna
          ? 'senna'
          : forceViego
            ? 'viego'
            : typeof ns.rollTwoStageEncounter === 'function'
              ? ns.rollTwoStageEncounter({
                  nowMs: now,
                  isSurge:
                    (typeof document !== 'undefined' && document.body && document.body.classList.contains('morde-event-active')) ||
                    (ns.isBlackMistSurgeActive ? ns.isBlackMistSurgeActive(now) : false),
                  allowViego: remainingAfterReap > 0,
                  allowSenna: Boolean(ns.shop && typeof ns.shop.isSennaUnlocked === 'function' && ns.shop.isSennaUnlocked()),
                  rareChanceBonus:
                    ((this.bonuses && this.bonuses.rareChanceBonus) || 0) +
                    (ns.shop && typeof ns.shop.getUpgradeRareBonus === 'function' ? ns.shop.getUpgradeRareBonus() : 0) +
                    (ns.shop && typeof ns.shop.getDeathsDanceRareBonus === 'function'
                      ? ns.shop.getDeathsDanceRareBonus(now)
                      : 0) +
                    (ns.shop && typeof ns.shop.hasFrozenHeartBuff === 'function' && ns.shop.hasFrozenHeartBuff() ? 0.015 : 0) +
                    (ns.shop && typeof ns.shop.getHexplateMode === 'function' && ns.shop.getHexplateMode(now) === 'omen_pulse' ? 0.03 : 0) +
                    (ns.shop && typeof ns.shop.hasEquipped === 'function' && ns.shop.hasEquipped('sundered_sky') ? 0.01 : 0) +
                    (ns.shop && typeof ns.shop.isMuramanaTransformed === 'function' && ns.shop.isMuramanaTransformed() ? 0.01 : 0),
                  stage1Multiplier:
                    ns.shop && typeof ns.shop.isSunderedSkyOpener === 'function' && ns.shop.isSunderedSkyOpener(hourly.used, now) ? 2 : 1,
                  skipStage1: Boolean(ns.shop && typeof ns.shop.hasGoldenChampBuff === 'function' && ns.shop.hasGoldenChampBuff()),
                })
              : null;

    // Separate, independent Kindred wildcard roll (bypasses Viego lock & never dilutes Kalista/Karthus/Viego odds)
    if (!isForcedTest && typeof ns.rollKindredIntervention === 'function') {
      var kindredRoll = ns.rollKindredIntervention({
        encounter: encounter,
        viegoActive: false,
        extraChance: (ns.shop && typeof ns.shop.getHubrisKindredBonus === 'function') ? ns.shop.getHubrisKindredBonus() : 0,
      });
      if (kindredRoll && kindredRoll.triggered) {
        return {
          kalista: false,
          karthus: false,
          viegoTriggered: false,
          viegoDouble: false,
          viegoEnded: false,
          nextViego: null,
          kindredDenied: true,
          kindredInterrupted: kindredRoll.interrupted || 'normal',
        };
      }
    }

    if (encounter === 'kalista') {
      res.kalista = true;
    } else if (encounter === 'karthus') {
      res.karthus = true;
    } else if (encounter === 'senna') {
      res.senna = true;
    } else if (encounter === 'viego') {
      res.viegoTriggered = true;
      var canPersist = remainingAfterReap > 0;
      res.viegoEnded = !canPersist;
      res.nextViego = {
        active: canPersist,
        hourBucket: hourly.hourBucket,
        resetAt: hourly.resetAt,
        triggeredAt: now,
        triggeredTarget: id.display,
        doubleProcs: 0,
        reapsUnderViego: 0,
        remainingReaps: remainingAfterReap,
      };
    }
    return res;
  };

  SoulShieldRegistry.prototype.buildReapPayload = function (opts) {
    var now = opts.now;
    var existing = opts.existing;
    var id = opts.id;
    var roll = opts.roll;
    var kalistaCfg = ns.KALISTA_EVENT || { protectionHours: 12 };
    var karthusCfg = ns.KARTHUS_EVENT || { bonusSouls: 3 };

    if (roll && roll.kindredDenied) {
      return {
        key: id.key,
        riotId: id.display,
        region: opts.safeRegion || (existing && existing.region) || null,
        kindredDenied: true,
        kindredInterrupted: roll.kindredInterrupted || 'normal',
        viego: roll.nextViego || null,
        bonusSouls: 0,
      };
    }

    if (roll && roll.kalista) {
      return {
        key: id.key,
        riotId: id.display,
        region: opts.safeRegion || (existing && existing.region) || null,
        reapedAt: existing && typeof existing.reapedAt === 'number' ? existing.reapedAt : now,
        shieldUntil: now + (kalistaCfg.protectionHours || 12) * HOUR_MS,
        shieldType: 'kalista',
        protectedBy: 'kalista',
        protectedAt: now,
        kalistaSaved: true,
        reapCount: existing && typeof existing.reapCount === 'number' ? existing.reapCount : 0,
        lastCrime: (existing && existing.lastCrime) || opts.safeCrime,
        lastRitual: (existing && existing.lastRitual) || opts.safeRitualId,
        lastReaperKey: (existing && existing.lastReaperKey) || null,
        lastReaperRiotId: (existing && existing.lastReaperRiotId) || null,
        lastReaperRegion: (existing && existing.lastReaperRegion) || null,
      };
    }

    if (ns.shop && typeof ns.shop.ensureHexplateResolved === 'function') {
      ns.shop.ensureHexplateResolved(now);
    }
    var bonusSouls = roll && roll.karthus ? karthusCfg.bonusSouls || 3 : roll && roll.viegoDouble ? 2 : 1;
    if (roll && roll.senna) bonusSouls += 1;
    var twinChance = (this.bonuses && this.bonuses.twinHarvestChance) || 0;
    var upgradeTwin = (ns.shop && typeof ns.shop.getUpgradeTwinChance === 'function') ? ns.shop.getUpgradeTwinChance() : 0;
    var hasIE = Boolean(ns.shop && typeof ns.shop.hasEquipped === 'function' && ns.shop.hasEquipped('infinity_edge'));
    var hasCollector = Boolean(ns.shop && typeof ns.shop.hasEquipped === 'function' && ns.shop.hasEquipped('the_collector'));
    var hasSf = Boolean(ns.shop && typeof ns.shop.hasEquipped === 'function' && ns.shop.hasEquipped('shadowflame'));
    var altMode = (ns.shop && typeof ns.shop.getHexplateMode === 'function') ? ns.shop.getHexplateMode(now) : '';
    var hasAltTwin = altMode === 'twin_flux';
    var isSunderedOpener = Boolean(ns.shop && typeof ns.shop.isSunderedSkyOpener === 'function' && ns.shop.isSunderedSkyOpener(opts.priorUsedThisHour || 0, now));
    var hasMuramanaTwin = Boolean(ns.shop && typeof ns.shop.isMuramanaTransformed === 'function' && ns.shop.isMuramanaTransformed());
    var hubrisChance = (ns.shop && typeof ns.shop.getHubrisCritChance === 'function') ? ns.shop.getHubrisCritChance() : 0;
    var ieChance = hasIE ? 0.07 : 0;
    var collectorChance = hasCollector ? 0.01 : 0;
    var sfChance = hasSf ? 0.03 : 0;
    var altTwinChance = hasAltTwin ? 0.04 : 0;
    var muramanaTwinChance = hasMuramanaTwin ? 0.01 : 0;
    var combinedDouble = twinChance + upgradeTwin + ieChance + collectorChance + sfChance + altTwinChance + muramanaTwinChance + hubrisChance;
    var twinHarvest = false;
    var infinityEdgeCrit = false;
    var sunderedSkyProc = false;
    var doubleSource = null;
    if (isSunderedOpener) {
      sunderedSkyProc = true;
      twinHarvest = true;
      doubleSource = 'sundered_sky';
      bonusSouls *= 2;
    } else if (combinedDouble > 0) {
      var doubleRoll = Math.random();
      if (doubleRoll < combinedDouble) {
        if (doubleRoll < twinChance) {
          twinHarvest = true;
          doubleSource = 'twin_harvest';
        } else if (doubleRoll < twinChance + upgradeTwin) {
          twinHarvest = true;
          doubleSource = 'twin_echo';
        } else if (doubleRoll < twinChance + upgradeTwin + ieChance) {
          infinityEdgeCrit = true;
          doubleSource = 'infinity_edge';
        } else if (doubleRoll < twinChance + upgradeTwin + ieChance + collectorChance) {
          twinHarvest = true;
          doubleSource = 'the_collector_crit';
        } else if (doubleRoll < twinChance + upgradeTwin + ieChance + collectorChance + sfChance) {
          twinHarvest = true;
          doubleSource = 'shadowflame';
        } else if (doubleRoll < twinChance + upgradeTwin + ieChance + collectorChance + sfChance + altTwinChance) {
          twinHarvest = true;
          doubleSource = 'hexplate_twin';
        } else if (doubleRoll < twinChance + upgradeTwin + ieChance + collectorChance + sfChance + altTwinChance + muramanaTwinChance) {
          twinHarvest = true;
          doubleSource = 'muramana_twin';
        } else {
          twinHarvest = true;
          doubleSource = 'hubris_crit';
        }
        bonusSouls *= 2;
      }
    }
    var wispEmpoweredConsumed = Boolean(opts.consumeWispBuff);
    if (wispEmpoweredConsumed) bonusSouls += 1;
    var resolvedRitual =
      roll && roll.karthus
        ? 'karthus_requiem'
        : roll && roll.viegoTriggered
          ? 'viego_domination'
          : roll && roll.senna
            ? 'senna_absolution'
            : opts.safeRitualId;

    return {
      key: id.key,
      riotId: id.display,
      region: opts.safeRegion || (existing && existing.region) || null,
      reapedAt: now,
      shieldUntil: now + this.cooldownMs,
      shieldType: 'standard',
      protectedBy: null,
      protectedAt: null,
      karthusRequiem: Boolean(roll && roll.karthus),
      viegoTriggered: Boolean(roll && roll.viegoTriggered),
      viegoActive: Boolean(roll && roll.nextViego && roll.nextViego.active),
      viegoDouble: Boolean(roll && roll.viegoDouble),
      viegoEnded: Boolean(roll && roll.viegoEnded),
      sennaAbsolution: Boolean(roll && roll.senna),
      twinHarvest: twinHarvest,
      infinityEdgeCrit: infinityEdgeCrit,
      sunderedSkyProc: sunderedSkyProc,
      doubleSource: doubleSource,
      wispEmpoweredConsumed: wispEmpoweredConsumed,
      viego: (roll && roll.nextViego) || null,
      bonusSouls: bonusSouls,
      reapCount: (existing ? existing.reapCount || 0 : 0) + bonusSouls,
      lastCrime: opts.safeCrime || (existing ? existing.lastCrime || '' : ''),
      lastRitual: resolvedRitual,
      lastReaperKey: opts.safeReaperKey,
      lastReaperRiotId: opts.safeReaperRiotId,
      lastReaperRegion: opts.safeReaperRegion,
    };
  };

  SoulShieldRegistry.prototype.tryReap = function (rawRiotId, ritualId, crime, region, reaper) {
    var validation = validateRiotId(rawRiotId);
    if (!validation.ok) return Promise.resolve({ ok: false, reason: 'invalid', message: validation.message });

    var id = validation.id;
    if (this.inFlight[id.key]) {
      return Promise.resolve({
        ok: false,
        reason: 'rate_limited',
        retryAfterMs: 1000,
        message: 'A ritual for this soul is already underway.',
      });
    }

    var initialHourly = this.getHourlyQuotaStatus();
    if (initialHourly.used >= initialHourly.limit) {
      return Promise.resolve({
        ok: false,
        reason: 'hourly_limit',
        retryAfterMs: initialHourly.retryAfterMs,
        hourly: initialHourly,
        message: formatHourlyLimitMessage(initialHourly.limit, initialHourly.retryAfterMs),
      });
    }

    // Check rate limiter without consuming yet so shielded souls don't burn a slot
    var rateCheck = this.reapLimiter.check();
    if (!rateCheck.ok) {
      var secs = Math.max(1, Math.ceil(rateCheck.retryAfterMs / 1000));
      return Promise.resolve({
        ok: false,
        reason: 'rate_limited',
        retryAfterMs: rateCheck.retryAfterMs,
        message: 'Steady your scythe, reaper \u2014 wait ' + secs + 's before the next harvest.',
      });
    }

    var baseRituals = Array.isArray(ns.RITUALS) ? ns.RITUALS : [];
    var safeRitualId = baseRituals.some(function (r) { return r.id === ritualId; })
      ? ritualId
      : (baseRituals[0] && baseRituals[0].id) || 'lantern';
    var regionMeta = ns.getRegion ? ns.getRegion(region) : null;
    var reaperRegionMeta = reaper && reaper.region && ns.getRegion ? ns.getRegion(reaper.region) : null;
    var safeOpts = {
      id: id,
      safeRitualId: safeRitualId,
      safeRegion: regionMeta ? regionMeta.id : null,
      safeCrime: sanitizeCrime(crime),
      safeReaperKey: reaper && reaper.key ? String(reaper.key) : null,
      safeReaperRiotId: reaper && reaper.riotId ? String(reaper.riotId) : null,
      safeReaperRegion: reaperRegionMeta ? reaperRegionMeta.id : null,
    };

    var self = this;
    var isRemote = this.getStoreMode() === 'remote';
    this.inFlight[id.key] = true;

    // Skip redundant pre-flight GET in remote mode; server PUT checks shields atomically (returns 409)
    var existingPromise = isRemote ? Promise.resolve(null) : this.store.getSoulRecord(id.key);

    return existingPromise
      .then(function (existing) {
        if (!isRemote) {
          var currentStatus = self.buildStatus(id, existing);
          if (currentStatus.status === 'shielded') {
            return { ok: false, reason: 'shielded', status: currentStatus };
          }
        }

        var now = Date.now();
        var freshHourly = self.getHourlyQuotaStatus(now);
        var isOfflineMode = !isRemote;
        var roll = isOfflineMode ? self.rollOfflineEncounter(now, freshHourly, id) : null;
        var consumeWispBuff = isOfflineMode && self.isWispEmpowered();
        var payload = self.buildReapPayload(Object.assign({ now: now, existing: existing, roll: roll, consumeWispBuff: consumeWispBuff, priorUsedThisHour: freshHourly.used }, safeOpts));

        return self.store.upsertSoulRecord(id.key, payload).then(
          function (saved) {
            if (saved && saved.kindredDenied) {
              self.reapLimiter.consume(now);
              var kHourly;
              if (saved.hourly && typeof saved.hourly.used === 'number') {
                self.syncHourlyQuotaFromServer(saved.hourly.used, saved.hourly.resetAt, saved.hourly.limit);
                kHourly = self.getHourlyQuotaStatus(now);
              } else {
                kHourly = self.recordHourlyReap(now);
              }
              self.clearViegoState();
              if (saved.bonuses && typeof saved.bonuses === 'object') {
                self.setAccountBonuses(saved.bonuses);
              }
              return {
                ok: false,
                prevented: true,
                reason: 'kindred_denied',
                kindredInterrupted: saved.kindredInterrupted || 'normal',
                record: saved,
                hourly: kHourly,
                newlyUnlocked: Array.isArray(saved.newlyUnlocked) ? saved.newlyUnlocked : [],
                bonuses: saved.bonuses || null,
                stats: saved.stats || null,
                bundled: Boolean(saved.bundled),
                feed: saved.feed || null,
                shop: saved.shop || null,
                essenceGained: typeof saved.essenceGained === 'number' ? saved.essenceGained : 0,
                itemProcs: Array.isArray(saved.itemProcs) ? saved.itemProcs : [],
              };
            }
            if (saved && saved.kalistaSaved) {
              if (saved.bonuses && typeof saved.bonuses === 'object') {
                self.setAccountBonuses(saved.bonuses);
              }
              return {
                ok: false,
                prevented: true,
                reason: 'kalista_saved',
                record: saved,
                status: self.buildStatus(id, saved),
                hourly: freshHourly,
                newlyUnlocked: Array.isArray(saved.newlyUnlocked) ? saved.newlyUnlocked : [],
                bonuses: saved.bonuses || null,
                stats: saved.stats || null,
                bundled: Boolean(saved.bundled),
                feed: saved.feed || null,
                shop: saved.shop || null,
                essenceGained: typeof saved.essenceGained === 'number' ? saved.essenceGained : 0,
                itemProcs: Array.isArray(saved.itemProcs) ? saved.itemProcs : [],
              };
            }
            self.reapLimiter.consume(now);

            if (saved && saved.bonuses && typeof saved.bonuses === 'object') {
              self.setAccountBonuses(saved.bonuses);
            }
            var nextHourly;
            if (saved && saved.hourly && typeof saved.hourly.used === 'number') {
              self.syncHourlyQuotaFromServer(saved.hourly.used, saved.hourly.resetAt, saved.hourly.limit);
              nextHourly = self.getHourlyQuotaStatus(now);
            } else {
              nextHourly = self.recordHourlyReap(now);
            }
            if (saved && saved.viego && typeof saved.viego === 'object') {
              self.saveViegoState(saved.viego.active ? saved.viego : null);
            }
            var wispConsumed = Boolean(saved && saved.wispEmpoweredConsumed);
            if (wispConsumed || (saved && saved.wispEmpowered === false)) {
              self.setWispEmpowered(false);
            }

            var isKarthus = Boolean(saved && saved.karthusRequiem);
            var isViegoDouble = Boolean(saved && saved.viegoDouble);
            var isTwinHarvest = Boolean(saved && saved.twinHarvest);
            var currentViego = self.getViegoState(now);
            var finalBonus =
              saved && typeof saved.bonusSouls === 'number' && saved.bonusSouls > 0
                ? saved.bonusSouls
                : isKarthus
                  ? 3
                  : isViegoDouble
                    ? 2
                    : 1;

            return {
              ok: true,
              karthusRequiem: isKarthus,
              viegoTriggered: Boolean(saved && saved.viegoTriggered),
              viegoActive: currentViego.active,
              viegoDouble: isViegoDouble,
              viegoEnded: Boolean(saved && saved.viegoEnded),
              sennaAbsolution: Boolean(saved && saved.sennaAbsolution),
              twinHarvest: isTwinHarvest,
              infinityEdgeCrit: Boolean(saved && saved.infinityEdgeCrit),
              sunderedSkyProc: Boolean(saved && saved.sunderedSkyProc),
              doubleSource: (saved && saved.doubleSource) || null,
              zhonyaProtected: Boolean(saved && saved.zhonyaProtected),
              wispEmpoweredConsumed: wispConsumed,
              shop: (saved && saved.shop) || null,
              essenceGained: saved && typeof saved.essenceGained === 'number' ? saved.essenceGained : 0,
              itemProcs: saved && Array.isArray(saved.itemProcs) ? saved.itemProcs : [],
              dailyContract: (saved && saved.dailyContract) || null,
              viego: currentViego,
              bonusSouls: finalBonus,
              newlyUnlocked: saved && Array.isArray(saved.newlyUnlocked) ? saved.newlyUnlocked : [],
              bonuses: (saved && saved.bonuses) || null,
              stats: (saved && saved.stats) || null,
              streak: (saved && saved.streak) || null,
              bundled: Boolean(saved && saved.bundled),
              daily: (saved && saved.daily) || null,
              leaderboard: (saved && saved.leaderboard) || null,
              feed: (saved && saved.feed) || null,
              reapEvent: (saved && saved.reapEvent) || null,
              record: saved,
              status: self.buildStatus(id, saved),
              hourly: nextHourly,
            };
          },
          function (err) {
            if (err && err.isDomainError && err.code === 'shielded' && err.record) {
              return { ok: false, reason: 'shielded', status: self.buildStatus(id, err.record) };
            }
            if (err && err.isDomainError && err.code === 'hourly_limit') {
              var retryMs = Math.max(1000, Number(err.retryAfterMs) || freshHourly.retryAfterMs);
              var lim = Number(err.limit) || self.hourlyLimit;
              self.syncHourlyQuotaFromServer(Number(err.used) || lim, err.resetAt);
              return {
                ok: false,
                reason: 'hourly_limit',
                retryAfterMs: retryMs,
                message: formatHourlyLimitMessage(lim, retryMs),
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

  ns.isLocalDevHost = isLocalDevHost;
  ns.cleanLeagueChatPaste = cleanLeagueChatPaste;
  ns.normalizeRiotId = normalizeRiotId;
  ns.validateRiotId = validateRiotId;
  ns.sanitizeCrime = sanitizeCrime;
  ns.formatCountdown = formatCountdown;
  ns.SoulShieldRegistry = SoulShieldRegistry;
})((window.SoulHarvester = window.SoulHarvester || {}));
