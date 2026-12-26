(function (ns) {
  'use strict';

  function hydrateLazyImg(img) {
    if (!img) return;
    var deferred = img.getAttribute('data-src');
    if (deferred && !img.getAttribute('src')) {
      img.setAttribute('src', deferred);
    }
  }

  function EventsHudController(opts) {
    var o = opts || {};
    this.shield = o.shield;
    this.vault = o.vault;
    this.getState = o.getState || function () { return {}; };
    this.getReapStage = o.getReapStage || function () { return null; };
    this.getFiddlesticks = o.getFiddlesticks || function () { return null; };
    this.onSyncLantern = o.onSyncLantern || function () {};
    this.onSyncTimedRituals = o.onSyncTimedRituals || function () {};

    this.hourlyQuotaCard = document.getElementById('hourly-quota-card');
    this.hourlyQuotaCount = document.getElementById('hourly-quota-count');
    this.hourlyQuotaReset = document.getElementById('hourly-quota-reset');
    this.hourlyQuotaFill = document.getElementById('hourly-quota-fill');
    this.sennaAbsolutionPill = document.getElementById('senna-absolution-pill');
    this.viegoModeBanner = document.getElementById('viego-mode-banner');
    this.viegoModeMeta = document.getElementById('viego-mode-meta');
    this.viegoPresenceEl = document.getElementById('viego-sanctum-presence');
    this.viegoPresenceImg = document.getElementById('viego-presence-img');
    this.viegoPresenceSigil = document.getElementById('viego-presence-sigil');
    this.mordePresenceImg = document.getElementById('morde-presence-img');
    this.threshPresenceImg = document.getElementById('thresh-presence-img');
    this.kindredGazeImg = document.getElementById('kindred-gaze-img');
    this.kindredGazeBloom = document.getElementById('kindred-gaze-bloom');
    this.blackMistSurgeBanner = document.getElementById('black-mist-surge-banner');
    this.blackMistSurgeDetail = document.getElementById('black-mist-surge-detail');
    this.vaultShieldBadge = document.getElementById('vault-shield-duration');

    this.mordePreviewActive = false;
    this.kindredGazeActive = false;
    this.kindredGazeEndTimerId = null;
    this.kindredGazeRollCounter = 0;
    this.viegoIdleTimerId = null;
    this.viegoSpeakGlowTimerId = null;
    this.tickId = null;
    this.lastActivityTs = 0;

    var self = this;
    if (this.viegoPresenceImg) {
      this.viegoPresenceImg.addEventListener('load', function () {
        if (self.viegoPresenceImg.naturalWidth > 0) {
          self.viegoPresenceImg.classList.remove('hidden');
          if (self.viegoPresenceSigil) self.viegoPresenceSigil.classList.add('hidden');
        }
      });
      this.viegoPresenceImg.addEventListener('error', function () {
        self.viegoPresenceImg.classList.add('hidden');
        if (self.viegoPresenceSigil) self.viegoPresenceSigil.classList.remove('hidden');
      });
    }

    var onActivity = function () {
      if (!self.isViegoModeActive()) return;
      var now = Date.now();
      if (now - self.lastActivityTs < 1000) return;
      self.lastActivityTs = now;
      self.scheduleViegoIdleVoice(false);
    };
    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(function (evtName) {
      window.addEventListener(evtName, onActivity, { passive: true });
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        self.clearViegoIdleVoiceTimer();
      } else {
        self.tickAll();
        if (self.isViegoModeActive()) self.scheduleViegoIdleVoice(false);
      }
    });
  }

  EventsHudController.prototype.isViegoModeActive = function () {
    return Boolean(this.shield && typeof this.shield.getViegoState === 'function' && this.shield.getViegoState().active);
  };

  EventsHudController.prototype.setMordePreview = function (active) {
    this.mordePreviewActive = Boolean(active);
    this.syncMordeAura();
    this.onSyncLantern();
  };

  function formatPercent(decimal) {
    var pct = Math.round(decimal * 10000) / 100;
    return (Number.isInteger(pct) ? String(pct) : pct.toFixed(1)) + '%';
  }

  EventsHudController.prototype.syncMordeAura = function () {
    var morde = (ns.RITUALS || []).find(function (r) { return r.id === 'realm_of_death'; });
    var mordeUnlocked = Boolean(morde && ns.getRitualWindowState && ns.getRitualWindowState(morde).unlocked);
    var mordeActive = this.mordePreviewActive || mordeUnlocked;
    var surgeActive = Boolean(ns.isBlackMistSurgeActive && ns.isBlackMistSurgeActive());

    if (mordeActive) {
      hydrateLazyImg(this.mordePresenceImg);
      if (this.kindredGazeActive) this.clearKindredGaze();
    } else if (!this.isViegoModeActive() && !this.kindredGazeActive && !(document.body && document.body.classList.contains('fiddle-ambush-active'))) {
      hydrateLazyImg(this.threshPresenceImg);
    }
    if (document.body) document.body.classList.toggle('morde-event-active', mordeActive);
    if (this.blackMistSurgeBanner) {
      this.blackMistSurgeBanner.classList.toggle('hidden', !(surgeActive || mordeActive));
    }
    if (this.blackMistSurgeDetail) {
      var bonus = (this.shield && this.shield.bonuses && Number(this.shield.bonuses.rareChanceBonus)) || 0;
      if (ns.shop) {
        if (typeof ns.shop.getUpgradeRareBonus === 'function') bonus += ns.shop.getUpgradeRareBonus();
        if (typeof ns.shop.hasEquipped === 'function' && ns.shop.hasEquipped('sundered_sky')) bonus += 0.01;
        if (typeof ns.shop.getDeathsDanceRareBonus === 'function') bonus += ns.shop.getDeathsDanceRareBonus();
        if (typeof ns.shop.isMuramanaTransformed === 'function' && ns.shop.isMuramanaTransformed()) bonus += 0.01;
        if (typeof ns.shop.hasFrozenHeartBuff === 'function' && ns.shop.hasFrozenHeartBuff()) bonus += 0.015;
        if (typeof ns.shop.getHexplateMode === 'function' && ns.shop.getHexplateMode() === 'omen_pulse') bonus += 0.03;
      }
      var basePct = formatPercent(0.02 + bonus);
      var surgePct = formatPercent(0.05 + bonus);
      this.blackMistSurgeDetail.textContent = 'Rare Encounters Boosted (' + basePct + ' \u2192 ' + surgePct + ')';
    }
    if (this.vaultShieldBadge && this.shield) {
      var mins = Math.round((this.shield.cooldownMs || 3600000) / 60000);
      this.vaultShieldBadge.textContent = mins === 60 ? '1h Shield' : mins + 'm Shield';
    }
  };

  EventsHudController.prototype.clearViegoIdleVoiceTimer = function () {
    if (this.viegoIdleTimerId) {
      clearTimeout(this.viegoIdleTimerId);
      this.viegoIdleTimerId = null;
    }
  };

  EventsHudController.prototype.isSanctumIdleForViego = function () {
    if (!this.isViegoModeActive() || !document.body) return false;
    if (!document.body.classList.contains('viego-active') || document.body.classList.contains('viego-intervening')) return false;
    if (document.hidden || this.getState().isReaping) return false;
    return !document.querySelector('.reap-overlay:not(.hidden), .modal-backdrop:not(.hidden)');
  };

  EventsHudController.prototype.scheduleViegoIdleVoice = function (isSubsequent) {
    var self = this;
    this.clearViegoIdleVoiceTimer();
    if (!this.isViegoModeActive() || document.hidden) return;
    var waitMs = Math.round((isSubsequent ? 60000 : 40000) + Math.random() * (isSubsequent ? 50000 : 30000));
    this.viegoIdleTimerId = setTimeout(function () {
      self.viegoIdleTimerId = null;
      if (!self.isViegoModeActive() || document.hidden) return;
      if (!self.isSanctumIdleForViego()) {
        self.scheduleViegoIdleVoice(false);
        return;
      }
      var spoke = Boolean(ns.audio && ns.audio.playViegoIdleVoice && ns.audio.playViegoIdleVoice());
      if (spoke && self.viegoPresenceEl) {
        self.viegoPresenceEl.classList.add('viego-speaking');
        if (self.viegoSpeakGlowTimerId) clearTimeout(self.viegoSpeakGlowTimerId);
        self.viegoSpeakGlowTimerId = setTimeout(function () {
          self.viegoSpeakGlowTimerId = null;
          if (self.viegoPresenceEl) self.viegoPresenceEl.classList.remove('viego-speaking');
        }, 4200);
      }
      self.scheduleViegoIdleVoice(spoke);
    }, waitMs);
  };

  EventsHudController.prototype.syncViegoPresence = function () {
    var stage = this.getReapStage();
    if (stage && stage.phase === 'viego_domination') return;

    var vState = this.shield && this.shield.getViegoState ? this.shield.getViegoState() : { active: false };
    var active = Boolean(vState && vState.active);
    if (active) {
      hydrateLazyImg(this.viegoPresenceImg);
      if (this.kindredGazeActive) this.clearKindredGaze();
    }

    var prevActive = Boolean(document.body && document.body.classList.contains('viego-active'));
    if (document.body) document.body.classList.toggle('viego-active', active);
    if (this.viegoModeBanner) this.viegoModeBanner.classList.toggle('hidden', !active);

    if (active && this.viegoModeMeta) {
      var remStr = ns.formatCountdown ? ns.formatCountdown(Math.max(0, (vState.resetAt || Date.now()) - Date.now())) : '';
      var left = typeof vState.remainingReaps === 'number' ? vState.remainingReaps : 0;
      var echoPct = Math.round((0.1 + ((this.shield && this.shield.bonuses && this.shield.bonuses.viegoEchoBonus) || 0)) * 100);
      this.viegoModeMeta.textContent =
        echoPct + '% Double Souls (+2) \u00B7 ' + left + (left === 1 ? ' reap left' : ' reaps left') + (remStr ? ' \u00B7 ' + remStr : '');
    }

    if (prevActive !== active) {
      if (active) this.scheduleViegoIdleVoice(false);
      else {
        this.clearViegoIdleVoiceTimer();
        if (this.viegoPresenceEl) this.viegoPresenceEl.classList.remove('viego-speaking');
      }
      this.onSyncLantern();
    } else if (active && !this.viegoIdleTimerId && !document.hidden) {
      this.scheduleViegoIdleVoice(false);
    }
  };

  EventsHudController.prototype.renderHourlyQuota = function () {
    if (!this.hourlyQuotaCard || !this.shield) return;
    var q = this.shield.getHourlyQuotaStatus();
    var pct = Math.min(100, Math.max(0, (q.used / q.limit) * 100));
    var resetStr = ns.formatCountdown ? ns.formatCountdown(q.retryAfterMs) : '';
    var isFull = q.used >= q.limit;
    var isWarn = !isFull && q.used >= Math.max(1, q.limit - 3);
    var sennaUnlocked = Boolean(ns.shop && typeof ns.shop.isSennaUnlocked === 'function' && ns.shop.isSennaUnlocked());
    var isSennaSecondHalf = sennaUnlocked && q.used >= Math.floor(q.limit / 2);

    if (this.hourlyQuotaCount) this.hourlyQuotaCount.textContent = q.used + '/' + q.limit;
    if (this.hourlyQuotaReset) {
      this.hourlyQuotaReset.textContent = isFull ? 'Limit reached \u00B7 resets in ' + resetStr : 'Resets in ' + resetStr;
    }
    if (this.hourlyQuotaFill) this.hourlyQuotaFill.style.width = pct.toFixed(1) + '%';
    this.hourlyQuotaCard.classList.toggle('hidden', q.used <= 0);
    this.hourlyQuotaCard.classList.toggle('quota-warn', isWarn);
    this.hourlyQuotaCard.classList.toggle('quota-full', isFull);
    this.hourlyQuotaCard.classList.toggle('senna-absolution-active', isSennaSecondHalf);
    if (this.sennaAbsolutionPill) {
      this.sennaAbsolutionPill.classList.toggle('hidden', !isSennaSecondHalf);
    }
    this.hourlyQuotaCard.title = q.used + ' of ' + q.limit + ' souls reaped this hour \u00B7 resets in ' + resetStr;
  };

  EventsHudController.prototype.isKindredGazeActive = function () {
    return Boolean(this.kindredGazeActive);
  };

  EventsHudController.prototype.isMordeEventActive = function () {
    var morde = (ns.RITUALS || []).find(function (r) { return r.id === 'realm_of_death'; });
    var mordeUnlocked = Boolean(morde && ns.getRitualWindowState && ns.getRitualWindowState(morde).unlocked);
    return Boolean(
      this.mordePreviewActive ||
      mordeUnlocked ||
      (document.body && document.body.classList.contains('morde-event-active'))
    );
  };

  EventsHudController.prototype.isAnyEncounterOrEventActive = function () {
    var fiddle = this.getFiddlesticks();
    var stage = this.getReapStage();
    var st = this.getState();
    if (fiddle && typeof fiddle.isAmbushActive === 'function' && fiddle.isAmbushActive()) return true;
    if (this.isMordeEventActive() || this.isViegoModeActive()) return true;
    if (st && st.isReaping) return true;
    if (stage && typeof stage.isOpen === 'function' && stage.isOpen()) return true;
    if (typeof document !== 'undefined' && document.body) {
      var cl = document.body.classList;
      if (
        cl.contains('fiddle-ambush-active') ||
        cl.contains('morde-event-active') ||
        cl.contains('viego-active') ||
        cl.contains('viego-intervening') ||
        cl.contains('karthus-intervening') ||
        cl.contains('kalista-intervening') ||
        cl.contains('kindred-intervening')
      ) {
        return true;
      }
    }
    return false;
  };

  EventsHudController.prototype.triggerKindredGaze = function (durationMs) {
    var self = this;
    if (this.isAnyEncounterOrEventActive()) return false;
    if (this.kindredGazeEndTimerId) {
      clearTimeout(this.kindredGazeEndTimerId);
      this.kindredGazeEndTimerId = null;
    }
    hydrateLazyImg(this.kindredGazeImg);
    hydrateLazyImg(this.kindredGazeBloom);
    this.kindredGazeActive = true;
    if (document.body) document.body.classList.add('kindred-gaze-active');
    this.onSyncLantern();
    if (ns.audio && typeof ns.audio.playKindredGazeArrival === 'function') {
      ns.audio.playKindredGazeArrival();
    }

    var ms = typeof durationMs === 'number' && durationMs > 0
      ? durationMs
      : Math.round(120000 + Math.random() * 60000); // 2 to 3 minutes
    this.kindredGazeEndTimerId = setTimeout(function () {
      self.clearKindredGaze();
    }, ms);
    return true;
  };

  EventsHudController.prototype.clearKindredGaze = function () {
    if (this.kindredGazeEndTimerId) {
      clearTimeout(this.kindredGazeEndTimerId);
      this.kindredGazeEndTimerId = null;
    }
    if (!this.kindredGazeActive) return;
    this.kindredGazeActive = false;
    if (document.body) document.body.classList.remove('kindred-gaze-active');
    if (!this.isMordeEventActive() && !this.isViegoModeActive() && !(document.body && document.body.classList.contains('fiddle-ambush-active'))) {
      hydrateLazyImg(this.threshPresenceImg);
    }
    this.onSyncLantern();
  };

  EventsHudController.prototype.maybeRollKindredGaze = function (chance) {
    if (this.kindredGazeActive || this.isAnyEncounterOrEventActive()) return false;
    if (Math.random() < chance) return this.triggerKindredGaze();
    return false;
  };

  EventsHudController.prototype.tickAll = function () {
    if (this.vault) this.vault.tickDaily(Date.now());
    this.renderHourlyQuota();
    this.syncMordeAura();
    this.onSyncTimedRituals();
    this.syncViegoPresence();
    this.kindredGazeRollCounter += 1;
    if (this.kindredGazeRollCounter >= 60) {
      this.kindredGazeRollCounter = 0;
      this.maybeRollKindredGaze(0.008);
    }
  };

  EventsHudController.prototype.startTicker = function () {
    var self = this;
    if (this.tickId) clearInterval(this.tickId);
    // Very rare initial roll on load (~1.2%)
    setTimeout(function () {
      if (!document.hidden) self.maybeRollKindredGaze(0.012);
    }, 3500);
    this.tickId = setInterval(function () {
      if (!document.hidden) self.tickAll();
    }, 1000);
  };

  ns.EventsHudController = EventsHudController;
})((window.SoulHarvester = window.SoulHarvester || {}));
