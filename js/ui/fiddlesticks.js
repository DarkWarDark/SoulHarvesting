(function (ns) {
  'use strict';

  var CROW_COUNT_DESKTOP = 16;
  var CROW_COUNT_MOBILE = 8;
  var VORTEX_DURATION_SEC = 1.55;
  var FIDDLE_SELF_CURSE_KEY = 'soul_harvester_fiddle_self_curse_v1';
  var _fiddleSelfCurseMem = false;

  ns.armFiddleSelfCurse = function () {
    _fiddleSelfCurseMem = true;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.setItem) {
        sessionStorage.setItem(FIDDLE_SELF_CURSE_KEY, '1');
      }
    } catch (_e) {}
    return true;
  };

  ns.isFiddleSelfCurseArmed = function () {
    if (_fiddleSelfCurseMem) return true;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem) {
        if (sessionStorage.getItem(FIDDLE_SELF_CURSE_KEY) === '1') {
          _fiddleSelfCurseMem = true;
          return true;
        }
      }
    } catch (_e) {}
    return false;
  };

  ns.consumeFiddleSelfCurse = function () {
    var wasArmed = ns.isFiddleSelfCurseArmed();
    _fiddleSelfCurseMem = false;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.removeItem) {
        sessionStorage.removeItem(FIDDLE_SELF_CURSE_KEY);
      }
    } catch (_e) {}
    return wasArmed;
  };

  // Tattered demonic SVG crow model with ragged feathered wings, hooked beak & glowing crimson eyes
  var CROW_SVG_TEMPLATE =
    '<svg class="fiddle-crow-svg" viewBox="0 0 88 60" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '  <g class="crow-wing-back">' +
    '    <path d="M42 30 C32 10, 18 2, 1 6 L9 13 L3 17 L13 20 L8 25 L28 32 Z" fill="#060407" stroke="#3b1119" stroke-width="1"/>' +
    '    <path d="M22 10 L8 11 M28 16 L14 18" stroke="#5c1622" stroke-width="0.9" stroke-linecap="round"/>' +
    '  </g>' +
    '  <path class="crow-tail" d="M28 32 L1 35 L9 39 L0 44 L14 43 L6 49 L22 44 L33 38 Z" fill="#080509" stroke="#3b1119" stroke-width="0.9"/>' +
    '  <path class="crow-body" d="M26 33 C33 23, 47 20, 60 24 C65 26, 68 31, 66 35 C59 41, 41 42, 27 37 Z" fill="#0b070c" stroke="#4c141f" stroke-width="1.1"/>' +
    '  <path class="crow-head" d="M58 23 C63 18, 72 19, 75 24 C75 28, 71 31, 65 31 Z" fill="#0d080d"/>' +
    '  <path class="crow-beak" d="M74 23 L87 28 L79 29 L83 32 L72 30 Z" fill="#23191c" stroke="#5e2a32" stroke-width="0.8"/>' +
    '  <circle cx="69.2" cy="24.6" r="4.2" fill="#dc2626" opacity="0.45"/>' +
    '  <circle class="crow-eye" cx="69.2" cy="24.6" r="2.1" fill="#ff2a2a"/>' +
    '  <circle cx="69.6" cy="24.3" r="0.85" fill="#ffffff"/>' +
    '  <g class="crow-wing-front">' +
    '    <path d="M48 31 C40 11, 26 2, 6 4 L15 12 L8 16 L19 20 L13 26 L36 34 Z" fill="#10090e" stroke="#6b1826" stroke-width="1.1"/>' +
    '    <path d="M28 9 L14 10 M34 16 L20 18 M39 23 L27 25" stroke="#7f1d1d" stroke-width="0.95" stroke-linecap="round"/>' +
    '  </g>' +
    '</svg>';

  function hydrateLazyImg(img) {
    if (!img) return;
    var deferred = img.getAttribute('data-src');
    if (deferred && !img.getAttribute('src')) {
      img.setAttribute('src', deferred);
    }
  }

  function FiddlesticksController(opts) {
    var o = opts || {};
    this.profile = o.profile || null;
    this.mistFeed = o.mistFeed || null;
    this.mistCanvas = o.mistCanvas || null;
    this.lantern = o.lantern || null;
    this.eventsHud = o.eventsHud || null;
    this.isPausedFn = typeof o.isPaused === 'function' ? o.isPaused : function () { return false; };
    this.isSkipUnlockedFn = typeof o.isSkipUnlocked === 'function' ? o.isSkipUnlocked : function () { return true; };
    this.onSyncLantern = typeof o.onSyncLantern === 'function' ? o.onSyncLantern : function () {};

    this.stageEl = typeof document !== 'undefined' ? document.getElementById('fiddle-ambush-stage') : null;
    this.skipBtn = typeof document !== 'undefined' ? document.getElementById('fiddle-skip-btn') : null;
    this.vortexLayer = typeof document !== 'undefined' ? document.getElementById('fiddle-vortex-layer') : null;
    this.slashFxEl = typeof document !== 'undefined' ? document.getElementById('fiddle-slash-fx') : null;
    this.scarecrowBtn = typeof document !== 'undefined' ? document.getElementById('fiddle-scarecrow-btn') : null;
    this.scarecrowImg = typeof document !== 'undefined' ? document.getElementById('fiddle-scarecrow-img') : null;
    this.armLeftImg = typeof document !== 'undefined' ? document.getElementById('fiddle-arm-left-img') : null;
    this.armRightImg = typeof document !== 'undefined' ? document.getElementById('fiddle-arm-right-img') : null;
    this.legBackImg = typeof document !== 'undefined' ? document.getElementById('fiddle-leg-back-img') : null;
    this.legFrontImg = typeof document !== 'undefined' ? document.getElementById('fiddle-leg-front-img') : null;
    this.scarecrowHint = typeof document !== 'undefined' ? document.getElementById('fiddle-scarecrow-hint') : null;
    this.crowsLayer = typeof document !== 'undefined' ? document.getElementById('fiddle-crows-layer') : null;

    this.activeSeconds = 0;
    this.currentChance = 0;
    this.ambushActive = false;
    this.skipLocked = false;
    this.clickCount = 0;
    this.appearVoiceSrc = null;
    this.ambushTimerId = null;
    this.emergeTimerId = null;
    this.ambientCawTimerId = null;
    this.voiceCycleTimerId = null;
    this.lungeTimerId = null;
    this.shakeTimerId = null;
    this.cleanupTimerId = null;
    this.tickId = null;
    this.crows = [];
    this.featherTimers = [];
    this.crowRafId = 0;
    this.lastCrowFrame = 0;
    this.lastScatterSfxTs = 0;
    this.lastRetaliateTs = 0;
    this.vortexElapsed = 0;
    this.vortexDone = false;
    this.vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    this.vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    this._onCrowResize = null;
    this._onCrowVisibility = null;
    this.prowl = { x: 0, y: 0, tx: 0, ty: 0, facing: 1, lastFacing: 1, bobPhase: 0, waitSec: 0, lungePhase: 0, lungeActive: false };
    this.whisperDeck = ns.utils && ns.FIDDLESTICKS_EVENT
      ? ns.utils.createShuffledDeck(ns.FIDDLESTICKS_EVENT.whispers || [])
      : null;

    var self = this;
    if (this.scarecrowBtn) {
      this.scarecrowBtn.addEventListener('click', function () {
        self.handleScarecrowClick();
      });
    }
    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', function () {
        self.skip();
      });
    }
  }

  FiddlesticksController.prototype.isAmbushActive = function () {
    return Boolean(this.ambushActive);
  };

  FiddlesticksController.prototype.canSkip = function () {
    return Boolean(this.ambushActive && !this.skipLocked && this.isSkipUnlockedFn());
  };

  FiddlesticksController.prototype.syncSkipButton = function () {
    if (!this.skipBtn || !this.skipBtn.classList) return;
    this.skipBtn.classList.toggle('hidden', !this.canSkip());
  };

  FiddlesticksController.prototype.clearAmbushTimers = function (includeCleanup) {
    if (this.ambushTimerId) { clearTimeout(this.ambushTimerId); this.ambushTimerId = null; }
    if (this.emergeTimerId) { clearTimeout(this.emergeTimerId); this.emergeTimerId = null; }
    if (this.ambientCawTimerId) { clearTimeout(this.ambientCawTimerId); this.ambientCawTimerId = null; }
    if (this.voiceCycleTimerId) { clearTimeout(this.voiceCycleTimerId); this.voiceCycleTimerId = null; }
    if (this.lungeTimerId) { clearTimeout(this.lungeTimerId); this.lungeTimerId = null; }
    if (this.shakeTimerId) { clearTimeout(this.shakeTimerId); this.shakeTimerId = null; }
    if (includeCleanup && this.cleanupTimerId) { clearTimeout(this.cleanupTimerId); this.cleanupTimerId = null; }
  };

  FiddlesticksController.prototype.skip = function () {
    if (!this.canSkip()) return false;
    this.clearAmbushTimers(true);

    this.ambushActive = false;
    this.skipLocked = false;
    this.clearCrows();
    if (ns.audio) {
      if (typeof ns.audio.playChampionSkipSting === 'function') {
        ns.audio.playChampionSkipSting('fiddlesticks');
      } else if (typeof ns.audio.stopAllSequenceAudio === 'function') {
        ns.audio.stopAllSequenceAudio();
      } else {
        if (typeof ns.audio.stopFiddlesticksMusic === 'function') ns.audio.stopFiddlesticksMusic(0);
        if (typeof ns.audio.stopVoiceLine === 'function') ns.audio.stopVoiceLine();
      }
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('fiddle-ambush-active', 'fiddle-vortex-active', 'fiddle-emerged', 'fiddle-screen-shake');
    }
    if (this.stageEl) this.stageEl.classList.add('hidden');
    this.syncSkipButton();
    this.onSyncLantern();
    return true;
  };

  FiddlesticksController.prototype.isUnlockedInCompendium = function () {
    if (ns.isFiddlesticksLocalUnlocked && ns.isFiddlesticksLocalUnlocked()) return true;
    var p = this.profile && typeof this.profile.getProfile === 'function' ? this.profile.getProfile() : null;
    if (!p) return false;
    return Boolean(
      (p.stats && p.stats.fiddlesticksWitnessed) ||
      (p.achievements && p.achievements.harbinger_0333)
    );
  };

  FiddlesticksController.prototype.hasTriggeredTonight = function (nowDate) {
    if (!ns.utils || !ns.utils.storage || !ns.getFiddlesticksNightKey) return false;
    return ns.utils.storage.get(ns.getFiddlesticksNightKey(nowDate), '0') === '1';
  };

  FiddlesticksController.prototype.markTriggeredTonight = function (nowDate) {
    if (!ns.utils || !ns.utils.storage || !ns.getFiddlesticksNightKey) return;
    ns.utils.storage.set(ns.getFiddlesticksNightKey(nowDate), '1');
  };

  FiddlesticksController.prototype.isDocumentVisible = function () {
    if (typeof document === 'undefined') return true;
    if (typeof document.visibilityState === 'string') {
      return document.visibilityState === 'visible';
    }
    return !document.hidden;
  };

  FiddlesticksController.prototype.isPaused = function () {
    if (this.isPausedFn()) return true;
    if (typeof document !== 'undefined' && document.body) {
      var cl = document.body.classList;
      if (
        cl.contains('morde-event-active') ||
        cl.contains('viego-active') ||
        cl.contains('viego-intervening') ||
        cl.contains('karthus-intervening') ||
        cl.contains('kalista-intervening') ||
        cl.contains('kindred-intervening')
      ) {
        return true;
      }
      if (document.querySelector && document.querySelector('.modal-backdrop:not(.hidden), .reap-overlay:not(.hidden)')) {
        return true;
      }
    }
    return false;
  };

  FiddlesticksController.prototype.canTick = function (nowDate) {
    if (this.ambushActive) return false;
    if (!this.isDocumentVisible()) return false;
    if (!ns.isWitchingHour || !ns.isWitchingHour(nowDate)) return false;
    if (this.hasTriggeredTonight(nowDate)) return false;
    if (this.isPaused()) return false;
    return true;
  };

  FiddlesticksController.prototype.tick = function (nowDate, rngFn) {
    var now = nowDate instanceof Date ? nowDate : new Date(nowDate || Date.now());
    if (!this.canTick(now)) {
      return {
        ticked: false,
        triggered: false,
        activeSeconds: this.activeSeconds,
        currentChance: this.currentChance,
      };
    }

    var isUnlocked = this.isUnlockedInCompendium();
    var step = ns.advanceFiddlesticksState(
      { activeSeconds: this.activeSeconds, currentChance: this.currentChance },
      isUnlocked
    );
    this.activeSeconds = step.activeSeconds;
    this.currentChance = step.currentChance;

    var roll = typeof rngFn === 'function' ? rngFn() : Math.random();
    if (step.canRoll && roll < step.currentChance) {
      this.stopTicker();
      this.markTriggeredTonight(now);
      this.triggerAmbush({ preview: false });
      return {
        ticked: true,
        triggered: true,
        activeSeconds: this.activeSeconds,
        currentChance: this.currentChance,
      };
    }

    return {
      ticked: true,
      triggered: false,
      activeSeconds: this.activeSeconds,
      currentChance: this.currentChance,
    };
  };

  FiddlesticksController.prototype.getNextTickDelayMs = function (nowDate) {
    if (ns.isWitchingHour && ns.isWitchingHour(nowDate) && !this.hasTriggeredTonight(nowDate)) {
      return 1000;
    }
    var next = new Date(nowDate.getTime());
    next.setHours(3, 33, 0, 0);
    if (next.getTime() <= nowDate.getTime()) {
      next.setDate(next.getDate() + 1);
    }
    var diff = next.getTime() - nowDate.getTime();
    return Math.max(1000, Math.min(30000, diff));
  };

  FiddlesticksController.prototype.startTicker = function () {
    var self = this;
    this.stopTicker();
    var schedule = function (delayMs) {
      self.tickId = setTimeout(function () {
        if (!self.tickId) return;
        self.tickId = null;
        var now = new Date();
        var result = self.tick(now);
        if (!result.triggered && !self.ambushActive && self.tickId === null) {
          schedule(self.getNextTickDelayMs(now));
        }
      }, delayMs);
    };
    schedule(this.getNextTickDelayMs(new Date()));
  };

  FiddlesticksController.prototype.stopTicker = function () {
    if (this.tickId) {
      clearTimeout(this.tickId);
      this.tickId = null;
    }
  };

  FiddlesticksController.prototype.pickProwlWaypoint = function (vw, vh) {
    var padX = Math.max(180, vw * 0.16);
    var groundY = vh * 0.74;
    var candidates = [
      { x: vw * 0.24, y: groundY },
      { x: vw * 0.76, y: groundY - vh * 0.02 },
      { x: vw * 0.38, y: groundY + vh * 0.02 },
      { x: vw * 0.64, y: groundY + vh * 0.01 },
      { x: vw * 0.18, y: groundY + vh * 0.02 },
      { x: vw * 0.82, y: groundY },
    ];
    var best = candidates[Math.floor(Math.random() * candidates.length)];
    for (var tries = 0; tries < 5; tries++) {
      var pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (Math.abs(pick.x - this.prowl.x) > vw * 0.24) {
        best = pick;
        break;
      }
    }
    return {
      x: Math.max(padX, Math.min(vw - padX, best.x)),
      y: Math.max(vh * 0.68, Math.min(vh * 0.8, best.y)),
    };
  };

  FiddlesticksController.prototype.scatterCrow = function (crow, fromX, fromY, playSound) {
    if (!crow || crow.scared) return;
    crow.scared = true;
    crow.mode = 'scatter';
    var dx = crow.x - fromX;
    var dy = crow.y - fromY;
    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var speed = 490 + Math.random() * 280;
    crow.vx = (dx / dist) * speed + (Math.random() - 0.5) * 140;
    crow.vy = (dy / dist) * speed - 110 - Math.random() * 140;
    crow.facing = crow.vx >= 0 ? 1 : -1;
    if (crow.el) {
      crow.el.classList.add('crow-scared');
      this.spawnFeatherBurst(crow.x, crow.y);
    }
    if (playSound && ns.audio && typeof ns.audio.playCrowScatter === 'function') {
      var now = Date.now();
      if (now - this.lastScatterSfxTs > 150) {
        this.lastScatterSfxTs = now;
        ns.audio.playCrowScatter();
      }
    }
  };

  FiddlesticksController.prototype.spawnFeatherBurst = function (x, y) {
    if (!this.crowsLayer || typeof document === 'undefined') return;
    var self = this;
    var batch = [];
    var host = typeof document.createDocumentFragment === 'function' ? document.createDocumentFragment() : this.crowsLayer;
    for (var i = 0; i < 4; i++) {
      var f = document.createElement('span');
      f.className = 'fiddle-feather';
      var angle = Math.random() * Math.PI * 2;
      var dist = 36 + Math.random() * 58;
      f.style.left = x + 'px';
      f.style.top = y + 'px';
      f.style.setProperty('--fx', Math.round(Math.cos(angle) * dist) + 'px');
      f.style.setProperty('--fy', Math.round(Math.sin(angle) * dist + 22) + 'px');
      f.style.setProperty('--frot', Math.round((Math.random() - 0.5) * 340) + 'deg');
      host.appendChild(f);
      batch.push(f);
    }
    if (host !== this.crowsLayer) this.crowsLayer.appendChild(host);
    var tid = setTimeout(function () {
      var idx = self.featherTimers.indexOf(tid);
      if (idx !== -1) self.featherTimers.splice(idx, 1);
      for (var k = 0; k < batch.length; k++) {
        var el = batch[k];
        if (el && el.parentNode) el.parentNode.removeChild(el);
      }
    }, 760);
    this.featherTimers.push(tid);
  };

  FiddlesticksController.prototype.scheduleAmbientCrowCaws = function () {
    var self = this;
    if (this.ambientCawTimerId) {
      clearTimeout(this.ambientCawTimerId);
      this.ambientCawTimerId = null;
    }
    if (!this.ambushActive) return;
    var delay = Math.round(3200 + Math.random() * 2600);
    this.ambientCawTimerId = setTimeout(function () {
      self.ambientCawTimerId = null;
      if (!self.ambushActive) return;
      if (ns.audio && typeof ns.audio.playCrowCaw === 'function') {
        ns.audio.playCrowCaw({ pitch: 430 + Math.random() * 210, duration: 0.28, gain: 0.1 });
        if (Math.random() < 0.55) {
          ns.audio.playCrowCaw({ startOffset: 0.24, pitch: 480 + Math.random() * 190, duration: 0.24, gain: 0.085 });
        }
      }
      self.scheduleAmbientCrowCaws();
    }, delay);
  };

  FiddlesticksController.prototype.scheduleLungeAttacks = function () {
    var self = this;
    if (this.lungeTimerId) {
      clearTimeout(this.lungeTimerId);
      this.lungeTimerId = null;
    }
    if (!this.ambushActive) return;
    var delay = Math.round(4400 + Math.random() * 2600);
    this.lungeTimerId = setTimeout(function () {
      self.lungeTimerId = null;
      if (!self.ambushActive) return;
      self.triggerLungeAttack();
      self.scheduleLungeAttacks();
    }, delay);
  };

  FiddlesticksController.prototype.triggerLungeAttack = function () {
    if (!this.ambushActive) return;
    var self = this;
    this.prowl.lungeActive = true;
    this.prowl.lungePhase = 0;

    if (this.scarecrowBtn && ns.utils) {
      ns.utils.restartCssAnimation(this.scarecrowBtn, 'fiddle-lunging', 730);
    }
    if (this.slashFxEl && ns.utils) {
      ns.utils.restartCssAnimation(this.slashFxEl, 'is-slashing', 580);
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('fiddle-screen-shake');
      if (this.shakeTimerId) clearTimeout(this.shakeTimerId);
      var applyShake = function () {
        if (!self.ambushActive || !document.body) return;
        document.body.classList.add('fiddle-screen-shake');
        self.shakeTimerId = setTimeout(function () {
          self.shakeTimerId = null;
          if (document.body) document.body.classList.remove('fiddle-screen-shake');
        }, 440);
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(applyShake);
      else applyShake();
    }
    if (ns.audio && typeof ns.audio.playFiddlesticksSlash === 'function') {
      ns.audio.playFiddlesticksSlash();
    }
    if (this.mistCanvas && typeof this.mistCanvas.triggerBurst === 'function') {
      this.mistCanvas.triggerBurst('shatter');
    }
  };

  FiddlesticksController.prototype.scheduleNextVoiceLine = function () {
    var self = this;
    if (this.voiceCycleTimerId) {
      clearTimeout(this.voiceCycleTimerId);
      this.voiceCycleTimerId = null;
    }
    if (!this.ambushActive) return;
    var delay = Math.round(2000 + Math.random() * 1000); // 2–3 seconds between voice lines
    this.voiceCycleTimerId = setTimeout(function () {
      self.voiceCycleTimerId = null;
      if (!self.ambushActive) return;
      if (ns.audio && typeof ns.audio.playFiddlesticksSpeak === 'function') {
        var played = ns.audio.playFiddlesticksSpeak(function () {
          self.scheduleNextVoiceLine();
        });
        if (!played) self.scheduleNextVoiceLine();
      }
    }, delay);
  };

  FiddlesticksController.prototype.triggerRetaliationAttack = function () {
    if (!this.ambushActive) return false;
    var self = this;
    var now = Date.now();
    if (now - this.lastRetaliateTs < 650) return false;
    this.lastRetaliateTs = now;
    if (this.voiceCycleTimerId) {
      clearTimeout(this.voiceCycleTimerId);
      this.voiceCycleTimerId = null;
    }
    this.triggerLungeAttack();
    if (ns.audio && typeof ns.audio.playFiddlesticksSpeak === 'function') {
      var played = ns.audio.playFiddlesticksSpeak(function () {
        self.scheduleNextVoiceLine();
      });
      if (!played) this.scheduleNextVoiceLine();
    }
    var scattered = 0;
    for (var i = 0; i < this.crows.length && scattered < 3; i++) {
      if (!this.crows[i].scared) {
        this.scatterCrow(this.crows[i], this.prowl.x, this.prowl.y, false);
        scattered++;
      }
    }
    return true;
  };

  FiddlesticksController.prototype.spawnCrowVortexAndProwl = function () {
    if (!this.crowsLayer || typeof document === 'undefined') return;
    this.clearCrows();
    var self = this;
    var vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    var vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    this.vw = vw;
    this.vh = vh;
    this._onCrowResize = function () {
      self.vw = window.innerWidth;
      self.vh = window.innerHeight;
    };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', this._onCrowResize, { passive: true });
    }
    var count = vw < 768 ? CROW_COUNT_MOBILE : CROW_COUNT_DESKTOP;
    var cx = vw * 0.5;
    var cy = vh * 0.74;
    var maxR = Math.hypot(vw, vh) * 0.62;

    this.vortexElapsed = 0;
    this.vortexDone = false;
    this.prowl = {
      x: cx,
      y: cy,
      tx: vw * 0.26,
      ty: vh * 0.74,
      facing: 1,
      lastFacing: 1,
      bobPhase: 0,
      waitSec: 0.5,
      lungePhase: 0,
      lungeActive: false,
    };

    if (this.scarecrowBtn) {
      this.scarecrowBtn.style.setProperty('--fiddle-face', '1');
      this.scarecrowBtn.style.transform =
        'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%, -50%) scale(0.35)';
    }

    var crowHost = typeof document.createDocumentFragment === 'function' ? document.createDocumentFragment() : this.crowsLayer;
    for (var i = 0; i < count; i++) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'fiddle-crow crow-vortex';
      el.setAttribute('aria-label', 'Scatter crow');
      el.innerHTML = CROW_SVG_TEMPLATE;

      var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.65;
      var radius = maxR * (0.65 + Math.random() * 0.65);
      var depth = 0.62 + Math.random() * 0.95;
      var spinDir = i % 3 === 0 ? -1 : 1;
      var startX = cx + Math.cos(angle) * radius;
      var startY = cy + Math.sin(angle) * radius * 0.72;

      var crow = {
        el: el,
        mode: 'vortex',
        angle: angle,
        radius: radius,
        startRadius: radius,
        spinDir: spinDir,
        angVel: (3.6 + Math.random() * 4.4) * spinDir,
        jitterFreq: 6 + Math.random() * 10,
        jitterAmp: 22 + Math.random() * 48,
        x: startX,
        y: startY,
        vx: (Math.random() < 0.5 ? -1 : 1) * (105 + Math.random() * 125),
        vy: (Math.random() - 0.5) * 34,
        targetX: vw * (0.1 + Math.random() * 0.8),
        targetY: vh * (0.1 + Math.random() * 0.75),
        retargetTimer: 1.5 + Math.random() * 2.5,
        gliding: false,
        glideTimer: 0.8 + Math.random() * 1.4,
        speedBase: (115 + Math.random() * 125) * (0.78 + depth * 0.32),
        scale: depth,
        facing: 1,
        bankDeg: 0,
        scared: false,
        gone: false,
      };

      el.style.setProperty('--flap-dur', (0.22 + Math.random() * 0.14).toFixed(2) + 's');
      el.style.opacity = String(Math.min(1, 0.56 + depth * 0.4).toFixed(2));
      (function (c) {
        el.addEventListener('pointerenter', function (e) {
          if (c.mode !== 'vortex') self.scatterCrow(c, e.clientX || c.x, e.clientY || c.y, true);
        });
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          self.scatterCrow(c, e.clientX || c.x, e.clientY || c.y, true);
        });
      })(crow);

      crowHost.appendChild(el);
      this.crows.push(crow);
    }
    if (crowHost !== this.crowsLayer) this.crowsLayer.appendChild(crowHost);

    this.lastCrowFrame = typeof performance !== 'undefined' ? performance.now() : Date.now();
    var stepFrame = function (ts) {
      if (typeof document !== 'undefined' && document.hidden) {
        self.crowRafId = 0;
        return;
      }
      var nowTs = ts || Date.now();
      var dt = Math.min(0.05, Math.max(0.008, (nowTs - self.lastCrowFrame) / 1000));
      self.lastCrowFrame = nowTs;
      var curW = self.vw || 1280;
      var curH = self.vh || 720;
      var centerX = curW * 0.5;
      var centerY = curH * 0.52;

      if (!self.vortexDone) {
        self.vortexElapsed += dt;
        if (self.vortexElapsed >= VORTEX_DURATION_SEC) {
          self.vortexDone = true;
          for (var k = 0; k < self.crows.length; k++) {
            var vc = self.crows[k];
            if (vc.mode === 'vortex') {
              vc.mode = 'roam';
              var burstAng = vc.angle + (Math.random() - 0.5) * 0.6;
              vc.vx = Math.cos(burstAng) * vc.speedBase * 1.45;
              vc.vy = Math.sin(burstAng) * vc.speedBase * 1.1;
              vc.targetX = curW * (0.08 + Math.random() * 0.84);
              vc.targetY = curH * (0.08 + Math.random() * 0.78);
              vc.facing = vc.vx >= 0 ? 1 : -1;
              if (vc.el) vc.el.classList.remove('crow-vortex');
            }
          }
        }
      }

      // Menacing predatory stalk + stride lurch + lunge-toward-camera scale
      if (self.ambushActive && self.vortexDone && self.scarecrowBtn) {
        var pr = self.prowl;
        pr.bobPhase += dt * 4.65; // Synced to 1.35s articulated leg stride cycle
        if (pr.waitSec > 0) {
          pr.waitSec -= dt;
        } else {
          var pdx = pr.tx - pr.x;
          var pdy = pr.ty - pr.y;
          var pdist = Math.hypot(pdx, pdy);
          if (pdist < 28) {
            var wp = self.pickProwlWaypoint(curW, curH);
            pr.tx = wp.x;
            pr.ty = wp.y;
            pr.waitSec = 0.25 + Math.random() * 0.65;
          } else {
            // Predatory lurch: bursts forward on each stride step
            var strideSurge = Math.max(0, Math.sin(pr.bobPhase));
            var prowlSpeed = 48 + strideSurge * 64;
            pr.x += (pdx / pdist) * prowlSpeed * dt;
            pr.y += (pdy / pdist) * prowlSpeed * dt;
            if (Math.abs(pdx) > 16) pr.facing = pdx >= 0 ? 1 : -1;
          }
        }

        var lungeScale = 1;
        var lungeDropY = 0;
        if (pr.lungeActive) {
          pr.lungePhase += dt / 0.72;
          if (pr.lungePhase >= 1) {
            pr.lungeActive = false;
            pr.lungePhase = 0;
          } else {
            var lungeCurve = Math.sin(pr.lungePhase * Math.PI);
            lungeScale = 1 + lungeCurve * 0.42;
            lungeDropY = -lungeCurve * 28;
          }
        }

        var bobY = Math.abs(Math.sin(pr.bobPhase)) * -14 + lungeDropY;
        var leanDeg = (3.4 + Math.sin(pr.bobPhase * 0.5) * 3.2) * pr.facing;
        if (pr.facing !== pr.lastFacing) {
          pr.lastFacing = pr.facing;
          self.scarecrowBtn.style.setProperty('--fiddle-face', String(pr.facing));
        }
        self.scarecrowBtn.style.transform =
          'translate3d(' + pr.x.toFixed(1) + 'px,' + (pr.y + bobY).toFixed(1) + 'px,0) ' +
          'translate(-50%, -50%) scale(' + lungeScale.toFixed(3) + ') rotate(' + leanDeg.toFixed(2) + 'deg)';
      }

      var alive = 0;
      var tNorm = Math.min(1, self.vortexElapsed / VORTEX_DURATION_SEC);
      var easeIn = 1 - Math.pow(1 - tNorm, 2.2);

      for (var j = 0; j < self.crows.length; j++) {
        var c = self.crows[j];
        if (c.gone) continue;

        if (c.mode === 'vortex') {
          c.angle += c.angVel * (1.2 + easeIn * 3.1) * dt;
          var chaosWobble = Math.sin(self.vortexElapsed * c.jitterFreq + j) * c.jitterAmp * (1 - easeIn * 0.6);
          c.radius = Math.max(18, c.startRadius * (1 - easeIn * 0.94) + chaosWobble);
          c.x = centerX + Math.cos(c.angle) * c.radius;
          c.y = centerY + Math.sin(c.angle) * c.radius * 0.76;
          var tx = -Math.sin(c.angle) * c.spinDir;
          c.facing = tx >= 0 ? 1 : -1;
          alive++;
          if (c.el) {
            var vScale = c.scale * (0.8 + (1 - easeIn) * 0.65);
            c.el.style.transform =
              'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) ' +
              'scale(' + (vScale * c.facing).toFixed(2) + ',' + vScale.toFixed(2) + ') ' +
              'rotate(' + (Math.sin(c.angle * 2) * 38).toFixed(1) + 'deg)';
          }
          continue;
        }

        if (c.scared) {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy -= 48 * dt;
          if (c.x < -160 || c.x > curW + 160 || c.y < -160 || c.y > curH + 160) {
            c.gone = true;
            if (c.el && c.el.parentNode) c.el.parentNode.removeChild(c.el);
            continue;
          }
          alive++;
          if (c.el) {
            c.el.style.transform =
              'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) ' +
              'scale(' + (c.scale * c.facing).toFixed(2) + ',' + c.scale.toFixed(2) + ') ' +
              'rotate(' + (-20 * c.facing).toFixed(1) + 'deg)';
          }
          continue;
        }

        // Natural crow flight: curved steering + organic flap/glide alternation
        c.retargetTimer -= dt;
        var tdx = c.targetX - c.x;
        var tdy = c.targetY - c.y;
        var tdist = Math.hypot(tdx, tdy) || 1;
        if (c.retargetTimer <= 0 || tdist < 65) {
          c.retargetTimer = 1.6 + Math.random() * 2.8;
          // 35% chance to swoop near Fiddlesticks, otherwise cruise across the Sanctum
          if (self.ambushActive && Math.random() < 0.35) {
            var orbAng = Math.random() * Math.PI * 2;
            c.targetX = Math.max(50, Math.min(curW - 50, self.prowl.x + Math.cos(orbAng) * (130 + Math.random() * 140)));
            c.targetY = Math.max(50, Math.min(curH - 50, self.prowl.y + Math.sin(orbAng) * (90 + Math.random() * 110)));
          } else {
            c.targetX = curW * (0.05 + Math.random() * 0.9);
            c.targetY = curH * (0.06 + Math.random() * 0.8);
          }
        }

        c.glideTimer -= dt;
        if (c.glideTimer <= 0) {
          c.gliding = !c.gliding;
          c.glideTimer = c.gliding ? 0.65 + Math.random() * 1.15 : 0.95 + Math.random() * 1.45;
          if (c.el) c.el.classList.toggle('crow-gliding', c.gliding);
        }

        var desiredSpeed = c.gliding ? c.speedBase * 0.88 : c.speedBase * 1.14;
        var desiredVx = (tdx / tdist) * desiredSpeed;
        var desiredVy = (tdy / tdist) * desiredSpeed + (c.gliding ? 26 : -14);
        var turnRate = Math.min(1, dt * 2.4);
        c.vx += (desiredVx - c.vx) * turnRate;
        c.vy += (desiredVy - c.vy) * turnRate;
        c.x += c.vx * dt;
        c.y += c.vy * dt;

        if (Math.abs(c.vx) > 12) c.facing = c.vx >= 0 ? 1 : -1;
        var pitchAngle = Math.max(-28, Math.min(28, Math.atan2(c.vy, Math.abs(c.vx) + 40) * (180 / Math.PI)));
        c.bankDeg += (pitchAngle * c.facing - c.bankDeg) * Math.min(1, dt * 6);

        alive++;
        if (c.el) {
          c.el.style.transform =
            'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) ' +
            'scale(' + (c.scale * c.facing).toFixed(2) + ',' + c.scale.toFixed(2) + ') ' +
            'rotate(' + c.bankDeg.toFixed(1) + 'deg)';
        }
      }

      if (alive > 0) {
        self.crowRafId = requestAnimationFrame(stepFrame);
      } else {
        self.crowRafId = 0;
      }
    };

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._onCrowVisibility = function () {
        if (document.hidden) {
          if (self.crowRafId && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(self.crowRafId);
            self.crowRafId = 0;
          }
          return;
        }
        if (!self.crowRafId && typeof requestAnimationFrame === 'function' && (self.ambushActive || self.crows.some(function (cr) { return !cr.gone; }))) {
          self.lastCrowFrame = typeof performance !== 'undefined' ? performance.now() : Date.now();
          self.crowRafId = requestAnimationFrame(stepFrame);
        }
      };
      document.addEventListener('visibilitychange', this._onCrowVisibility);
    }

    if (typeof requestAnimationFrame === 'function') {
      this.crowRafId = requestAnimationFrame(stepFrame);
    }
  };

  FiddlesticksController.prototype.disperseAllCrows = function () {
    var vw = this.vw || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    var vh = this.vh || (typeof window !== 'undefined' ? window.innerHeight : 720);
    for (var i = 0; i < this.crows.length; i++) {
      this.scatterCrow(this.crows[i], vw * 0.5, vh * 0.52, false);
    }
  };

  FiddlesticksController.prototype.clearCrows = function () {
    if (this.crowRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.crowRafId);
      this.crowRafId = 0;
    }
    if (this._onCrowResize && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', this._onCrowResize);
      this._onCrowResize = null;
    }
    if (this._onCrowVisibility && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this._onCrowVisibility);
      this._onCrowVisibility = null;
    }
    if (this.featherTimers && this.featherTimers.length) {
      for (var fi = 0; fi < this.featherTimers.length; fi++) {
        clearTimeout(this.featherTimers[fi]);
      }
      this.featherTimers.length = 0;
    }
    this.crows = [];
    if (this.crowsLayer) this.crowsLayer.innerHTML = '';
  };

  FiddlesticksController.prototype.handleScarecrowClick = function () {
    if (!this.ambushActive) return;
    var clicksNeeded = (ns.FIDDLESTICKS_EVENT && ns.FIDDLESTICKS_EVENT.clicksToBanish) || 3;
    this.clickCount += 1;
    var remaining = Math.max(0, clicksNeeded - this.clickCount);

    if (this.scarecrowBtn && ns.utils) {
      ns.utils.restartCssAnimation(this.scarecrowBtn, 'fiddle-hit-recoil', 360);
    }

    var scattered = 0;
    for (var i = 0; i < this.crows.length && scattered < 4; i++) {
      if (!this.crows[i].scared) {
        this.scatterCrow(this.crows[i], this.prowl.x, this.prowl.y, scattered === 0);
        scattered++;
      }
    }

    if (remaining <= 0) {
      this.endAmbush('banished');
      return;
    }

    if (this.scarecrowHint) {
      this.scarecrowHint.textContent =
        remaining === 1 ? '03:33 \u00B7 1 more click to banish!' : '03:33 \u00B7 ' + remaining + ' clicks to banish';
    }
  };

  FiddlesticksController.prototype.triggerAmbush = function (opts) {
    var o = opts || {};
    var self = this;
    var cfg = ns.FIDDLESTICKS_EVENT || { durationMs: 25000, clicksToBanish: 3 };

    this.clearAmbushTimers(true);

    // Bidirectional Kindred's Gaze rule: Fiddlesticks immediately banishes Kindred's Gaze on emerge
    if (this.eventsHud && typeof this.eventsHud.clearKindredGaze === 'function') {
      this.eventsHud.clearKindredGaze();
    }
    if (this.lantern && typeof this.lantern.resetKindredPokes === 'function') {
      this.lantern.resetKindredPokes();
    }

    var wasAlreadyUnlocked = this.isUnlockedInCompendium();
    this.ambushActive = true;
    this.skipLocked = !wasAlreadyUnlocked;
    this.clickCount = 0;

    if (ns.shop && typeof ns.shop.recordFiddleEncounter === 'function') {
      ns.shop.recordFiddleEncounter();
    }

    // 100% client-side Compendium, hidden achievement & session receipt stamp (zero KV writes)
    if (ns.markFiddlesticksLocalUnlocked) ns.markFiddlesticksLocalUnlocked();
    if (ns.markChampionDiscovered) ns.markChampionDiscovered('fiddlesticks', this.profile && this.profile.getProfile ? this.profile.getProfile() : null);
    if (ns.markFiddleTerrifiedSession) ns.markFiddleTerrifiedSession();
    this.syncSkipButton();

    if (this.profile) {
      if (typeof this.profile.handleFiddlesticksLocalUnlock === 'function') {
        this.profile.handleFiddlesticksLocalUnlock(!wasAlreadyUnlocked || Boolean(o.preview));
      } else if (!wasAlreadyUnlocked && typeof this.profile.showAchievementToast === 'function') {
        this.profile.showAchievementToast('harbinger_0333');
      }
    }

    // Hydrate all 5 articulated cutout layers (body + arms + legs)
    hydrateLazyImg(this.scarecrowImg);
    hydrateLazyImg(this.armLeftImg);
    hydrateLazyImg(this.armRightImg);
    hydrateLazyImg(this.legBackImg);
    hydrateLazyImg(this.legFrontImg);

    if (this.scarecrowHint) {
      this.scarecrowHint.textContent = '03:33 \u00B7 Click 3x to banish';
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('fiddle-ambush-active', 'fiddle-vortex-active');
      document.body.classList.remove('fiddle-emerged');
    }
    if (this.stageEl) this.stageEl.classList.remove('hidden');

    // Start looping ambient horror music with smooth fade-in + crowstorm chorus & appearance voiceline
    if (ns.audio && typeof ns.audio.startFiddlesticksMusic === 'function') {
      ns.audio.startFiddlesticksMusic(2200);
    }
    if (ns.audio && typeof ns.audio.playFiddlesticksAppear === 'function') {
      this.appearVoiceSrc = ns.audio.playFiddlesticksAppear(function () {
        self.scheduleNextVoiceLine();
      });
      if (!this.appearVoiceSrc) this.scheduleNextVoiceLine();
    }

    if (this.mistCanvas && typeof this.mistCanvas.triggerBurst === 'function') {
      this.mistCanvas.triggerBurst('shatter');
    }
    this.onSyncLantern();
    this.spawnCrowVortexAndProwl();

    // After chaotic vortex closes in (~1.35s), burst Fiddlesticks out with an immediate jump-lunge & slash!
    this.emergeTimerId = setTimeout(function () {
      self.emergeTimerId = null;
      if (!self.ambushActive) return;
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('fiddle-vortex-active');
        document.body.classList.add('fiddle-emerged');
      }
      self.triggerLungeAttack();
      self.scheduleAmbientCrowCaws();
      self.scheduleLungeAttacks();
    }, 1350);

    // Inject eerie mimicry whisper into Mist Feed (client-side only, zero KV writes)
    if (this.mistFeed && typeof this.mistFeed.injectLocalWhisper === 'function') {
      var whisper = this.whisperDeck
        ? this.whisperDeck.next('I\u2019m coming to help... Where are you?')
        : 'I\u2019m coming to help... Where are you?';
      this.mistFeed.injectLocalWhisper({
        region: '03:33',
        ritualId: 'fiddlesticks_ambush',
        crime: whisper,
        timestamp: Date.now(),
      });
    }

    var durationMs = typeof o.durationMs === 'number' && o.durationMs > 0 ? o.durationMs : cfg.durationMs || 25000;
    this.ambushTimerId = setTimeout(function () {
      self.ambushTimerId = null;
      self.endAmbush('timeout');
    }, durationMs);

    return true;
  };

  FiddlesticksController.prototype.endAmbush = function (reason) {
    var self = this;
    this.clearAmbushTimers(false);
    if (!this.ambushActive) return;

    this.ambushActive = false;
    this.skipLocked = false;
    this.syncSkipButton();

    if (reason === 'banished' && typeof ns.armFiddleSelfCurse === 'function') {
      ns.armFiddleSelfCurse();
    }

    // Fade out looping ambient music + play a second, different voiceline + crow scatter
    if (ns.audio && typeof ns.audio.stopFiddlesticksMusic === 'function') {
      ns.audio.stopFiddlesticksMusic(1600);
    }
    if (ns.audio && typeof ns.audio.playFiddlesticksLeave === 'function') {
      ns.audio.playFiddlesticksLeave(this.appearVoiceSrc);
    }

    this.disperseAllCrows();
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('fiddle-ambush-active', 'fiddle-vortex-active', 'fiddle-emerged', 'fiddle-screen-shake');
    }
    this.onSyncLantern();

    if (this.cleanupTimerId) clearTimeout(this.cleanupTimerId);
    this.cleanupTimerId = setTimeout(function () {
      self.cleanupTimerId = null;
      if (!self.ambushActive) {
        if (self.stageEl) self.stageEl.classList.add('hidden');
        self.clearCrows();
      }
    }, 1150);
  };

  FiddlesticksController.prototype.triggerCurseStorm = function () {
    if (this.cleanupTimerId) {
      clearTimeout(this.cleanupTimerId);
      this.cleanupTimerId = null;
    }
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.add('fiddle-vortex-active', 'fiddle-curse-storm');
      document.body.classList.remove('fiddle-emerged');
    }
    if (this.stageEl && this.stageEl.classList) {
      this.stageEl.classList.remove('hidden');
    }
    if (typeof this.spawnCrowVortexAndProwl === 'function') {
      this.spawnCrowVortexAndProwl();
    }
    if (ns.audio && typeof ns.audio.playCrowMurderChorus === 'function') {
      ns.audio.playCrowMurderChorus();
    }
    if (this.mistCanvas && typeof this.mistCanvas.triggerBurst === 'function') {
      this.mistCanvas.triggerBurst('shatter');
    }
  };

  FiddlesticksController.prototype.stopCurseStorm = function () {
    if (typeof this.clearCrows === 'function') {
      this.clearCrows();
    }
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove('fiddle-vortex-active', 'fiddle-curse-storm', 'fiddle-emerged');
    }
    if (this.stageEl && this.stageEl.classList && !this.ambushActive) {
      this.stageEl.classList.add('hidden');
    }
  };

  ns.FiddlesticksController = FiddlesticksController;
})((window.SoulHarvester = window.SoulHarvester || {}));
