(function (ns) {
  'use strict';

  /*
   * Soul Store — Storage & Backend Adapter Layer
   * --------------------------------------------
   * Provides a single async interface for soul record persistence so the app
   * runs 100% static on Cloudflare Pages (localStorage / "Local Sanctum") today
   * and can switch to a shared database (Cloudflare Pages Functions + KV/D1,
   * Supabase REST, or Firebase) later without changing UI or shield logic.
   *
   * Service API:
   *   - getSoulRecord(key)            -> Promise<SoulRecord | null>
   *   - upsertSoulRecord(key, payload)-> Promise<SoulRecord>
   *   - searchSoulRecords(query)      -> Promise<SoulRecord[]>
   *
   * Configuration hook (optional, set before scripts load):
   *   window.SOUL_HARVESTER_BACKEND = {
   *     mode: 'remote',
   *     endpoint: '/api/souls', // Cloudflare Pages Function or REST base URL
   *     headers: {},            // e.g. { apikey: '...' } for Supabase
   *     timeoutMs: 6000
   *   };
   */

  var STORAGE_KEY = 'soul_harvester_shield_v1';
  var DAILY_STORAGE_KEY = 'soul_harvester_daily_v1';
  var LEADERBOARD_STORAGE_KEY = 'soul_harvester_leaderboard_v1';
  var REAP_GRAPH_STORAGE_KEY = 'soul_harvester_reap_graph_v1';
  var LOCAL_FEED_EXTRAS_KEY = 'soul_harvester_feed_extras_v1';
  var HOUR_MS = 60 * 60 * 1000;

  /**
   * Compute the global harvest day key (YYYY-MM-DD) shifted by resetHourUtc
   * (default 03:00 UTC) so the daily count resets cleanly at 03:00 UTC worldwide.
   */
  function getHarvestDayKey(nowMs, resetHourUtc) {
    var hour = typeof resetHourUtc === 'number' ? resetHourUtc : (ns.DAILY_HARVEST && ns.DAILY_HARVEST.resetHourUtc) || 3;
    var shifted = new Date((nowMs || Date.now()) - hour * HOUR_MS);
    var y = shifted.getUTCFullYear();
    var m = String(shifted.getUTCMonth() + 1);
    var d = String(shifted.getUTCDate());
    if (m.length < 2) m = '0' + m;
    if (d.length < 2) d = '0' + d;
    return y + '-' + m + '-' + d;
  }

  /** Timestamp (ms) of the next daily reset at resetHourUtc (default 03:00 UTC). */
  function getNextResetAt(nowMs, resetHourUtc) {
    var hour = typeof resetHourUtc === 'number' ? resetHourUtc : (ns.DAILY_HARVEST && ns.DAILY_HARVEST.resetHourUtc) || 3;
    var ts = nowMs || Date.now();
    var now = new Date(ts);
    var reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, 0, 0, 0);
    return ts < reset ? reset : reset + 24 * HOUR_MS;
  }

  function cloneRecord(rec) {
    if (!rec) return null;
    var cloned = {
      key: rec.key,
      riotId: rec.riotId,
      region: rec.region || null,
      reapedAt: rec.reapedAt,
      shieldUntil: rec.shieldUntil,
      shieldType: rec.shieldType || 'standard',
      protectedBy: rec.protectedBy || null,
      protectedAt: typeof rec.protectedAt === 'number' ? rec.protectedAt : null,
      reapCount: typeof rec.reapCount === 'number' ? rec.reapCount : 1,
      lastCrime: rec.lastCrime || '',
      lastRitual: rec.lastRitual || '',
      lastReaperKey: rec.lastReaperKey || null,
      lastReaperRiotId: rec.lastReaperRiotId || null,
      lastReaperRegion: rec.lastReaperRegion || null,
    };
    if (rec.kalistaSaved) {
      cloned.kalistaSaved = true;
    }
    if (rec.karthusRequiem) {
      cloned.karthusRequiem = true;
      cloned.bonusSouls = Number(rec.bonusSouls) || 3;
    }
    if (rec.viegoTriggered) {
      cloned.viegoTriggered = true;
    }
    if (rec.viegoActive) {
      cloned.viegoActive = true;
    }
    if (rec.viegoDouble) {
      cloned.viegoDouble = true;
      cloned.bonusSouls = Number(rec.bonusSouls) || 2;
    }
    if (rec.viegoEnded) {
      cloned.viegoEnded = true;
    }
    if (rec.viego && typeof rec.viego === 'object') {
      cloned.viego = Object.assign({}, rec.viego);
    }
    if (rec.hourly && typeof rec.hourly === 'object') {
      cloned.hourly = Object.assign({}, rec.hourly);
    }
    if (typeof rec.bonusSouls === 'number' && !cloned.bonusSouls) {
      cloned.bonusSouls = rec.bonusSouls;
    }
    return cloned;
  }

  /* ---- LocalStorage Adapter (Global Offline / Local Sanctum) ---- */

  function LocalSoulAdapter(options) {
    this.storageKey = (options && options.storageKey) || STORAGE_KEY;
    this.retentionMs = ((options && options.retentionDays) || 90) * 24 * HOUR_MS;
    this.mode = 'local';
    this.label = 'Local Sanctum (Offline)';
    this.prune();
  }

  LocalSoulAdapter.prototype.readAll = function () {
    try {
      var raw = localStorage.getItem(this.storageKey);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_err) {
      return {};
    }
  };

  LocalSoulAdapter.prototype.writeAll = function (map) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(map));
    } catch (_err) {
      // Ignore storage quota / private mode errors
    }
  };

  LocalSoulAdapter.prototype.prune = function () {
    var map = this.readAll();
    var cutoff = Date.now() - this.retentionMs;
    var changed = false;
    for (var key in map) {
      if (Object.prototype.hasOwnProperty.call(map, key)) {
        if (!map[key] || typeof map[key].reapedAt !== 'number' || map[key].reapedAt < cutoff) {
          delete map[key];
          changed = true;
        }
      }
    }
    if (changed) this.writeAll(map);
  };

  LocalSoulAdapter.prototype.getSoulRecord = function (key) {
    var map = this.readAll();
    return Promise.resolve(cloneRecord(map[key] || null));
  };

  LocalSoulAdapter.prototype.upsertSoulRecord = function (key, payload) {
    var map = this.readAll();
    var rec = cloneRecord(payload);
    delete rec.kalistaSaved;
    delete rec.karthusRequiem;
    delete rec.viegoTriggered;
    delete rec.viegoActive;
    delete rec.viegoDouble;
    delete rec.viegoEnded;
    delete rec.viego;
    delete rec.hourly;
    delete rec.bonusSouls;
    rec.key = key;
    map[key] = rec;
    this.writeAll(map);
    var out = cloneRecord(rec);
    if (payload && payload.kalistaSaved) {
      out.kalistaSaved = true;
    }
    if (payload && payload.karthusRequiem) {
      out.karthusRequiem = true;
      out.bonusSouls = Number(payload.bonusSouls) || 3;
    }
    if (payload && payload.viegoTriggered) {
      out.viegoTriggered = true;
    }
    if (payload && payload.viegoActive) {
      out.viegoActive = true;
    }
    if (payload && payload.viegoDouble) {
      out.viegoDouble = true;
      out.bonusSouls = Number(payload.bonusSouls) || 2;
    }
    if (payload && payload.viegoEnded) {
      out.viegoEnded = true;
    }
    if (payload && payload.viego && typeof payload.viego === 'object') {
      out.viego = Object.assign({}, payload.viego);
    }
    if (payload && payload.hourly && typeof payload.hourly === 'object') {
      out.hourly = Object.assign({}, payload.hourly);
    }
    if (payload && typeof payload.bonusSouls === 'number' && !out.bonusSouls) {
      out.bonusSouls = payload.bonusSouls;
    }
    return Promise.resolve(out);
  };

  /**
   * Exact-key lookup only (returns [] or [record]) so the store never exposes
   * a ranked list or public "most hated" leaderboard.
   */
  LocalSoulAdapter.prototype.searchSoulRecords = function (query) {
    var normalized = ns.normalizeRiotId ? ns.normalizeRiotId(query) : null;
    if (!normalized) return Promise.resolve([]);
    return this.getSoulRecord(normalized.key).then(function (rec) {
      return rec ? [rec] : [];
    });
  };

  /* ---- Remote HTTP Adapter (Cloudflare Pages Functions / Supabase / REST) ---- */

  function RemoteSoulAdapter(options) {
    this.endpoint = String((options && options.endpoint) || '/api/souls').replace(/\/+$/, '');
    this.headers = Object.assign(
      { 'Content-Type': 'application/json', Accept: 'application/json' },
      (options && options.headers) || {}
    );
    this.timeoutMs = (options && options.timeoutMs) || 6000;
    this.mode = 'remote';
    this.label = 'Global Sanctum (Synced)';
  }

  RemoteSoulAdapter.prototype.request = function (path, fetchOpts) {
    var url = this.endpoint + path;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;

    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.timeoutMs);
    }

    var opts = Object.assign(
      {
        headers: this.headers,
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
      },
      fetchOpts || {}
    );

    return fetch(url, opts)
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        var contentType = (res.headers && res.headers.get('content-type')) || '';
        var isJson = contentType.toLowerCase().indexOf('application/json') >= 0;

        if (!isJson) {
          throw new Error('Soul Store non-JSON response (HTTP ' + res.status + ')');
        }

        return res.json().then(function (data) {
          if (res.status === 404) {
            return null;
          }
          if (res.status === 409 && data && data.error === 'shielded') {
            var shieldErr = new Error('Soul is globally shielded');
            shieldErr.isDomainError = true;
            shieldErr.status = 409;
            shieldErr.code = 'shielded';
            shieldErr.record = data.record ? cloneRecord(data.record) : null;
            shieldErr.remainingMs = data.remainingMs || 0;
            throw shieldErr;
          }
          if (res.status === 429 && data && data.error === 'hourly_limit') {
            var limitErr = new Error('Hourly harvest limit reached');
            limitErr.isDomainError = true;
            limitErr.status = 429;
            limitErr.code = 'hourly_limit';
            limitErr.limit = data.limit;
            limitErr.used = data.used;
            limitErr.resetAt = data.resetAt;
            limitErr.retryAfterMs = data.retryAfterMs;
            throw limitErr;
          }
          if (!res.ok) {
            throw new Error('Soul Store HTTP ' + res.status);
          }
          return data;
        });
      })
      .catch(function (err) {
        if (timerId) clearTimeout(timerId);
        throw err;
      });
  };

  RemoteSoulAdapter.prototype.getSoulRecord = function (key) {
    return this.request('/' + encodeURIComponent(key), { method: 'GET' }).then(function (data) {
      if (!data) return null;
      if (Object.prototype.hasOwnProperty.call(data, 'record')) {
        return data.record ? cloneRecord(data.record) : null;
      }
      return data.key ? cloneRecord(data) : null;
    });
  };

  RemoteSoulAdapter.prototype.upsertSoulRecord = function (key, payload) {
    return this.request('/' + encodeURIComponent(key), {
      method: 'PUT',
      body: JSON.stringify(payload),
    }).then(function (data) {
      var rec = cloneRecord((data && data.record) || data || payload);
      if (data && data.kalistaSaved) {
        rec.kalistaSaved = true;
      }
      if (data && data.karthusRequiem) {
        rec.karthusRequiem = true;
        rec.bonusSouls = Number(data.bonusSouls) || 3;
      }
      if (data && data.viegoTriggered) {
        rec.viegoTriggered = true;
      }
      if (data && data.viegoActive) {
        rec.viegoActive = true;
      }
      if (data && data.viegoDouble) {
        rec.viegoDouble = true;
        rec.bonusSouls = Number(data.bonusSouls) || 2;
      }
      if (data && data.viegoEnded) {
        rec.viegoEnded = true;
      }
      if (data && data.viego && typeof data.viego === 'object') {
        rec.viego = Object.assign({}, data.viego);
      }
      if (data && data.hourly && typeof data.hourly === 'object') {
        rec.hourly = Object.assign({}, data.hourly);
      }
      if (data && typeof data.bonusSouls === 'number' && !rec.bonusSouls) {
        rec.bonusSouls = data.bonusSouls;
      }
      return rec;
    });
  };

  RemoteSoulAdapter.prototype.getActorStatus = function (reaperKey) {
    var qs = '?status=1' + (reaperKey ? '&reaper=' + encodeURIComponent(reaperKey) : '');
    return this.request(qs, { method: 'GET' });
  };

  RemoteSoulAdapter.prototype.searchSoulRecords = function (query) {
    var normalized = ns.normalizeRiotId ? ns.normalizeRiotId(query) : null;
    if (!normalized) return Promise.resolve([]);
    return this.request('?q=' + encodeURIComponent(normalized.key), { method: 'GET' }).then(function (data) {
      if (!data) return [];
      var list = Array.isArray(data.records) ? data.records : Array.isArray(data) ? data : data.record ? [data.record] : [];
      return list.map(cloneRecord).filter(Boolean);
    });
  };

  /* ---- Unified Service Layer with Safe Offline Fallback ---- */

  function SoulStoreService(config) {
    var cfg = config || (typeof window !== 'undefined' && window.SOUL_HARVESTER_BACKEND) || {};
    var shieldCfg = ns.SOUL_SHIELD || {};
    this.fallbackAdapter = new LocalSoulAdapter({
      retentionDays: shieldCfg.retentionDays || 90,
    });

    var isHttp =
      typeof window !== 'undefined' &&
      window.location &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:');
    var soulsEndpoint = cfg.endpoint || shieldCfg.endpoint || '/api/souls';
    var shouldUseRemote =
      cfg.mode !== 'local' &&
      typeof fetch === 'function' &&
      Boolean(soulsEndpoint) &&
      (cfg.mode === 'remote' || isHttp);

    if (shouldUseRemote) {
      this.adapter = new RemoteSoulAdapter(
        Object.assign({}, cfg, { endpoint: soulsEndpoint })
      );
      this.degradedToLocal = false;
    } else {
      this.adapter = this.fallbackAdapter;
      this.degradedToLocal = false;
    }

    var dailyCfg = ns.DAILY_HARVEST || {};
    this.resetHourUtc = typeof dailyCfg.resetHourUtc === 'number' ? dailyCfg.resetHourUtc : 3;
    this.dailyEndpoint = cfg.dailyEndpoint || dailyCfg.endpoint || '/api/daily';
    this.dailyTimeoutMs = cfg.dailyTimeoutMs || 3500;
    this.dailyScope = 'local';

    var lbCfg = ns.LEADERBOARD || {};
    this.leaderboardEndpoint = cfg.leaderboardEndpoint || lbCfg.endpoint || '/api/leaderboard';
    this.leaderboardTimeoutMs = cfg.leaderboardTimeoutMs || 3500;
    this.leaderboardScope = 'local';

    var graphCfg = ns.REAP_GRAPH || {};
    this.reapsEndpoint = cfg.reapsEndpoint || graphCfg.endpoint || '/api/reaps';
    this.reapsRetentionMs = (graphCfg.retentionDays || 90) * 24 * HOUR_MS;
    this.reapsMaxLocal = graphCfg.maxLocalEvents || 500;
    this.reapsTimeoutMs = cfg.reapsTimeoutMs || 4000;
    this.reapsScope = 'local';

    this.feedEndpoint = cfg.feedEndpoint || '/api/feed';
    this.feedTimeoutMs = cfg.feedTimeoutMs || 3500;
    this.feedScope = 'local';
  }

  SoulStoreService.prototype.getMode = function () {
    return this.adapter.mode === 'remote' && !this.degradedToLocal ? 'remote' : 'local';
  };

  SoulStoreService.prototype.getModeLabel = function () {
    if (this.adapter.mode === 'remote' && this.degradedToLocal) {
      return 'Global (Offline Fallback)';
    }
    return this.adapter.label;
  };

  SoulStoreService.prototype.withFallback = function (primaryFn, fallbackFn) {
    var self = this;
    if (this.adapter === this.fallbackAdapter) {
      return primaryFn(this.fallbackAdapter);
    }
    return primaryFn(this.adapter)
      .then(function (res) {
        self.degradedToLocal = false;
        return res;
      })
      .catch(function (err) {
        // Domain errors (409 shielded, 429 hourly limit) are authoritative server
        // responses — never degrade to localStorage to bypass them.
        if (err && err.isDomainError) {
          self.degradedToLocal = false;
          throw err;
        }
        self.degradedToLocal = true;
        return fallbackFn(self.fallbackAdapter);
      });
  };

  SoulStoreService.prototype.getSoulRecord = function (key) {
    return this.withFallback(
      function (a) {
        return a.getSoulRecord(key);
      },
      function (fb) {
        return fb.getSoulRecord(key);
      }
    );
  };

  SoulStoreService.prototype.upsertSoulRecord = function (key, payload) {
    var self = this;
    return this.withFallback(
      function (a) {
        return a.upsertSoulRecord(key, payload).then(function (saved) {
          // Mirror locally so offline lookups stay warm
          self.fallbackAdapter.upsertSoulRecord(key, saved);
          return saved;
        });
      },
      function (fb) {
        return fb.upsertSoulRecord(key, payload);
      }
    );
  };

  SoulStoreService.prototype.searchSoulRecords = function (query) {
    return this.withFallback(
      function (a) {
        return a.searchSoulRecords(query);
      },
      function (fb) {
        return fb.searchSoulRecords(query);
      }
    );
  };

  SoulStoreService.prototype.getActorStatus = function (reaperKey) {
    var self = this;
    if (this.adapter === this.fallbackAdapter || typeof this.adapter.getActorStatus !== 'function') {
      return Promise.resolve(null);
    }
    return this.adapter
      .getActorStatus(reaperKey)
      .then(function (data) {
        self.degradedToLocal = false;
        return data || null;
      })
      .catch(function () {
        return null;
      });
  };

  /* ---- Daily Global Harvest Counter (03:00 UTC reset) ---- */

  SoulStoreService.prototype.canUseRemoteDaily = function () {
    if (typeof fetch !== 'function' || !this.dailyEndpoint) return false;
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
      return false;
    }
    return true;
  };

  SoulStoreService.prototype.readLocalDaily = function (nowMs) {
    var ts = nowMs || Date.now();
    var dayKey = getHarvestDayKey(ts, this.resetHourUtc);
    var count = 0;
    try {
      var raw = localStorage.getItem(DAILY_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.dayKey === dayKey && typeof parsed.count === 'number') {
          count = Math.max(0, Math.floor(parsed.count));
        }
      }
    } catch (_err) {
      // ignore
    }
    return {
      dayKey: dayKey,
      count: count,
      resetHourUtc: this.resetHourUtc,
      nextResetAt: getNextResetAt(ts, this.resetHourUtc),
      scope: 'local',
    };
  };

  SoulStoreService.prototype.writeLocalDaily = function (dayKey, count) {
    try {
      localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify({ dayKey: dayKey, count: count }));
    } catch (_err) {
      // ignore
    }
  };

  SoulStoreService.prototype.fetchRemoteDaily = function (method, bodyPayload) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.dailyTimeoutMs);
    }

    var headers = { Accept: 'application/json' };
    var fetchOpts = {
      method: method,
      headers: headers,
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    };
    if (bodyPayload !== undefined && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(bodyPayload);
    }

    return fetch(this.dailyEndpoint, fetchOpts)
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        if (!res.ok) throw new Error('Daily HTTP ' + res.status);
        return res.json();
      })
      .catch(function (err) {
        if (timerId) clearTimeout(timerId);
        throw err;
      });
  };

  SoulStoreService.prototype.getDailyCount = function () {
    var self = this;
    if (!this.canUseRemoteDaily()) {
      this.dailyScope = 'local';
      return Promise.resolve(this.readLocalDaily());
    }

    return this.fetchRemoteDaily('GET')
      .then(function (data) {
        if (!data || typeof data.count !== 'number') throw new Error('Invalid daily payload');
        self.dailyScope = data.scope === 'global' ? 'global' : 'local';
        self.writeLocalDaily(data.dayKey || getHarvestDayKey(Date.now(), self.resetHourUtc), data.count);
        return {
          dayKey: data.dayKey || getHarvestDayKey(Date.now(), self.resetHourUtc),
          count: Math.max(0, Math.floor(data.count)),
          resetHourUtc: typeof data.resetHourUtc === 'number' ? data.resetHourUtc : self.resetHourUtc,
          nextResetAt: data.nextResetAt || getNextResetAt(Date.now(), self.resetHourUtc),
          scope: self.dailyScope,
        };
      })
      .catch(function () {
        self.dailyScope = 'local';
        return self.readLocalDaily();
      });
  };

  SoulStoreService.prototype.incrementDailyCount = function (amount) {
    var self = this;
    var addBy = typeof amount === 'number' && amount >= 1 && amount <= 3 ? Math.floor(amount) : 1;
    var fallbackIncrement = function () {
      self.dailyScope = 'local';
      var cur = self.readLocalDaily();
      var nextCount = cur.count + addBy;
      self.writeLocalDaily(cur.dayKey, nextCount);
      return {
        dayKey: cur.dayKey,
        count: nextCount,
        resetHourUtc: cur.resetHourUtc,
        nextResetAt: cur.nextResetAt,
        scope: 'local',
      };
    };

    if (!this.canUseRemoteDaily()) {
      return Promise.resolve(fallbackIncrement());
    }

    return this.fetchRemoteDaily('POST', { amount: addBy })
      .then(function (data) {
        if (!data || typeof data.count !== 'number') throw new Error('Invalid daily payload');
        self.dailyScope = data.scope === 'global' ? 'global' : 'local';
        self.writeLocalDaily(data.dayKey || getHarvestDayKey(Date.now(), self.resetHourUtc), data.count);
        return {
          dayKey: data.dayKey || getHarvestDayKey(Date.now(), self.resetHourUtc),
          count: Math.max(0, Math.floor(data.count)),
          resetHourUtc: typeof data.resetHourUtc === 'number' ? data.resetHourUtc : self.resetHourUtc,
          nextResetAt: data.nextResetAt || getNextResetAt(Date.now(), self.resetHourUtc),
          scope: self.dailyScope,
        };
      })
      .catch(fallbackIncrement);
  };

  /* ---- Reap Graph ("who reaped whom") Persistence ---- */

  SoulStoreService.prototype.canUseRemoteReaps = function () {
    if (typeof fetch !== 'function' || !this.reapsEndpoint) return false;
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
      return false;
    }
    return true;
  };

  SoulStoreService.prototype.readLocalReapEvents = function () {
    try {
      var raw = localStorage.getItem(REAP_GRAPH_STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      var cutoff = Date.now() - this.reapsRetentionMs;
      return parsed.filter(function (ev) {
        return ev && typeof ev.timestamp === 'number' && ev.timestamp >= cutoff && ev.targetKey;
      });
    } catch (_err) {
      return [];
    }
  };

  SoulStoreService.prototype.writeLocalReapEvents = function (events) {
    try {
      var trimmed = events.slice(0, this.reapsMaxLocal);
      localStorage.setItem(REAP_GRAPH_STORAGE_KEY, JSON.stringify(trimmed));
    } catch (_err) {
      // ignore quota / private mode errors
    }
  };

  function mergeReapEventLists(primary, secondary) {
    var seen = {};
    var out = [];
    var combined = (Array.isArray(primary) ? primary : []).concat(Array.isArray(secondary) ? secondary : []);
    for (var i = 0; i < combined.length; i++) {
      var ev = combined[i];
      if (!ev || !ev.targetKey) continue;
      var sig = ev.id || (ev.reaperKey || 'anon') + '|' + ev.targetKey + '|' + ev.timestamp;
      if (seen[sig]) continue;
      seen[sig] = true;
      out.push(ev);
    }
    out.sort(function (a, b) {
      return (b.timestamp || 0) - (a.timestamp || 0);
    });
    return out;
  }

  SoulStoreService.prototype.recordReapEvent = function (eventPayload) {
    var self = this;
    var event = {
      id: eventPayload.id || Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      accountKey: eventPayload.accountKey || null,
      targetKey: eventPayload.targetKey,
      targetRiotId: eventPayload.targetRiotId,
      targetRegion: eventPayload.targetRegion || null,
      ritualId: eventPayload.ritualId || 'lantern',
      crime: eventPayload.crime || '',
      bonusSouls:
        typeof eventPayload.bonusSouls === 'number' && eventPayload.bonusSouls >= 1
          ? Math.floor(eventPayload.bonusSouls)
          : eventPayload.ritualId === 'karthus_requiem'
            ? 3
            : 1,
      timestamp: typeof eventPayload.timestamp === 'number' ? eventPayload.timestamp : Date.now(),
    };

    var localEvents = this.readLocalReapEvents();
    localEvents.unshift(event);
    this.writeLocalReapEvents(localEvents);

    if (!this.canUseRemoteReaps()) {
      this.reapsScope = 'local';
      return Promise.resolve({ ok: true, event: event, scope: 'local' });
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.reapsTimeoutMs);
    }

    return fetch(this.reapsEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(event),
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        if (!res.ok) throw new Error('Reaps HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        self.reapsScope = data && data.scope === 'global' ? 'global' : 'local';
        return { ok: true, event: (data && data.event) || event, scope: self.reapsScope };
      })
      .catch(function () {
        if (timerId) clearTimeout(timerId);
        self.reapsScope = 'local';
        return { ok: true, event: event, scope: 'local' };
      });
  };

  function stripReaperIdentity(ev) {
    return {
      id: ev.id,
      targetKey: ev.targetKey,
      targetRegion: ev.targetRegion || null,
      ritualId: ev.ritualId || 'lantern',
      crime: ev.crime || '',
      timestamp: ev.timestamp || Date.now(),
    };
  }

  SoulStoreService.prototype.getReapHistory = function (optsOrKey) {
    var self = this;
    var opts =
      optsOrKey && typeof optsOrKey === 'object'
        ? optsOrKey
        : { boundKey: String(optsOrKey || ''), accountKey: '' };
    var boundKey = String(opts.boundKey || '').trim().toLowerCase();
    var accountKey = String(opts.accountKey || '').trim().toLowerCase();

    var allLocal = this.readLocalReapEvents();
    var localIncoming = boundKey
      ? allLocal
          .filter(function (ev) {
            return ev.targetKey === boundKey;
          })
          .map(stripReaperIdentity)
      : [];
    var localOutgoing = accountKey
      ? allLocal.filter(function (ev) {
          return ev.accountKey === accountKey;
        })
      : [];

    if ((!boundKey && !accountKey) || !this.canUseRemoteReaps()) {
      this.reapsScope = 'local';
      return Promise.resolve({
        key: boundKey || accountKey,
        incoming: localIncoming,
        outgoing: localOutgoing,
        scope: 'local',
      });
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.reapsTimeoutMs);
    }

    var params = [];
    if (boundKey) params.push('key=' + encodeURIComponent(boundKey));
    if (accountKey) params.push('account=' + encodeURIComponent(accountKey));

    return fetch(this.reapsEndpoint + '?' + params.join('&'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        if (!res.ok) throw new Error('Reaps HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        self.reapsScope = data && data.scope === 'global' ? 'global' : 'local';
        var remoteIncoming = Array.isArray(data && data.incoming)
          ? data.incoming.map(stripReaperIdentity)
          : [];
        return {
          key: boundKey || accountKey,
          incoming: boundKey ? mergeReapEventLists(remoteIncoming, localIncoming) : [],
          outgoing: accountKey ? mergeReapEventLists(data && data.outgoing, localOutgoing) : [],
          scope: self.reapsScope,
        };
      })
      .catch(function () {
        if (timerId) clearTimeout(timerId);
        self.reapsScope = 'local';
        return {
          key: boundKey || accountKey,
          incoming: localIncoming,
          outgoing: localOutgoing,
          scope: 'local',
        };
      });
  };

  SoulStoreService.prototype.getLocalReapEvents = function () {
    return this.readLocalReapEvents();
  };

  /* ---- Daily Leaderboard (Top 10 Harvesters & Top 5 Sins, 03:00 UTC reset) ---- */

  function sanitizeWardenNameLocal(raw) {
    var def = (ns.LEADERBOARD && ns.LEADERBOARD.defaultWarden) || 'Anonymous Warden';
    var maxLen = (ns.LEADERBOARD && ns.LEADERBOARD.maxWardenLen) || 18;
    if (!raw || typeof raw !== 'string') return def;
    var cleaned = raw
      .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i.test(cleaned)) return def;
    return cleaned.slice(0, maxLen).trim() || def;
  }

  function sortTopEntries(map, limit) {
    var out = [];
    if (!map || typeof map !== 'object') return out;
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var c = Number(map[k]) || 0;
      if (k && c > 0) out.push({ name: k, count: c });
    }
    out.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
    return out.slice(0, limit);
  }

  SoulStoreService.prototype.canUseRemoteLeaderboard = function () {
    if (typeof fetch !== 'function' || !this.leaderboardEndpoint) return false;
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
      return false;
    }
    return true;
  };

  SoulStoreService.prototype.readLocalLeaderboardRaw = function (nowMs) {
    var ts = nowMs || Date.now();
    var dayKey = getHarvestDayKey(ts, this.resetHourUtc);
    var board = { harvesters: {}, sins: {} };
    try {
      var raw = localStorage.getItem(LEADERBOARD_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.dayKey === dayKey) {
          if (parsed.harvesters && typeof parsed.harvesters === 'object') board.harvesters = parsed.harvesters;
          if (parsed.sins && typeof parsed.sins === 'object') board.sins = parsed.sins;
        }
      }
    } catch (_err) {
      // ignore
    }
    return { dayKey: dayKey, board: board, ts: ts };
  };

  SoulStoreService.prototype.writeLocalLeaderboardRaw = function (dayKey, board) {
    try {
      localStorage.setItem(
        LEADERBOARD_STORAGE_KEY,
        JSON.stringify({ dayKey: dayKey, harvesters: board.harvesters, sins: board.sins })
      );
    } catch (_err) {
      // ignore
    }
  };

  SoulStoreService.prototype.formatLocalLeaderboard = function (nowMs) {
    var state = this.readLocalLeaderboardRaw(nowMs);
    return {
      dayKey: state.dayKey,
      harvesters: sortTopEntries(state.board.harvesters, 10),
      sins: sortTopEntries(state.board.sins, 5),
      resetHourUtc: this.resetHourUtc,
      nextResetAt: getNextResetAt(state.ts, this.resetHourUtc),
      scope: 'local',
    };
  };

  SoulStoreService.prototype.getDailyLeaderboard = function () {
    var self = this;
    if (!this.canUseRemoteLeaderboard()) {
      this.leaderboardScope = 'local';
      return Promise.resolve(this.formatLocalLeaderboard());
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.leaderboardTimeoutMs);
    }

    return fetch(this.leaderboardEndpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        var ct = (res.headers && res.headers.get('content-type')) || '';
        if (!res.ok || ct.toLowerCase().indexOf('application/json') < 0) {
          throw new Error('Leaderboard HTTP ' + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.harvesters)) throw new Error('Invalid leaderboard payload');
        self.leaderboardScope = data.scope === 'global' ? 'global' : 'local';
        return {
          dayKey: data.dayKey || getHarvestDayKey(Date.now(), self.resetHourUtc),
          harvesters: data.harvesters,
          sins: Array.isArray(data.sins) ? data.sins : [],
          resetHourUtc: typeof data.resetHourUtc === 'number' ? data.resetHourUtc : self.resetHourUtc,
          nextResetAt: data.nextResetAt || getNextResetAt(Date.now(), self.resetHourUtc),
          scope: self.leaderboardScope,
        };
      })
      .catch(function () {
        if (timerId) clearTimeout(timerId);
        self.leaderboardScope = 'local';
        return self.formatLocalLeaderboard();
      });
  };

  SoulStoreService.prototype.recordLeaderboardHarvest = function (payload) {
    var self = this;
    var wardenName = sanitizeWardenNameLocal(payload && payload.wardenName);
    var crime = ns.getPublicSin ? ns.getPublicSin(payload && payload.crime) : '';
    var addBy =
      payload && typeof payload.amount === 'number' && payload.amount >= 1 && payload.amount <= 3
        ? Math.floor(payload.amount)
        : 1;

    // Always update local cache so offline mode stays accurate
    var local = this.readLocalLeaderboardRaw();
    local.board.harvesters[wardenName] = (Number(local.board.harvesters[wardenName]) || 0) + addBy;
    if (crime) {
      local.board.sins[crime] = (Number(local.board.sins[crime]) || 0) + 1;
    }
    this.writeLocalLeaderboardRaw(local.dayKey, local.board);

    if (!this.canUseRemoteLeaderboard()) {
      this.leaderboardScope = 'local';
      return Promise.resolve(this.formatLocalLeaderboard());
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.leaderboardTimeoutMs);
    }

    return fetch(this.leaderboardEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ wardenName: wardenName, crime: crime, amount: addBy }),
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        var ct = (res.headers && res.headers.get('content-type')) || '';
        if (!res.ok || ct.toLowerCase().indexOf('application/json') < 0) {
          throw new Error('Leaderboard HTTP ' + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.harvesters)) throw new Error('Invalid leaderboard payload');
        self.leaderboardScope = data.scope === 'global' ? 'global' : 'local';
        return {
          dayKey: data.dayKey || local.dayKey,
          harvesters: data.harvesters,
          sins: Array.isArray(data.sins) ? data.sins : [],
          resetHourUtc: typeof data.resetHourUtc === 'number' ? data.resetHourUtc : self.resetHourUtc,
          nextResetAt: data.nextResetAt || getNextResetAt(Date.now(), self.resetHourUtc),
          scope: self.leaderboardScope,
        };
      })
      .catch(function () {
        if (timerId) clearTimeout(timerId);
        self.leaderboardScope = 'local';
        return self.formatLocalLeaderboard();
      });
  };

  /* ---- Live Mist Feed (/api/feed with local fallback) ---- */

  SoulStoreService.prototype.canUseRemoteFeed = function () {
    if (typeof fetch !== 'function' || !this.feedEndpoint) return false;
    if (typeof window === 'undefined' || !window.location) return false;
    return window.location.protocol === 'http:' || window.location.protocol === 'https:';
  };

  SoulStoreService.prototype.readLocalFeedExtras = function () {
    try {
      var raw = localStorage.getItem(LOCAL_FEED_EXTRAS_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  };

  SoulStoreService.prototype.recordLocalFeedExtra = function (payload) {
    if (!payload) return;
    var now = Date.now();
    var entry = {
      id: 'local-' + now + '-' + Math.random().toString(36).slice(2, 6),
      region: payload.region || 'NA',
      ritualId: payload.ritualId || 'kalista_save',
      crime: payload.crime || '',
      timestamp: now,
    };
    var list = [entry].concat(this.readLocalFeedExtras()).slice(0, 15);
    try {
      localStorage.setItem(LOCAL_FEED_EXTRAS_KEY, JSON.stringify(list));
    } catch (_err) {
      // ignore
    }
  };

  SoulStoreService.prototype.getLocalFeedItems = function () {
    var toPublicSin = function (raw, ritualId) {
      if (ritualId === 'kalista_save') return 'Saved by Kalista (12h Ward)';
      if (ritualId === 'karthus_requiem') return 'Marked by Requiem (+3)';
      if (ritualId === 'viego_domination') return 'Possessed by the Ruined King';
      if (ritualId === 'viego_echo') return 'Ruined Echo (+2)';
      return ns.getPublicSin ? ns.getPublicSin(raw) : '';
    };
    var reaps = this.readLocalReapEvents()
      .slice(0, 15)
      .map(function (ev) {
        var rId = ev.ritualId || 'lantern';
        return {
          id: ev.id,
          region: ev.targetRegion || 'NA',
          ritualId: rId,
          crime: toPublicSin(ev.crime, rId),
          timestamp: ev.timestamp || Date.now(),
        };
      });
    var extras = this.readLocalFeedExtras().map(function (ev) {
      var rId = ev.ritualId || 'lantern';
      return {
        id: ev.id,
        region: ev.region || 'NA',
        ritualId: rId,
        crime: toPublicSin(ev.crime, rId),
        timestamp: ev.timestamp || Date.now(),
      };
    });
    return reaps
      .concat(extras)
      .sort(function (a, b) {
        return (b.timestamp || 0) - (a.timestamp || 0);
      })
      .slice(0, 15);
  };

  SoulStoreService.prototype.getRecentFeed = function () {
    var self = this;
    if (!this.canUseRemoteFeed()) {
      this.feedScope = 'local';
      return Promise.resolve({ items: this.getLocalFeedItems(), scope: 'local' });
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.feedTimeoutMs);
    }

    return fetch(this.feedEndpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        var ct = (res.headers && res.headers.get('content-type')) || '';
        if (!res.ok || ct.toLowerCase().indexOf('application/json') < 0) {
          throw new Error('Feed HTTP ' + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.items)) throw new Error('Invalid feed payload');
        self.feedScope = data.scope === 'global' ? 'global' : 'local';
        return { items: data.items, scope: self.feedScope };
      })
      .catch(function () {
        if (timerId) clearTimeout(timerId);
        self.feedScope = 'local';
        return { items: self.getLocalFeedItems(), scope: 'local' };
      });
  };

  SoulStoreService.prototype.pushFeedEvent = function (payload) {
    var self = this;
    if (!payload) {
      return Promise.resolve({ items: this.getLocalFeedItems(), scope: this.feedScope });
    }

    if (payload.ritualId === 'kalista_save') {
      this.recordLocalFeedExtra(payload);
    }

    if (!this.canUseRemoteFeed()) {
      this.feedScope = 'local';
      return Promise.resolve({ items: this.getLocalFeedItems(), scope: 'local' });
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.feedTimeoutMs);
    }

    return fetch(this.feedEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        region: payload.region || 'NA',
        ritualId: payload.ritualId || 'lantern',
        crime: payload.crime || '',
      }),
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        var ct = (res.headers && res.headers.get('content-type')) || '';
        if (!res.ok || ct.toLowerCase().indexOf('application/json') < 0) {
          throw new Error('Feed HTTP ' + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.items)) throw new Error('Invalid feed payload');
        self.feedScope = data.scope === 'global' ? 'global' : 'local';
        return { items: data.items, scope: self.feedScope };
      })
      .catch(function () {
        if (timerId) clearTimeout(timerId);
        self.feedScope = 'local';
        return { items: self.getLocalFeedItems(), scope: 'local' };
      });
  };

  ns.getHarvestDayKey = getHarvestDayKey;
  ns.getNextResetAt = getNextResetAt;
  ns.LocalSoulAdapter = LocalSoulAdapter;
  ns.RemoteSoulAdapter = RemoteSoulAdapter;
  ns.SoulStoreService = SoulStoreService;
})((window.SoulHarvester = window.SoulHarvester || {}));
