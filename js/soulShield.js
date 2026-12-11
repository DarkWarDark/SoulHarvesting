(function (ns) {
  'use strict';

  /*
   * Soul Shield Registry
   * --------------------
   * Tracks every reaped Riot ID by a normalized lookup key so the exact same
   * soul cannot be spam-reaped back-to-back. Each record stores:
   *   { key, riotId, region, reapedAt, shieldUntil, reapCount, lastCrime, lastRitual }
 *
 * Every reap is protected by the same fixed Soul Shield window
 * (ns.SOUL_SHIELD.cooldownHours, 20h). After it expires the soul can be reaped again.
   *
   * Lookups are exact-key only. The registry intentionally exposes NO
   * "list all / top reaped" API so it can never become a leaderboard.
   */

  var REGISTRY_KEY = 'soul_harvester_shield_v1';
  var LEGACY_COOLDOWN_KEY = 'soul_harvester_shield_cooldown_v1';
  var HOUR_MS = 60 * 60 * 1000;

  /**
   * Normalize a Riot ID into a stable lookup key.
   *   "  xXMidOrFeedXx  #NA1 " -> key "xxmidorfeedxx#na1", display "xXMidOrFeedXx#NA1"
   * Game names may contain inner spaces (collapsed to one); tags never do.
   * Returns null for empty / unusable input.
   */
  function normalizeRiotId(raw) {
    if (raw === null || raw === undefined) return null;
    var str = String(raw);
    if (typeof str.normalize === 'function') str = str.normalize('NFKC');
    str = str.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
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

  /** "5h 03m 12s" / "03m 12s" / "12s" */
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

  function SoulShieldRegistry(config) {
    this.config = config || ns.SOUL_SHIELD || {};
    this.cooldownMs = (this.config.cooldownHours || 20) * HOUR_MS;
    this.records = this.load();
    this.dropLegacySettings();
    this.prune();
  }

  SoulShieldRegistry.prototype.load = function () {
    try {
      var raw = localStorage.getItem(REGISTRY_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_err) {
      return {};
    }
  };

  SoulShieldRegistry.prototype.save = function () {
    try {
      localStorage.setItem(REGISTRY_KEY, JSON.stringify(this.records));
    } catch (_err) {
      // Ignore storage quota errors
    }
  };

  /** The per-user cooldown selector was removed; clean up its old setting. */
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

  /** Shield expiry is always reapedAt + the fixed window, so every soul gets the same protection. */
  SoulShieldRegistry.prototype.getShieldUntil = function (rec) {
    return rec.reapedAt + this.cooldownMs;
  };

  /** Drop stale records past the retention window to keep storage tidy. */
  SoulShieldRegistry.prototype.prune = function () {
    var retentionMs = (this.config.retentionDays || 90) * 24 * HOUR_MS;
    var cutoff = Date.now() - retentionMs;
    var changed = false;
    for (var key in this.records) {
      if (Object.prototype.hasOwnProperty.call(this.records, key)) {
        if (!this.records[key] || this.records[key].reapedAt < cutoff) {
          delete this.records[key];
          changed = true;
        }
      }
    }
    if (changed) this.save();
  };

  /**
   * Exact lookup for one Riot ID.
   * status: 'unknown' (never reaped) | 'shielded' (cooldown active) | 'vulnerable'
   */
  SoulShieldRegistry.prototype.lookup = function (rawRiotId) {
    var id = normalizeRiotId(rawRiotId);
    if (!id) return null;

    var rec = this.records[id.key];
    if (!rec) {
      return { id: id, status: 'unknown', record: null, remainingMs: 0 };
    }

    // Normalize older records (pre-20h rule) to the fixed shield window.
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
   * Attempt to reap a soul. If it is still shielded the reap is BLOCKED and
   * nothing is written. Otherwise the record is created/updated and a fresh
   * shield window starts.
   */
  SoulShieldRegistry.prototype.tryReap = function (rawRiotId, ritualId, crime, region) {
    var status = this.lookup(rawRiotId);
    if (!status) return { ok: false, reason: 'invalid' };
    if (status.status === 'shielded') {
      return { ok: false, reason: 'shielded', status: status };
    }

    var now = Date.now();
    var prev = status.record;
    var cleanCrime = (crime || '').trim();
    var rec = {
      key: status.id.key,
      riotId: status.id.display,
      region: ns.getRegion(region) ? ns.getRegion(region).id : prev ? prev.region || null : null,
      reapedAt: now,
      shieldUntil: now + this.cooldownMs,
      reapCount: (prev ? prev.reapCount || 0 : 0) + 1,
      lastCrime: cleanCrime || (prev ? prev.lastCrime || '' : ''),
      lastRitual: ritualId,
    };

    this.records[rec.key] = rec;
    this.save();
    return { ok: true, record: rec, status: this.lookup(rawRiotId) };
  };

  ns.normalizeRiotId = normalizeRiotId;
  ns.formatCountdown = formatCountdown;
  ns.SoulShieldRegistry = SoulShieldRegistry;
})((window.SoulHarvester = window.SoulHarvester || {}));
