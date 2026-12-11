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
    return {
      key: rec.key,
      riotId: rec.riotId,
      region: rec.region || null,
      reapedAt: rec.reapedAt,
      shieldUntil: rec.shieldUntil,
      reapCount: rec.reapCount || 1,
      lastCrime: rec.lastCrime || '',
      lastRitual: rec.lastRitual || '',
    };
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
    rec.key = key;
    map[key] = rec;
    this.writeAll(map);
    return Promise.resolve(cloneRecord(rec));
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
    this.endpoint = String(options.endpoint || '/api/souls').replace(/\/+$/, '');
    this.headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    this.timeoutMs = options.timeoutMs || 6000;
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
        signal: controller ? controller.signal : undefined,
      },
      fetchOpts || {}
    );

    return fetch(url, opts)
      .then(function (res) {
        if (timerId) clearTimeout(timerId);
        if (res.status === 404) return null;
        if (!res.ok) {
          throw new Error('Soul Store HTTP ' + res.status);
        }
        return res.json();
      })
      .catch(function (err) {
        if (timerId) clearTimeout(timerId);
        throw err;
      });
  };

  RemoteSoulAdapter.prototype.getSoulRecord = function (key) {
    return this.request('/' + encodeURIComponent(key), { method: 'GET' }).then(function (data) {
      return data ? cloneRecord(data.record || data) : null;
    });
  };

  RemoteSoulAdapter.prototype.upsertSoulRecord = function (key, payload) {
    return this.request('/' + encodeURIComponent(key), {
      method: 'PUT',
      body: JSON.stringify(payload),
    }).then(function (data) {
      return cloneRecord((data && data.record) || data || payload);
    });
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
    this.fallbackAdapter = new LocalSoulAdapter({
      retentionDays: (ns.SOUL_SHIELD && ns.SOUL_SHIELD.retentionDays) || 90,
    });

    if (cfg.mode === 'remote' && cfg.endpoint && typeof fetch === 'function') {
      this.adapter = new RemoteSoulAdapter(cfg);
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
      .catch(function () {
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

  SoulStoreService.prototype.fetchRemoteDaily = function (method) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;
    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, this.dailyTimeoutMs);
    }

    return fetch(this.dailyEndpoint, {
      method: method,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    })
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

  SoulStoreService.prototype.incrementDailyCount = function () {
    var self = this;
    var fallbackIncrement = function () {
      self.dailyScope = 'local';
      var cur = self.readLocalDaily();
      var nextCount = cur.count + 1;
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

    return this.fetchRemoteDaily('POST')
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

  ns.getHarvestDayKey = getHarvestDayKey;
  ns.getNextResetAt = getNextResetAt;
  ns.LocalSoulAdapter = LocalSoulAdapter;
  ns.RemoteSoulAdapter = RemoteSoulAdapter;
  ns.SoulStoreService = SoulStoreService;
})((window.SoulHarvester = window.SoulHarvester || {}));
