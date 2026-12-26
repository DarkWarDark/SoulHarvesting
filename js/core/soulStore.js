(function (ns) {
  'use strict';

  var STORAGE_KEY = 'soul_harvester_shield_v1';
  var DAILY_STORAGE_KEY = 'soul_harvester_daily_v1';
  var LEADERBOARD_STORAGE_KEY = 'soul_harvester_leaderboard_v1';
  var REAP_GRAPH_STORAGE_KEY = 'soul_harvester_reap_graph_v1';
  var LOCAL_FEED_EXTRAS_KEY = 'soul_harvester_feed_extras_v1';
  var HOUR_MS = 60 * 60 * 1000;

  var SPECIAL_FEED_LABELS = {
    kalista_save: 'Saved by Kalista (12h Ward)',
    karthus_requiem: 'Marked by Requiem (+3)',
    viego_domination: 'Possessed by the Ruined King',
    viego_echo: 'Ruined Echo (+2)',
    senna_absolution: 'Absolution by Senna (+1 Bonus Soul)',
  };

  function getHarvestDayKey(nowMs, resetHourUtc) {
    var hour = typeof resetHourUtc === 'number'
      ? resetHourUtc
      : ns.DAILY_HARVEST && typeof ns.DAILY_HARVEST.resetHourUtc === 'number'
        ? ns.DAILY_HARVEST.resetHourUtc
        : 0;
    var shifted = new Date((nowMs || Date.now()) - hour * HOUR_MS);
    var m = String(shifted.getUTCMonth() + 1);
    var d = String(shifted.getUTCDate());
    return shifted.getUTCFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (d.length < 2 ? '0' + d : d);
  }

  function getNextResetAt(nowMs, resetHourUtc) {
    var hour = typeof resetHourUtc === 'number'
      ? resetHourUtc
      : ns.DAILY_HARVEST && typeof ns.DAILY_HARVEST.resetHourUtc === 'number'
        ? ns.DAILY_HARVEST.resetHourUtc
        : 0;
    var ts = nowMs || Date.now();
    var now = new Date(ts);
    var reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, 0, 0, 0);
    return ts < reset ? reset : reset + 24 * HOUR_MS;
  }

  function attachTransientFlags(target, src) {
    if (!target || !src) return target;
    if (src.kalistaSaved) target.kalistaSaved = true;
    if (src.kindredDenied) {
      target.kindredDenied = true;
      target.kindredInterrupted = src.kindredInterrupted || 'normal';
    }
    if (src.karthusRequiem) {
      target.karthusRequiem = true;
      target.bonusSouls = Number(src.bonusSouls) || 3;
    }
    if (src.viegoTriggered) target.viegoTriggered = true;
    if (src.viegoActive) target.viegoActive = true;
    if (src.viegoDouble) {
      target.viegoDouble = true;
      target.bonusSouls = Number(src.bonusSouls) || 2;
    }
    if (src.viegoEnded) target.viegoEnded = true;
    if (src.sennaAbsolution) target.sennaAbsolution = true;
    if (src.twinHarvest) target.twinHarvest = true;
    if (src.viego && typeof src.viego === 'object') target.viego = Object.assign({}, src.viego);
    if (src.hourly && typeof src.hourly === 'object') target.hourly = Object.assign({}, src.hourly);
    if (Array.isArray(src.newlyUnlocked) && src.newlyUnlocked.length) {
      target.newlyUnlocked = src.newlyUnlocked.slice();
    }
    if (src.bonuses && typeof src.bonuses === 'object') {
      target.bonuses = Object.assign({}, src.bonuses);
    }
    if (src.stats && typeof src.stats === 'object') {
      target.stats = Object.assign({}, src.stats);
    }
    if (src.streak && typeof src.streak === 'object') {
      target.streak = Object.assign({}, src.streak);
    }
    if (src.bundled) target.bundled = true;
    if (src.wispEmpoweredConsumed) target.wispEmpoweredConsumed = true;
    if (typeof src.wispEmpowered === 'boolean') target.wispEmpowered = src.wispEmpowered;
    if (src.shop && typeof src.shop === 'object') target.shop = Object.assign({}, src.shop);
    if (src.dailyContract && typeof src.dailyContract === 'object') target.dailyContract = Object.assign({}, src.dailyContract);
    if (typeof src.essenceGained === 'number' && src.essenceGained >= 0) target.essenceGained = src.essenceGained;
    if (Array.isArray(src.itemProcs)) target.itemProcs = src.itemProcs.slice();
    if (src.infinityEdgeCrit) target.infinityEdgeCrit = true;
    if (src.sunderedSkyProc) target.sunderedSkyProc = true;
    if (src.zhonyaProtected) target.zhonyaProtected = true;
    if (src.hexplateMode) target.hexplateMode = src.hexplateMode;
    if (typeof src.frozenHeartEssenceGained === 'number') target.frozenHeartEssenceGained = src.frozenHeartEssenceGained;
    if (typeof src.frozenHeartRareBuff === 'boolean') target.frozenHeartRareBuff = src.frozenHeartRareBuff;
    if (src.daily && typeof src.daily === 'object') target.daily = Object.assign({}, src.daily);
    if (src.leaderboard && typeof src.leaderboard === 'object') target.leaderboard = Object.assign({}, src.leaderboard);
    if (src.feed && typeof src.feed === 'object') target.feed = Object.assign({}, src.feed);
    if (src.reapEvent && typeof src.reapEvent === 'object') target.reapEvent = Object.assign({}, src.reapEvent);
    if (typeof src.bonusSouls === 'number' && src.bonusSouls > 0) target.bonusSouls = src.bonusSouls;
    return target;
  }

  function cloneRecord(rec, includeTransient) {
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
    return includeTransient === false ? cloned : attachTransientFlags(cloned, rec);
  }

  function storage() {
    return ns.utils.storage;
  }

  /* ---- LocalStorage Adapter ---- */

  function LocalSoulAdapter(options) {
    this.storageKey = (options && options.storageKey) || STORAGE_KEY;
    this.retentionMs = ((options && options.retentionDays) || 90) * 24 * HOUR_MS;
    this.mode = 'local';
    this.label = 'Local Sanctum (Offline)';
    this.prune();
  }

  LocalSoulAdapter.prototype.readAll = function () {
    var parsed = storage().getJson(this.storageKey, {});
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  };

  LocalSoulAdapter.prototype.writeAll = function (map) {
    storage().setJson(this.storageKey, map);
  };

  LocalSoulAdapter.prototype.prune = function () {
    var map = this.readAll();
    var now = Date.now();
    var cutoff = now - this.retentionMs;
    var changed = false;
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var rec = map[keys[i]];
      var activeShield = rec && typeof rec.shieldUntil === 'number' && rec.shieldUntil > now;
      if (!rec || (!activeShield && (typeof rec.reapedAt !== 'number' || rec.reapedAt < cutoff))) {
        delete map[keys[i]];
        changed = true;
      }
    }
    if (changed) this.writeAll(map);
  };

  LocalSoulAdapter.prototype.getSoulRecord = function (key) {
    return Promise.resolve(cloneRecord(this.readAll()[key] || null));
  };

  LocalSoulAdapter.prototype.upsertSoulRecord = function (key, payload) {
    if (!payload) return Promise.resolve(null);
    if (payload.kindredDenied) {
      return Promise.resolve(attachTransientFlags({ key: key, riotId: payload.riotId || key }, payload));
    }
    var map = this.readAll();
    var stored = cloneRecord(payload, false);
    stored.key = key;
    map[key] = stored;
    this.writeAll(map);
    return Promise.resolve(attachTransientFlags(cloneRecord(stored, false), payload));
  };

  LocalSoulAdapter.prototype.searchSoulRecords = function (query) {
    var normalized = ns.normalizeRiotId ? ns.normalizeRiotId(query) : null;
    if (!normalized) return Promise.resolve([]);
    return this.getSoulRecord(normalized.key).then(function (rec) {
      return rec ? [rec] : [];
    });
  };

  /* ---- Remote HTTP Adapter ---- */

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
    var opts = Object.assign({ headers: this.headers, cache: 'no-store' }, fetchOpts || {});
    return ns.utils.fetchJsonWithTimeout(this.endpoint + path, opts, this.timeoutMs).then(function (res) {
      var data = res.data;
      if (res.status === 404) return null;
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
      if (res.status === 429 && data && data.error === 'wisp_cooldown') {
        var wispErr = new Error('Wisp essence cooldown active');
        wispErr.isDomainError = true;
        wispErr.status = 429;
        wispErr.code = 'wisp_cooldown';
        wispErr.retryAfterMs = data.retryAfterMs || 110000;
        throw wispErr;
      }
      if (!res.ok) throw new Error('Soul Store HTTP ' + res.status);
      return data;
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
      var rec = cloneRecord((data && data.record) || data || payload, false);
      return attachTransientFlags(rec, data);
    });
  };

  RemoteSoulAdapter.prototype.getActorStatus = function (reaperKey) {
    var qs = '?status=1' + (reaperKey ? '&reaper=' + encodeURIComponent(reaperKey) : '');
    return this.request(qs, { method: 'GET' });
  };

  RemoteSoulAdapter.prototype.claimWisp = function (reaperKey) {
    return this.request('', {
      method: 'POST',
      body: JSON.stringify({ action: 'claim_wisp', reaperKey: reaperKey || null }),
    });
  };

  RemoteSoulAdapter.prototype.catchWisp = function () {
    return this.request('', {
      method: 'POST',
      body: JSON.stringify({ action: 'catch_wisp' }),
    });
  };

  RemoteSoulAdapter.prototype.searchSoulRecords = function (query) {
    var normalized = ns.normalizeRiotId ? ns.normalizeRiotId(query) : null;
    if (!normalized) return Promise.resolve([]);
    return this.request('?q=' + encodeURIComponent(normalized.key), { method: 'GET' }).then(function (data) {
      if (!data) return [];
      var list = Array.isArray(data.records)
        ? data.records
        : Array.isArray(data)
          ? data
          : data.record
            ? [data.record]
            : [];
      return list.map(function (r) { return cloneRecord(r); }).filter(Boolean);
    });
  };

  /* ---- Unified Service Layer ---- */

  function SoulStoreService(config) {
    var cfg = config || (typeof window !== 'undefined' && window.SOUL_HARVESTER_BACKEND) || {};
    var shieldCfg = ns.SOUL_SHIELD || {};
    this.fallbackAdapter = new LocalSoulAdapter({ retentionDays: shieldCfg.retentionDays || 90 });

    var soulsEndpoint = cfg.endpoint || shieldCfg.endpoint || '/api/souls';
    var shouldUseRemote =
      cfg.mode !== 'local' &&
      Boolean(soulsEndpoint) &&
      (cfg.mode === 'remote' || ns.utils.canUseRemoteHttp());

    this.adapter = shouldUseRemote
      ? new RemoteSoulAdapter(Object.assign({}, cfg, { endpoint: soulsEndpoint }))
      : this.fallbackAdapter;
    this.degradedToLocal = false;

    var dailyCfg = ns.DAILY_HARVEST || {};
    this.resetHourUtc = typeof dailyCfg.resetHourUtc === 'number' ? dailyCfg.resetHourUtc : 0;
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

  SoulStoreService.prototype.canUseEndpoint = function (endpoint) {
    return Boolean(endpoint) && ns.utils.canUseRemoteHttp();
  };

  SoulStoreService.prototype.apiJson = function (url, method, body, timeoutMs) {
    var headers = { Accept: 'application/json' };
    var opts = { method: method || 'GET', headers: headers, cache: 'no-store' };
    if (body !== undefined && opts.method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return ns.utils.fetchJsonWithTimeout(url, opts, timeoutMs).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.data;
    });
  };

  SoulStoreService.prototype.getMode = function () {
    return this.adapter.mode === 'remote' && !this.degradedToLocal ? 'remote' : 'local';
  };

  SoulStoreService.prototype.getModeLabel = function () {
    return this.adapter.mode === 'remote' && this.degradedToLocal
      ? 'Global (Offline Fallback)'
      : this.adapter.label;
  };

  SoulStoreService.prototype.withFallback = function (primaryFn, fallbackFn) {
    var self = this;
    if (this.adapter === this.fallbackAdapter) return primaryFn(this.fallbackAdapter);
    return primaryFn(this.adapter)
      .then(function (res) {
        self.degradedToLocal = false;
        return res;
      })
      .catch(function (err) {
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
      function (a) { return a.getSoulRecord(key); },
      function (fb) { return fb.getSoulRecord(key); }
    );
  };

  SoulStoreService.prototype.upsertSoulRecord = function (key, payload) {
    var self = this;
    return this.withFallback(
      function (a) {
        return a.upsertSoulRecord(key, payload).then(function (saved) {
          if (saved && !saved.kindredDenied) {
            self.fallbackAdapter.upsertSoulRecord(key, saved).catch(function () {});
          }
          return saved;
        });
      },
      function (fb) { return fb.upsertSoulRecord(key, payload); }
    );
  };

  SoulStoreService.prototype.searchSoulRecords = function (query) {
    return this.withFallback(
      function (a) { return a.searchSoulRecords(query); },
      function (fb) { return fb.searchSoulRecords(query); }
    );
  };

  SoulStoreService.prototype.getActorStatus = function (reaperKey) {
    var self = this;
    if (this.adapter === this.fallbackAdapter || typeof this.adapter.getActorStatus !== 'function') {
      return Promise.resolve(null);
    }
    return this.adapter.getActorStatus(reaperKey).then(
      function (data) {
        self.degradedToLocal = false;
        return data || null;
      },
      function () {
        return null;
      }
    );
  };

  SoulStoreService.prototype.claimWisp = function (reaperKey) {
    var self = this;
    if (this.adapter === this.fallbackAdapter || typeof this.adapter.claimWisp !== 'function') {
      return Promise.resolve(null);
    }
    return this.adapter.claimWisp(reaperKey).then(function (data) {
      self.degradedToLocal = false;
      return data || null;
    });
  };

  SoulStoreService.prototype.catchWisp = function () {
    var self = this;
    if (this.adapter === this.fallbackAdapter || typeof this.adapter.catchWisp !== 'function') {
      return Promise.resolve(null);
    }
    return this.adapter.catchWisp().then(function (data) {
      self.degradedToLocal = false;
      return data || null;
    });
  };

  /* ---- Daily Counter ---- */

  SoulStoreService.prototype.readLocalDaily = function (nowMs) {
    var ts = nowMs || Date.now();
    var dayKey = getHarvestDayKey(ts, this.resetHourUtc);
    var parsed = storage().getJson(DAILY_STORAGE_KEY, null);
    var count = parsed && parsed.dayKey === dayKey && typeof parsed.count === 'number'
      ? Math.max(0, Math.floor(parsed.count))
      : 0;
    return {
      dayKey: dayKey,
      count: count,
      resetHourUtc: this.resetHourUtc,
      nextResetAt: getNextResetAt(ts, this.resetHourUtc),
      scope: 'local',
    };
  };

  SoulStoreService.prototype.normalizeDailyPayload = function (data) {
    if (!data || typeof data.count !== 'number') throw new Error('Invalid daily payload');
    var now = Date.now();
    var dayKey = data.dayKey || getHarvestDayKey(now, this.resetHourUtc);
    this.dailyScope = data.scope === 'global' ? 'global' : 'local';
    storage().setJson(DAILY_STORAGE_KEY, { dayKey: dayKey, count: data.count });
    return {
      dayKey: dayKey,
      count: Math.max(0, Math.floor(data.count)),
      resetHourUtc: typeof data.resetHourUtc === 'number' ? data.resetHourUtc : this.resetHourUtc,
      nextResetAt: data.nextResetAt || getNextResetAt(now, this.resetHourUtc),
      scope: this.dailyScope,
    };
  };

  SoulStoreService.prototype.getDailyCount = function () {
    var self = this;
    if (!this.canUseEndpoint(this.dailyEndpoint)) {
      this.dailyScope = 'local';
      return Promise.resolve(this.readLocalDaily());
    }
    return this.apiJson(this.dailyEndpoint, 'GET', undefined, this.dailyTimeoutMs)
      .then(function (data) { return self.normalizeDailyPayload(data); })
      .catch(function () {
        self.dailyScope = 'local';
        return self.readLocalDaily();
      });
  };

  SoulStoreService.prototype.incrementDailyCount = function (amount) {
    var self = this;
    var addBy = typeof amount === 'number' && amount >= 1 && amount <= 7 ? Math.floor(amount) : 1;
    var fallbackIncrement = function () {
      self.dailyScope = 'local';
      var cur = self.readLocalDaily();
      var nextCount = cur.count + addBy;
      storage().setJson(DAILY_STORAGE_KEY, { dayKey: cur.dayKey, count: nextCount });
      cur.count = nextCount;
      return cur;
    };
    if (!this.canUseEndpoint(this.dailyEndpoint)) return Promise.resolve(fallbackIncrement());
    return this.apiJson(this.dailyEndpoint, 'POST', { amount: addBy }, this.dailyTimeoutMs)
      .then(function (data) { return self.normalizeDailyPayload(data); })
      .catch(fallbackIncrement);
  };

  /* ---- Reap Graph ---- */

  SoulStoreService.prototype.readLocalReapEvents = function () {
    var parsed = storage().getJson(REAP_GRAPH_STORAGE_KEY, []);
    if (!Array.isArray(parsed)) return [];
    var cutoff = Date.now() - this.reapsRetentionMs;
    return parsed.filter(function (ev) {
      return ev && typeof ev.timestamp === 'number' && ev.timestamp >= cutoff && ev.targetKey;
    });
  };

  SoulStoreService.prototype.writeLocalReapEvents = function (events) {
    storage().setJson(REAP_GRAPH_STORAGE_KEY, events.slice(0, this.reapsMaxLocal));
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

  function mergeReapEventLists(primary, secondary) {
    var seen = {};
    var out = [];
    var combined = (Array.isArray(primary) ? primary : []).concat(Array.isArray(secondary) ? secondary : []);
    for (var i = 0; i < combined.length; i++) {
      var ev = combined[i];
      if (!ev || !ev.targetKey) continue;
      var sig = ev.id || (ev.accountKey || 'anon') + '|' + ev.targetKey + '|' + ev.timestamp;
      if (seen[sig]) continue;
      seen[sig] = true;
      out.push(ev);
    }
    return out.sort(function (a, b) {
      return (b.timestamp || 0) - (a.timestamp || 0);
    });
  }

  SoulStoreService.prototype.recordLocalReapEvent = function (eventPayload) {
    var p = eventPayload || {};
    var event = {
      id: p.id || Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      accountKey: p.accountKey || null,
      targetKey: p.targetKey,
      targetRiotId: p.targetRiotId,
      targetRegion: p.targetRegion || null,
      ritualId: p.ritualId || 'lantern',
      crime: p.crime || '',
      bonusSouls:
        typeof p.bonusSouls === 'number' && p.bonusSouls >= 1
          ? Math.floor(p.bonusSouls)
          : p.ritualId === 'karthus_requiem'
            ? 3
            : 1,
      timestamp: typeof p.timestamp === 'number' ? p.timestamp : Date.now(),
    };
    var localEvents = this.readLocalReapEvents();
    localEvents.unshift(event);
    this.writeLocalReapEvents(localEvents);
    return event;
  };

  SoulStoreService.prototype.recordReapEvent = function (eventPayload) {
    var self = this;
    var p = eventPayload || {};
    var event = {
      id: p.id || Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      accountKey: p.accountKey || null,
      targetKey: p.targetKey,
      targetRiotId: p.targetRiotId,
      targetRegion: p.targetRegion || null,
      ritualId: p.ritualId || 'lantern',
      crime: p.crime || '',
      bonusSouls:
        typeof p.bonusSouls === 'number' && p.bonusSouls >= 1
          ? Math.floor(p.bonusSouls)
          : p.ritualId === 'karthus_requiem'
            ? 3
            : 1,
      timestamp: typeof p.timestamp === 'number' ? p.timestamp : Date.now(),
    };

    var localEvents = this.readLocalReapEvents();
    localEvents.unshift(event);
    this.writeLocalReapEvents(localEvents);

    if (!this.canUseEndpoint(this.reapsEndpoint)) {
      this.reapsScope = 'local';
      return Promise.resolve({ ok: true, event: event, scope: 'local' });
    }

    return this.apiJson(this.reapsEndpoint, 'POST', event, this.reapsTimeoutMs)
      .then(function (data) {
        self.reapsScope = data && data.scope === 'global' ? 'global' : 'local';
        var resolved = (data && data.event) || event;
        if (resolved.id && resolved.id !== event.id) {
          var updated = self.readLocalReapEvents().map(function (item) {
            return item.id === event.id ? Object.assign({}, item, { id: resolved.id }) : item;
          });
          self.writeLocalReapEvents(updated);
        }
        return { ok: true, event: resolved, scope: self.reapsScope };
      })
      .catch(function () {
        self.reapsScope = 'local';
        return { ok: true, event: event, scope: 'local' };
      });
  };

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
      ? allLocal.filter(function (ev) { return ev.targetKey === boundKey; }).map(stripReaperIdentity)
      : [];
    var localOutgoing = accountKey
      ? allLocal.filter(function (ev) { return ev.accountKey === accountKey; })
      : [];

    var localFallback = {
      key: boundKey || accountKey,
      incoming: localIncoming,
      outgoing: localOutgoing,
      scope: 'local',
    };

    if ((!boundKey && !accountKey) || !this.canUseEndpoint(this.reapsEndpoint)) {
      this.reapsScope = 'local';
      return Promise.resolve(localFallback);
    }

    var params = [];
    if (boundKey) params.push('key=' + encodeURIComponent(boundKey));
    if (accountKey) params.push('account=' + encodeURIComponent(accountKey));

    return this.apiJson(this.reapsEndpoint + '?' + params.join('&'), 'GET', undefined, this.reapsTimeoutMs)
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
        self.reapsScope = 'local';
        return localFallback;
      });
  };

  /* ---- Daily Leaderboard ---- */

  function sortTopEntries(map, limit) {
    if (!map || typeof map !== 'object') return [];
    return Object.keys(map)
      .reduce(function (acc, k) {
        var c = Number(map[k]) || 0;
        if (k && c > 0) acc.push({ name: k, count: c });
        return acc;
      }, [])
      .sort(function (a, b) {
        return b.count !== a.count ? b.count - a.count : a.name.localeCompare(b.name);
      })
      .slice(0, limit);
  }

  SoulStoreService.prototype.readLocalLeaderboardRaw = function (nowMs) {
    var ts = nowMs || Date.now();
    var dayKey = getHarvestDayKey(ts, this.resetHourUtc);
    var parsed = storage().getJson(LEADERBOARD_STORAGE_KEY, null);
    var board = { harvesters: {}, sins: {} };
    if (parsed && parsed.dayKey === dayKey) {
      if (parsed.harvesters && typeof parsed.harvesters === 'object') board.harvesters = parsed.harvesters;
      if (parsed.sins && typeof parsed.sins === 'object') board.sins = parsed.sins;
    }
    return { dayKey: dayKey, board: board, ts: ts };
  };

  SoulStoreService.prototype.formatLocalLeaderboard = function (nowMs) {
    var st = this.readLocalLeaderboardRaw(nowMs);
    return {
      dayKey: st.dayKey,
      harvesters: sortTopEntries(st.board.harvesters, 10),
      sins: sortTopEntries(st.board.sins, 5),
      resetHourUtc: this.resetHourUtc,
      nextResetAt: getNextResetAt(st.ts, this.resetHourUtc),
      scope: 'local',
    };
  };

  SoulStoreService.prototype.normalizeLeaderboardPayload = function (data, fallbackDayKey) {
    if (!data || !Array.isArray(data.harvesters)) throw new Error('Invalid leaderboard payload');
    var now = Date.now();
    this.leaderboardScope = data.scope === 'global' ? 'global' : 'local';
    var normalized = {
      dayKey: data.dayKey || fallbackDayKey || getHarvestDayKey(now, this.resetHourUtc),
      harvesters: data.harvesters,
      sins: Array.isArray(data.sins) ? data.sins : [],
      resetHourUtc: typeof data.resetHourUtc === 'number' ? data.resetHourUtc : this.resetHourUtc,
      nextResetAt: data.nextResetAt || getNextResetAt(now, this.resetHourUtc),
      scope: this.leaderboardScope,
    };
    if (typeof data.total === 'number' && isFinite(data.total)) {
      normalized.total = Math.max(0, Math.floor(data.total));
    }
    return normalized;
  };

  SoulStoreService.prototype.getDailyLeaderboard = function () {
    var self = this;
    if (!this.canUseEndpoint(this.leaderboardEndpoint)) {
      this.leaderboardScope = 'local';
      return Promise.resolve(this.formatLocalLeaderboard());
    }
    return this.apiJson(this.leaderboardEndpoint, 'GET', undefined, this.leaderboardTimeoutMs)
      .then(function (data) { return self.normalizeLeaderboardPayload(data); })
      .catch(function () {
        self.leaderboardScope = 'local';
        return self.formatLocalLeaderboard();
      });
  };

  SoulStoreService.prototype.recordLeaderboardHarvest = function (payload) {
    var self = this;
    var lbCfg = ns.LEADERBOARD || {};
    var wardenName = ns.utils.sanitizeText(
      payload && payload.wardenName,
      lbCfg.maxWardenLen || 18,
      lbCfg.defaultWarden || 'Anonymous Warden',
      true
    );
    var crime = ns.getPublicSin ? ns.getPublicSin(payload && payload.crime) : '';
    var addBy =
      payload && typeof payload.amount === 'number' && payload.amount >= 1 && payload.amount <= 7
        ? Math.floor(payload.amount)
        : 1;

    var local = this.readLocalLeaderboardRaw();
    local.board.harvesters[wardenName] = (Number(local.board.harvesters[wardenName]) || 0) + addBy;
    if (crime) local.board.sins[crime] = (Number(local.board.sins[crime]) || 0) + 1;
    storage().setJson(LEADERBOARD_STORAGE_KEY, {
      dayKey: local.dayKey,
      harvesters: local.board.harvesters,
      sins: local.board.sins,
    });

    if (!this.canUseEndpoint(this.leaderboardEndpoint)) {
      this.leaderboardScope = 'local';
      return Promise.resolve(this.formatLocalLeaderboard());
    }

    return this.apiJson(
      this.leaderboardEndpoint,
      'POST',
      { wardenName: wardenName, crime: crime, amount: addBy },
      this.leaderboardTimeoutMs
    )
      .then(function (data) { return self.normalizeLeaderboardPayload(data, local.dayKey); })
      .catch(function () {
        self.leaderboardScope = 'local';
        return self.formatLocalLeaderboard();
      });
  };

  /* ---- Live Mist Feed ---- */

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
    var existing = storage().getJson(LOCAL_FEED_EXTRAS_KEY, []);
    var list = [entry].concat(Array.isArray(existing) ? existing : []).slice(0, 15);
    storage().setJson(LOCAL_FEED_EXTRAS_KEY, list);
  };

  SoulStoreService.prototype.getLocalFeedItems = function () {
    var toPublicSin = function (raw, ritualId) {
      return SPECIAL_FEED_LABELS[ritualId] || (ns.getPublicSin ? ns.getPublicSin(raw) : '');
    };
    var mapItem = function (ev, regionField) {
      var rId = ev.ritualId || 'lantern';
      return {
        id: ev.id,
        region: ev[regionField] || 'NA',
        ritualId: rId,
        crime: toPublicSin(ev.crime, rId),
        timestamp: ev.timestamp || Date.now(),
      };
    };
    var reaps = this.readLocalReapEvents().slice(0, 15).map(function (e) { return mapItem(e, 'targetRegion'); });
    var rawExtras = storage().getJson(LOCAL_FEED_EXTRAS_KEY, []);
    var extras = (Array.isArray(rawExtras) ? rawExtras : []).map(function (e) { return mapItem(e, 'region'); });
    return reaps
      .concat(extras)
      .sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); })
      .slice(0, 15);
  };

  SoulStoreService.prototype.normalizeFeedPayload = function (data) {
    if (!data || !Array.isArray(data.items)) throw new Error('Invalid feed payload');
    this.feedScope = data.scope === 'global' ? 'global' : 'local';
    return { items: data.items, scope: this.feedScope };
  };

  SoulStoreService.prototype.getRecentFeed = function () {
    var self = this;
    if (!this.canUseEndpoint(this.feedEndpoint)) {
      this.feedScope = 'local';
      return Promise.resolve({ items: this.getLocalFeedItems(), scope: 'local' });
    }
    return this.apiJson(this.feedEndpoint, 'GET', undefined, this.feedTimeoutMs)
      .then(function (data) { return self.normalizeFeedPayload(data); })
      .catch(function () {
        self.feedScope = 'local';
        return { items: self.getLocalFeedItems(), scope: 'local' };
      });
  };

  SoulStoreService.prototype.pushFeedEvent = function (payload) {
    var self = this;
    if (!payload) return Promise.resolve({ items: this.getLocalFeedItems(), scope: this.feedScope });

    if (payload.ritualId === 'kalista_save' || payload.ritualId === 'viego_echo') {
      this.recordLocalFeedExtra(payload);
    }

    if (!this.canUseEndpoint(this.feedEndpoint)) {
      this.feedScope = 'local';
      return Promise.resolve({ items: this.getLocalFeedItems(), scope: 'local' });
    }

    return this.apiJson(
      this.feedEndpoint,
      'POST',
      {
        region: payload.region || 'NA',
        ritualId: payload.ritualId || 'lantern',
        crime: payload.crime || '',
      },
      this.feedTimeoutMs
    )
      .then(function (data) { return self.normalizeFeedPayload(data); })
      .catch(function () {
        self.feedScope = 'local';
        return { items: self.getLocalFeedItems(), scope: 'local' };
      });
  };

  ns.getHarvestDayKey = getHarvestDayKey;
  ns.getNextResetAt = getNextResetAt;
  ns.SoulStoreService = SoulStoreService;
})((window.SoulHarvester = window.SoulHarvester || {}));
