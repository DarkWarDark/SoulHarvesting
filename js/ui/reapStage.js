(function (ns) {
  'use strict';

  var SHARD_CONFIGS = [
    { tx: '-160px', ty: '-105px', rot: '-140deg', delay: '0.24s', size: 15 },
    { tx: '-120px', ty: '92px', rot: '110deg', delay: '0.26s', size: 12 },
    { tx: '155px', ty: '-115px', rot: '165deg', delay: '0.22s', size: 16 },
    { tx: '175px', ty: '78px', rot: '-120deg', delay: '0.28s', size: 13 },
    { tx: '-50px', ty: '-145px', rot: '95deg', delay: '0.25s', size: 11 },
    { tx: '60px', ty: '130px', rot: '-95deg', delay: '0.29s', size: 14 },
    { tx: '-195px', ty: '-18px', rot: '200deg', delay: '0.27s', size: 10 },
    { tx: '200px', ty: '-26px', rot: '-190deg', delay: '0.24s', size: 11 },
    { tx: '-88px', ty: '-44px', rot: '75deg', delay: '0.30s', size: 9 },
    { tx: '102px', ty: '38px', rot: '-75deg', delay: '0.31s', size: 10 },
    { tx: '-18px', ty: '125px', rot: '135deg', delay: '0.28s', size: 12 },
    { tx: '28px', ty: '-125px', rot: '-155deg', delay: '0.29s', size: 13 },
    { tx: '-145px', ty: '45px', rot: '-180deg', delay: '0.33s', size: 11 },
    { tx: '140px', ty: '-55px', rot: '145deg', delay: '0.34s', size: 12 },
    { tx: '-25px', ty: '-85px', rot: '85deg', delay: '0.35s', size: 9 },
    { tx: '35px', ty: '88px', rot: '-110deg', delay: '0.36s', size: 10 },
    { tx: '-215px', ty: '40px', rot: '220deg', delay: '0.32s', size: 8 },
    { tx: '215px', ty: '32px', rot: '-210deg', delay: '0.34s', size: 9 },
  ];

  var BLOOD_DROP_CONFIGS = [
    { bx: '-145px', by: '-58px', dx: '-185px', dy: '98px', rot: '-35deg', delay: '0.22s', w: 12, h: 18 },
    { bx: '-102px', by: '-84px', dx: '-132px', dy: '72px', rot: '-18deg', delay: '0.24s', w: 10, h: 15 },
    { bx: '152px', by: '-74px', dx: '190px', dy: '86px', rot: '38deg', delay: '0.22s', w: 13, h: 19 },
    { bx: '122px', by: '28px', dx: '156px', dy: '142px', rot: '55deg', delay: '0.24s', w: 11, h: 16 },
    { bx: '-178px', by: '18px', dx: '-215px', dy: '132px', rot: '-52deg', delay: '0.25s', w: 9, h: 14 },
    { bx: '64px', by: '-96px', dx: '86px', dy: '64px', rot: '22deg', delay: '0.23s', w: 10, h: 16 },
    { bx: '-48px', by: '42px', dx: '-68px', dy: '148px', rot: '-26deg', delay: '0.26s', w: 12, h: 17 },
    { bx: '185px', by: '-22px', dx: '222px', dy: '118px', rot: '46deg', delay: '0.25s', w: 9, h: 14 },
    { bx: '-22px', by: '-74px', dx: '-34px', dy: '92px', rot: '-12deg', delay: '0.28s', w: 8, h: 13 },
    { bx: '92px', by: '48px', dx: '116px', dy: '154px', rot: '32deg', delay: '0.27s', w: 10, h: 15 },
    { bx: '-160px', by: '-92px', dx: '-210px', dy: '48px', rot: '-42deg', delay: '0.29s', w: 11, h: 16 },
    { bx: '165px', by: '62px', dx: '215px', dy: '165px', rot: '48deg', delay: '0.30s', w: 12, h: 18 },
    { bx: '-72px', by: '-105px', dx: '-95px', dy: '38px', rot: '-20deg', delay: '0.31s', w: 9, h: 14 },
    { bx: '38px', by: '-112px', dx: '52px', dy: '36px', rot: '16deg', delay: '0.30s', w: 8, h: 13 },
    { bx: '-128px', by: '68px', dx: '-162px', dy: '170px', rot: '-40deg', delay: '0.32s', w: 11, h: 16 },
    { bx: '18px', by: '76px', dx: '24px', dy: '175px', rot: '14deg', delay: '0.33s', w: 10, h: 15 },
    { bx: '-205px', by: '-36px', dx: '-250px', dy: '96px', rot: '-64deg', delay: '0.31s', w: 8, h: 12 },
    { bx: '205px', by: '-52px', dx: '248px', dy: '74px', rot: '60deg', delay: '0.32s', w: 9, h: 13 },
    { bx: '-12px', by: '18px', dx: '-18px', dy: '145px', rot: '-8deg', delay: '0.35s', w: 13, h: 19 },
    { bx: '76px', by: '-34px', dx: '104px', dy: '112px', rot: '28deg', delay: '0.34s', w: 11, h: 16 },
    { bx: '-84px', by: '12px', dx: '-114px', dy: '124px', rot: '-30deg', delay: '0.36s', w: 10, h: 15 },
    { bx: '132px', by: '-102px', dx: '168px', dy: '44px', rot: '34deg', delay: '0.35s', w: 9, h: 13 },
    { bx: '-152px', by: '96px', dx: '-192px', dy: '186px', rot: '-48deg', delay: '0.37s', w: 8, h: 12 },
    { bx: '48px', by: '98px', dx: '64px', dy: '188px', rot: '22deg', delay: '0.36s', w: 11, h: 16 },
  ];

  var BLOOD_SPLAT_CONFIGS = [
    { x: '16%', y: '22%', size: 46, delay: '0.24s', rot: '-18deg' },
    { x: '80%', y: '26%', size: 54, delay: '0.26s', rot: '24deg' },
    { x: '24%', y: '74%', size: 50, delay: '0.29s', rot: '12deg' },
    { x: '76%', y: '72%', size: 44, delay: '0.31s', rot: '-28deg' },
    { x: '50%', y: '52%', size: 68, delay: '0.25s', rot: '6deg' },
    { x: '36%', y: '34%', size: 36, delay: '0.33s', rot: '-35deg' },
    { x: '64%', y: '62%', size: 38, delay: '0.35s', rot: '30deg' },
  ];

  var BLOOD_DRIP_CONFIGS = [
    { x: '18%', y: '18%', h: '140px', w: '5px', delay: '0.28s' },
    { x: '32%', y: '44%', h: '120px', w: '4px', delay: '0.31s' },
    { x: '47%', y: '48%', h: '155px', w: '6px', delay: '0.27s' },
    { x: '56%', y: '42%', h: '130px', w: '4px', delay: '0.33s' },
    { x: '72%', y: '24%', h: '145px', w: '5px', delay: '0.29s' },
    { x: '84%', y: '30%', h: '110px', w: '3px', delay: '0.35s' },
  ];

  var SPAM_PINGS = [
    { x: '-38%', y: '-34%', delay: '0.04s' },
    { x: '36%', y: '-38%', delay: '0.08s' },
    { x: '-44%', y: '18%', delay: '0.13s' },
    { x: '42%', y: '22%', delay: '0.18s' },
    { x: '4%', y: '-46%', delay: '0.22s' },
    { x: '-22%', y: '36%', delay: '0.27s' },
    { x: '26%', y: '-16%', delay: '0.31s' },
  ];

  var SCREEN_BLOOD_POPS = [
    { x: '9%', y: '14%', size: 96, rot: '-18deg', delay: '0.22s', dripH: '74px' },
    { x: '89%', y: '16%', size: 88, rot: '26deg', delay: '0.26s', dripH: '62px' },
    { x: '12%', y: '82%', size: 102, rot: '14deg', delay: '0.32s', dripH: '0px' },
    { x: '88%', y: '80%', size: 94, rot: '-24deg', delay: '0.35s', dripH: '0px' },
    { x: '24%', y: '10%', size: 62, rot: '42deg', delay: '0.28s', dripH: '58px' },
    { x: '76%', y: '11%', size: 68, rot: '-35deg', delay: '0.34s', dripH: '66px' },
    { x: '6%', y: '48%', size: 78, rot: '19deg', delay: '0.31s', dripH: '82px' },
    { x: '94%', y: '46%', size: 82, rot: '-14deg', delay: '0.37s', dripH: '76px' },
    { x: '20%', y: '62%', size: 54, rot: '-42deg', delay: '0.36s', dripH: '0px' },
    { x: '81%', y: '64%', size: 58, rot: '33deg', delay: '0.39s', dripH: '0px' },
  ];

  var SCREEN_LP_DROPS = [
    { x: '5%', label: '-28 LP', delay: '0.06s', dur: '1.18s', rot: '-16deg', size: '1.25rem', fall: '118vh' },
    { x: '12%', label: '-31 LP', delay: '0.18s', dur: '1.12s', rot: '12deg', size: '1.05rem', fall: '122vh' },
    { x: '19%', label: '-100 LP', delay: '0.10s', dur: '1.30s', rot: '-22deg', size: '1.55rem', fall: '115vh' },
    { x: '26%', label: '-19 LP', delay: '0.32s', dur: '1.08s', rot: '18deg', size: '0.96rem', fall: '120vh' },
    { x: '34%', label: '-34 LP', delay: '0.02s', dur: '1.24s', rot: '-9deg', size: '1.3rem', fall: '118vh' },
    { x: '42%', label: '0 LP', delay: '0.24s', dur: '1.28s', rot: '24deg', size: '1.18rem', fall: '116vh' },
    { x: '49%', label: '-25 LP', delay: '0.14s', dur: '1.16s', rot: '-14deg', size: '1.08rem', fall: '120vh' },
    { x: '56%', label: 'IRON IV', delay: '0.28s', dur: '1.32s', rot: '15deg', size: '1.12rem', fall: '116vh' },
    { x: '63%', label: '-38 LP', delay: '0.08s', dur: '1.14s', rot: '-20deg', size: '1.42rem', fall: '122vh' },
    { x: '70%', label: '-22 LP', delay: '0.22s', dur: '1.20s', rot: '11deg', size: '1.02rem', fall: '118vh' },
    { x: '77%', label: '-45 LP', delay: '0.12s', dur: '1.26s', rot: '-18deg', size: '1.38rem', fall: '116vh' },
    { x: '84%', label: '-29 LP', delay: '0.30s', dur: '1.10s', rot: '22deg', size: '1.14rem', fall: '120vh' },
    { x: '91%', label: '-1000 LP', delay: '0.04s', dur: '1.34s', rot: '-12deg', size: '1.62rem', fall: '114vh' },
    { x: '15%', label: '-27 LP', delay: '0.42s', dur: '1.06s', rot: '16deg', size: '0.98rem', fall: '120vh' },
    { x: '60%', label: '-33 LP', delay: '0.38s', dur: '1.12s', rot: '-15deg', size: '1.18rem', fall: '118vh' },
    { x: '87%', label: '-24 LP', delay: '0.44s', dur: '1.04s', rot: '14deg', size: '1.0rem', fall: '122vh' },
  ];

  var SCREEN_MUTE_PINGS = [
    // Top edge
    { x: '12%', y: '10%', delay: '0.02s', size: 42 },
    { x: '28%', y: '8%', delay: '0.08s', size: 48 },
    { x: '50%', y: '7%', delay: '0.14s', size: 44 },
    { x: '72%', y: '8%', delay: '0.06s', size: 46 },
    { x: '88%', y: '10%', delay: '0.18s', size: 40 },
    // Right edge
    { x: '92%', y: '28%', delay: '0.10s', size: 50 },
    { x: '94%', y: '50%', delay: '0.20s', size: 44 },
    { x: '91%', y: '72%', delay: '0.26s', size: 48 },
    { x: '82%', y: '40%', delay: '0.30s', size: 38 },
    // Bottom edge
    { x: '88%', y: '89%', delay: '0.12s', size: 44 },
    { x: '70%', y: '92%', delay: '0.22s', size: 46 },
    { x: '50%', y: '93%', delay: '0.28s', size: 42 },
    { x: '30%', y: '92%', delay: '0.16s', size: 48 },
    { x: '12%', y: '89%', delay: '0.24s', size: 42 },
    // Left edge
    { x: '8%', y: '72%', delay: '0.04s', size: 46 },
    { x: '6%', y: '50%', delay: '0.15s', size: 50 },
    { x: '9%', y: '28%', delay: '0.21s', size: 44 },
    { x: '18%', y: '42%', delay: '0.32s', size: 38 },
  ];

  var CYCLE_ICON_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>';
  var SPEAR_ICON_SVG =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5"/><path d="M13 5h6v6"/><path d="M9 15 5 19"/><path d="M14 10 19 5"/></svg>';

  function pickRandom(list, fallback) {
    return Array.isArray(list) && list.length ? list[Math.floor(Math.random() * list.length)] : fallback;
  }

  function ReapStageController(callbacks) {
    this.overlay = document.getElementById('reap-overlay');
    this.backdrop = document.getElementById('reap-backdrop');
    this.card = document.getElementById('reap-stage-card');
    this.screenFx = document.getElementById('reap-screen-fx');
    this.doubleCrownEl = document.getElementById('viego-double-crown');
    this.skipBtn = document.getElementById('stage-skip-btn');
    this.callbacks = callbacks || {};
    this.isSkipUnlockedFn = typeof this.callbacks.isSkipUnlocked === 'function'
      ? this.callbacks.isSkipUnlocked
      : function () { return true; };

    this.phase = 'idle';
    this._essenceOrbsFiredForReap = false;
    this.skipLocked = false;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.kindredInterrupted = null;
    this.timerId = null;
    this.kalistaTailTimerId = null;
    this.viegoBlastTimerId = null;
    this.countdownId = null;
    this.shareTimers = [];
    this.kindredTimers = [];
    this.sennaTimers = [];
    this.lastFocusedEl = null;
    this.currentReap = null;
    this.currentShield = null;
    this._essenceOrbsFiredForReap = false;

    var self = this;
    if (this.backdrop) {
      this.backdrop.addEventListener('click', function () {
        if (self.isDismissable()) self.close();
      });
    }
    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', function () {
        self.skip();
      });
    }
  }

  ReapStageController.prototype.isOpen = function () { return this.phase !== 'idle'; };
  ReapStageController.prototype.isAnimationPhase = function () {
    return (
      this.phase === 'ritual' ||
      this.phase === 'karthus_requiem' ||
      this.phase === 'viego_domination' ||
      this.phase === 'kalista_save' ||
      this.phase === 'senna_absolution' ||
      this.phase === 'kindred_respite'
    );
  };
  ReapStageController.prototype.canSkipCurrent = function () {
    return Boolean(this.isAnimationPhase() && !this.skipLocked && this.isSkipUnlockedFn());
  };
  ReapStageController.prototype.syncSkipButton = function () {
    if (!this.skipBtn || !this.skipBtn.classList) return;
    this.skipBtn.classList.toggle('hidden', !this.canSkipCurrent());
  };
  ReapStageController.prototype.stripApparitionClasses = function () {
    if (!this.overlay || !this.overlay.classList) return;
    this.overlay.classList.remove(
      'kalista-apparition-active',
      'karthus-apparition-active',
      'viego-apparition-active',
      'senna-apparition-active',
      'senna-pose-aim',
      'senna-blast-active',
      'senna-card-impact',
      'kindred-apparition-active',
      'kindred-pose-draw',
      'kindred-shot-active',
      'kindred-victim-struck',
      'kindred-from-left',
      'kindred-from-right',
      'kindred-target-card'
    );
  };
  ReapStageController.prototype.getActiveSkipChampion = function () {
    if (this.isKindredHijackActive || this.phase === 'kindred_respite') return 'kindred';
    if (this.phase === 'karthus_requiem') return 'karthus';
    if (this.phase === 'kalista_save') return 'kalista';
    if (this.phase === 'senna_absolution') return 'senna';
    if (this.phase === 'viego_domination') return 'viego';
    if (this.phase === 'ritual' && this.currentReap && this.currentReap.ritual && this.currentReap.ritual.id === 'realm_of_death') {
      return 'mordekaiser';
    }
    return null;
  };
  ReapStageController.prototype.clearScreenFx = function () {
    if (this.screenFx) this.screenFx.innerHTML = '';
  };
  ReapStageController.prototype.skip = function () {
    if (!this.canSkipCurrent()) return false;
    var skipChampion = this.getActiveSkipChampion();
    var kindredInterrupted = this.kindredInterrupted || null;
    var skippedRitualId = this.currentReap && this.currentReap.ritual ? this.currentReap.ritual.id : null;
    var commit = this.pendingSkipCommit;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.skipLocked = false;
    this.clearAllTimers();
    this.clearScreenFx();
    this.stripApparitionClasses();
    if (typeof commit === 'function') commit();
    if (ns.audio) {
      if (skipChampion && typeof ns.audio.playChampionSkipSting === 'function') {
        ns.audio.playChampionSkipSting(skipChampion, { interrupted: kindredInterrupted });
      } else if (typeof ns.audio.playStandardSkipAudio === 'function') {
        ns.audio.playStandardSkipAudio(skippedRitualId);
      } else {
        if (typeof ns.audio.stopAllSequenceAudio === 'function') ns.audio.stopAllSequenceAudio();
        if (typeof ns.audio.playCalmExhale === 'function') ns.audio.playCalmExhale();
      }
    }
    this.syncSkipButton();
    return true;
  };
  ReapStageController.prototype.isDismissable = function () {
    return this.phase === 'calm' || this.phase === 'shielded' || this.phase === 'self_reap' || this.phase === 'kindred_denied';
  };

  ReapStageController.prototype.syncBodyStageClasses = function () {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    var open = this.isOpen();
    var calm = this.isDismissable();
    document.body.classList.toggle('reap-stage-open', open);
    document.body.classList.toggle('reap-calm-open', calm);
    if (!calm && typeof ns.onOverlayStateChange === 'function') {
      ns.onOverlayStateChange();
    }
  };

  ReapStageController.prototype.captureFocusIfOpening = function () {
    if (!this.isOpen() && document.activeElement && typeof document.activeElement.focus === 'function') {
      this.lastFocusedEl = document.activeElement;
    }
  };

  ReapStageController.prototype.syncDoubleCrown = function (show) {
    if (!this.doubleCrownEl) return;
    if (show) {
      this.doubleCrownEl.classList.remove('hidden');
      ns.utils.restartCssAnimation(this.doubleCrownEl, 'crown-placed', 0);
    } else {
      this.doubleCrownEl.classList.remove('crown-placed');
      this.doubleCrownEl.classList.add('hidden');
    }
  };

  ReapStageController.prototype.clearShareTimers = function () {
    for (var i = 0; i < this.shareTimers.length; i++) clearTimeout(this.shareTimers[i]);
    this.shareTimers = [];
  };

  ReapStageController.prototype.clearKindredTimers = function () {
    for (var i = 0; i < this.kindredTimers.length; i++) clearTimeout(this.kindredTimers[i]);
    this.kindredTimers = [];
  };

  ReapStageController.prototype.clearSennaTimers = function () {
    for (var i = 0; i < this.sennaTimers.length; i++) clearTimeout(this.sennaTimers[i]);
    this.sennaTimers = [];
  };

  ReapStageController.prototype.clearAllTimers = function (opts) {
    var keepKalistaTail = Boolean(opts && opts.keepKalistaTail);
    if (this.timerId) { clearTimeout(this.timerId); this.timerId = null; }
    if (this.countdownId) { clearInterval(this.countdownId); this.countdownId = null; }
    if (this.viegoBlastTimerId) { clearTimeout(this.viegoBlastTimerId); this.viegoBlastTimerId = null; }
    this.clearShareTimers();
    this.clearKindredTimers();
    this.clearSennaTimers();
    if (!keepKalistaTail) {
      if (this.kalistaTailTimerId) { clearTimeout(this.kalistaTailTimerId); this.kalistaTailTimerId = null; }
      if (document.body) {
        document.body.classList.remove('kalista-intervening', 'karthus-intervening', 'viego-intervening', 'senna-intervening', 'kindred-intervening');
      }
    }
  };

  ReapStageController.prototype.maybeFireEssenceOrbs = function (amount) {
    var val = Math.max(0, Math.floor(Number(amount) || 0));
    if (val <= 0 || this._essenceOrbsFiredForReap) return;
    if (!ns.shop || typeof ns.shop.spawnEssenceOrbs !== 'function') return;
    this._essenceOrbsFiredForReap = true;
    var self = this;
    setTimeout(function () {
      if (!ns.shop || typeof ns.shop.spawnEssenceOrbs !== 'function') return;
      var badgeEl = self.card && typeof self.card.querySelector === 'function'
        ? self.card.querySelector('.reap-essence-badge')
        : null;
      ns.shop.spawnEssenceOrbs(val, badgeEl);
    }, 120);
  };

  ReapStageController.prototype.close = function () {
    this.clearAllTimers();
    this.clearScreenFx();
    this.phase = 'idle';
    this._essenceOrbsFiredForReap = false;
    this.skipLocked = false;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.kindredInterrupted = null;
    this.currentReap = null;
    this.currentShield = null;
    this.syncDoubleCrown(false);
    this.stripApparitionClasses();
    this.syncSkipButton();
    if (this.overlay) {
      this.overlay.classList.add('hidden');
    }
    if (this.card) this.card.innerHTML = '';
    if (this.lastFocusedEl && typeof this.lastFocusedEl.focus === 'function' && document.contains(this.lastFocusedEl)) {
      try { this.lastFocusedEl.focus(); } catch (_err) {}
    }
    this.lastFocusedEl = null;
    this.syncBodyStageClasses();
    if (this.callbacks.onClose) this.callbacks.onClose();
  };

  /* ---- Self-Reap Mirror Ward Popup ---- */

  ReapStageController.prototype.showSelfReap = function (data) {
    if (!this.overlay || !this.card) return;
    this.captureFocusIfOpening();
    this.clearAllTimers();
    this.currentReap = null;
    this.currentShield = null;
    this._essenceOrbsFiredForReap = false;
    this.phase = 'self_reap';
    this.skipLocked = false;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.clearScreenFx();
    this.syncDoubleCrown(false);
    this.syncSkipButton();

    var self = this;
    this.overlay.className = 'reap-overlay phase-self_reap';
    this.overlay.style.setProperty('--ritual-accent', '#f8fafc');
    this.overlay.setAttribute('aria-label', 'You cannot reap yourself');
    this.card.className = 'reap-stage-card self-reap-card';

    this.card.innerHTML =
      '<div class="self-reap-emblem" aria-hidden="true">' +
      '  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/></svg>' +
      '</div>' +
      '<div class="self-reap-badge">MIRROR WARD &middot; SELF-HARVEST DENIED</div>' +
      '<h2 class="self-reap-title">You Cannot Reap Yourself</h2>' +
      '<div class="self-reap-id">' + ns.escapeHtml((data && data.riotId) || 'Your Own Soul') + '</div>' +
      '<p class="self-reap-quip">&ldquo;' + ns.escapeHtml((data && data.quip) || 'The Black Mist stares back. You cannot seal your own soul.') + '&rdquo;</p>' +
      '<p class="self-reap-sub">Your hourly harvest quota was <strong>not</strong> spent.</p>' +
      '<div class="self-reap-actions">' +
      '  <button type="button" id="self-reap-pick-other" class="self-reap-btn-primary">Fair Enough</button>' +
      '  <button type="button" id="self-reap-close-btn" class="self-reap-btn-ghost">Return to Sanctum</button>' +
      '</div>';

    this.overlay.classList.remove('hidden');
    this.syncBodyStageClasses();
    var fairBtn = document.getElementById('self-reap-pick-other');
    var closeBtn = document.getElementById('self-reap-close-btn');
    if (fairBtn) {
      fairBtn.focus();
      fairBtn.addEventListener('click', function () {
        self.close();
        if (self.callbacks.onReapAnother) self.callbacks.onReapAnother();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', function () { self.close(); });
  };

  /* ---- Unified Rare Boss Encounter Runner (Karthus, Viego, Kalista) ---- */

  ReapStageController.prototype.startBossEncounter = function (opts) {
    if (!this.overlay || !this.card) return;
    var self = this;
    this.captureFocusIfOpening();
    this.clearAllTimers();
    this._essenceOrbsFiredForReap = false;
    this.phase = opts.phase;
    this.skipLocked = Boolean(opts.skipLocked);
    this.clearScreenFx();
    this.pendingSkipCommit = typeof opts.onSkip === 'function'
      ? opts.onSkip
      : typeof opts.onComplete === 'function'
        ? opts.onComplete
        : null;
    this.syncDoubleCrown(false);
    this.syncSkipButton();

    var safeName = ns.escapeHtml(opts.targetName);
    var crimeHtml = opts.offense
      ? '<div class="plate-offense">' + ns.escapeHtml(opts.offenseLabel || 'Crime') + ': ' + ns.escapeHtml(opts.offense) + '</div>'
      : '';

    this.overlay.className = 'reap-overlay ritual-' + opts.ritualId + ' phase-ritual';
    this.overlay.style.setProperty('--ritual-accent', opts.accent);
    this.overlay.setAttribute('aria-label', opts.ariaLabel);
    this.card.className = 'reap-stage-card ' + opts.impactClass;

    this.card.innerHTML =
      opts.fxHtml +
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + opts.eyebrowIcon + '<span>' + opts.eyebrowText + '</span></div>' +
      '  <div class="plate-name-wrap ' + (opts.nameAnimClass || '') + '">' +
      '    <h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml +
      '  </div>' +
      '</div>' +
      '<div class="ritual-progress">' +
      '  <span class="progress-label">' + ns.escapeHtml(opts.progressNote) + '</span>' +
      '  <div class="progress-track"><span class="progress-fill" style="animation-duration:' + opts.durationMs + 'ms"></span></div>' +
      '</div>';

    this.overlay.classList.remove('hidden');
    this.syncBodyStageClasses();
    void this.overlay.offsetWidth;
    if (document.body) document.body.classList.add(opts.bodyClass);

    requestAnimationFrame(function () {
      if (self.phase === opts.phase) self.overlay.classList.add(opts.apparitionClass);
    });

    if (opts.onScheduled) opts.onScheduled();

    this.timerId = setTimeout(function () {
      self.timerId = null;
      if (self.phase === opts.phase && opts.onComplete) {
        self.pendingSkipCommit = null;
        self.skipLocked = false;
        opts.onComplete();
        self.syncSkipButton();
      }
    }, opts.durationMs);

    if (opts.autoSkip && !this.skipLocked && this.isSkipUnlockedFn()) {
      this.skip();
    }
  };

  ReapStageController.prototype.startSennaAbsolution = function (reapData) {
    var self = this;
    var cfg = ns.SENNA_EVENT || {};
    var durationMs = cfg.durationMs || 3900;
    var pickedNote = pickRandom(cfg.ritualNotes, 'A beam of white-gold relic light parts the Black Mist...');
    var pickedCalm = pickRandom(cfg.calmQuotes, 'The mist doesn\u2019t own you anymore. Senna granted Absolution (+1 Bonus Soul).');
    var ritual = Object.assign({}, ns.getRitualMeta('senna_absolution'), { calmQuote: pickedCalm, durationMs: durationMs });

    this.currentShield = null;
    this.currentReap = Object.assign({}, reapData, {
      ritual: ritual,
      ritualNote: pickedNote,
      verdict: ritual.verdict,
      calmQuote: pickedCalm,
      sennaAbsolution: true,
      sennaBonusSouls: cfg.bonusSouls || 1,
    });

    var sennaBlastFired = false;
    function fireSennaBlastOnce() {
      if (sennaBlastFired) return;
      sennaBlastFired = true;
      if (typeof reapData.onSennaBlast === 'function') reapData.onSennaBlast();
    }

    this.startBossEncounter({
      phase: 'senna_absolution',
      ritualId: 'senna_absolution',
      accent: ritual.accent,
      ariaLabel: "Senna's Absolution awards +1 Bonus Soul",
      impactClass: 'stage-impact-senna',
      bodyClass: 'senna-intervening',
      apparitionClass: 'senna-apparition-active',
      targetName: reapData.targetName,
      offense: reapData.offense,
      eyebrowIcon: ns.getRitualIconSvg ? ns.getRitualIconSvg('senna_absolution', 20) : '',
      eyebrowText: 'SECRET SENTINEL \u2014 SENNA',
      progressNote: pickedNote,
      durationMs: durationMs,
      skipLocked: Boolean(reapData.skipLocked || reapData.isFirstHarvest),
      autoSkip: Boolean(reapData.autoSkip),
      fxHtml:
        '<div class="fx-layer fx-senna-stage" aria-hidden="true">' +
        '  <div class="senna-card-blast-wipe"></div>' +
        '  <div class="senna-relic-beam"></div>' +
        '  <div class="senna-gold-ring"></div>' +
        '  <div class="senna-absolution-banner">ABSOLUTION \u2014 +1 BONUS SOUL</div>' +
        '</div>',
      onScheduled: function () {
        var tAim = setTimeout(function () {
          if (self.phase !== 'senna_absolution' || !self.overlay) return;
          self.overlay.classList.add('senna-pose-aim');
          if (ns.audio && typeof ns.audio.playSennaCharge === 'function') ns.audio.playSennaCharge();
          var lbl = self.card && self.card.querySelector('.progress-label');
          if (lbl) lbl.textContent = 'Senna charges Absolution...';
        }, 80);

        var tBlast = setTimeout(function () {
          if (self.phase !== 'senna_absolution' || !self.overlay) return;
          self.overlay.classList.add('senna-blast-active');
          if (ns.audio && typeof ns.audio.playSennaAbsolution === 'function') ns.audio.playSennaAbsolution();
          var lbl = self.card && self.card.querySelector('.progress-label');
          if (lbl) lbl.textContent = 'ABSOLUTION FIRED \u2014 +1 Bonus Soul claimed!';
        }, 860);

        var tImpact = setTimeout(function () {
          if (self.phase !== 'senna_absolution' || !self.overlay) return;
          self.overlay.classList.add('senna-card-impact');
          if (self.card) self.card.classList.add('stage-impact-senna-hit');
          fireSennaBlastOnce();
        }, 960);

        self.sennaTimers.push(tAim, tBlast, tImpact);
      },
      onComplete: function () {
        if (document.body) document.body.classList.remove('senna-intervening');
        fireSennaBlastOnce();
        self.clearSennaTimers();
        self.stripApparitionClasses();
        self.phase = 'calm';
        if (ns.audio && typeof ns.audio.playCalmExhale === 'function') ns.audio.playCalmExhale();
        self.render();
      },
      onSkip: function () {
        if (document.body) document.body.classList.remove('senna-intervening');
        fireSennaBlastOnce();
        self.phase = 'calm';
        self.render();
      },
    });
  };

  ReapStageController.prototype.startKarthusRequiem = function (reapData) {
    var self = this;
    var cfg = ns.KARTHUS_EVENT || {};
    var durationMs = cfg.durationMs || 5200;
    var pickedNote = pickRandom(cfg.ritualNotes, 'The Deathsinger channels Requiem across the Shadow Isles...');
    var pickedCalm = pickRandom(cfg.calmQuotes, 'The Deathsinger answered your tilt with a triple harvest (+3 Souls).');
    var ritual = Object.assign({}, ns.getRitualMeta('karthus_requiem'), { calmQuote: pickedCalm, durationMs: durationMs });

    this.currentShield = null;
    this.currentReap = Object.assign({}, reapData, {
      ritual: ritual,
      ritualNote: pickedNote,
      verdict: ritual.verdict,
      calmQuote: pickedCalm,
      karthusBonusSouls: reapData.bonusSouls || cfg.bonusSouls || 3,
    });

    this.startBossEncounter({
      phase: 'karthus_requiem',
      ritualId: 'karthus_requiem',
      accent: ritual.accent,
      ariaLabel: "Karthus's Requiem detonates for +3 Souls",
      impactClass: 'stage-impact-karthus',
      bodyClass: 'karthus-intervening',
      apparitionClass: 'karthus-apparition-active',
      targetName: reapData.targetName,
      offense: reapData.offense,
      eyebrowIcon: ns.getRitualIconSvg ? ns.getRitualIconSvg('karthus_requiem', 20) : '',
      eyebrowText: 'RARE ENCOUNTER \u2014 KARTHUS',
      progressNote: pickedNote,
      durationMs: durationMs,
      skipLocked: Boolean(reapData.skipLocked || reapData.isFirstHarvest),
      autoSkip: Boolean(reapData.autoSkip),
      fxHtml:
        '<div class="fx-layer fx-karthus-stage" aria-hidden="true">' +
        '  <div class="karthus-beam-core"></div>' +
        '  <div class="karthus-detonation-ring"></div>' +
        '  <div class="karthus-requiem-banner">MARKED BY REQUIEM +3 SOULS</div>' +
        '</div>',
      onComplete: function () {
        if (document.body) document.body.classList.remove('karthus-intervening');
        self.phase = 'calm';
        if (ns.audio && typeof ns.audio.playCalmExhale === 'function') ns.audio.playCalmExhale();
        self.render();
      },
      onSkip: function () {
        if (document.body) document.body.classList.remove('karthus-intervening');
        self.phase = 'calm';
        self.render();
      },
    });
  };

  ReapStageController.prototype.startViegoDomination = function (reapData) {
    var self = this;
    var cfg = ns.VIEGO_EVENT || {};
    var durationMs = cfg.durationMs || 6350;
    var pickedNote = pickRandom(cfg.ritualNotes, 'Waves of Black Mist surge inward from every edge of the Sanctum...');
    var pickedCalm = pickRandom(cfg.calmQuotes, 'The Ruined King now rules your Sanctum until 14/14 or the hour resets.');
    var ritual = Object.assign({}, ns.getRitualMeta('viego_domination'), { calmQuote: pickedCalm, durationMs: durationMs });

    this.currentShield = null;
    this.currentReap = Object.assign({}, reapData, {
      ritual: ritual,
      ritualNote: pickedNote,
      verdict: ritual.verdict,
      calmQuote: pickedCalm,
      viegoTriggered: true,
    });

    var viegoExplosionFired = false;
    this.startBossEncounter({
      phase: 'viego_domination',
      ritualId: 'viego_domination',
      accent: ritual.accent,
      ariaLabel: "Viego's Sovereign's Domination claims the Sanctum",
      impactClass: 'stage-impact-viego',
      bodyClass: 'viego-intervening',
      apparitionClass: 'viego-apparition-active',
      nameAnimClass: 'viego-possess-name',
      targetName: reapData.targetName,
      offense: reapData.offense,
      eyebrowIcon: ns.getRitualIconSvg ? ns.getRitualIconSvg('viego_domination', 20) : '',
      eyebrowText: 'RARE ENCOUNTER &mdash; VIEGO',
      progressNote: pickedNote,
      durationMs: durationMs,
      skipLocked: Boolean(reapData.skipLocked || reapData.isFirstHarvest),
      autoSkip: Boolean(reapData.autoSkip),
      fxHtml:
        '<div class="fx-layer fx-viego-stage" aria-hidden="true">' +
        '  <div class="viego-card-blast-flash"></div>' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <linearGradient id="viegoCrownGrad" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#9be8d2"/><stop offset="48%" stop-color="#117a60"/><stop offset="100%" stop-color="#041918"/></linearGradient>' +
        '      <radialGradient id="viegoPossessGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#72d9bc" stop-opacity="0.72"/><stop offset="40%" stop-color="#0d6b54" stop-opacity="0.38"/><stop offset="76%" stop-color="#041819" stop-opacity="0.22"/><stop offset="100%" stop-color="#010406" stop-opacity="0"/></radialGradient>' +
        '      <linearGradient id="viegoCardThreadL" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#062822" stop-opacity="0"/><stop offset="55%" stop-color="#117a60" stop-opacity="0.88"/><stop offset="100%" stop-color="#6be8c4" stop-opacity="0.95"/></linearGradient>' +
        '      <linearGradient id="viegoCardThreadR" x1="100%" y1="50%" x2="0%" y2="50%"><stop offset="0%" stop-color="#062822" stop-opacity="0"/><stop offset="55%" stop-color="#117a60" stop-opacity="0.88"/><stop offset="100%" stop-color="#6be8c4" stop-opacity="0.95"/></linearGradient>' +
        '    </defs>' +
        '    <path d="M-20 85 Q135 120 300 180" class="viego-card-thread from-left t1"/>' +
        '    <path d="M-20 180 Q145 162 300 180" class="viego-card-thread from-left t2"/>' +
        '    <path d="M-20 275 Q135 240 300 180" class="viego-card-thread from-left t3"/>' +
        '    <path d="M620 85 Q465 120 300 180" class="viego-card-thread from-right t1"/>' +
        '    <path d="M620 180 Q455 198 300 180" class="viego-card-thread from-right t2"/>' +
        '    <path d="M620 275 Q465 240 300 180" class="viego-card-thread from-right t3"/>' +
        '    <polygon points="300,32 324,132 414,68 352,158 470,174 358,204 432,296 322,232 308,334 282,234 180,302 246,208 130,178 248,154 192,70 278,130" fill="url(#viegoPossessGlow)" class="viego-card-burst"/>' +
        '    <polygon points="300,30 326,116 398,72 358,154 242,154 202,72 274,116" fill="none" stroke="url(#viegoCrownGrad)" stroke-width="5" stroke-linejoin="miter" class="viego-stage-crown"/>' +
        '    <line x1="248" y1="170" x2="352" y2="170" stroke="#42cfa8" stroke-width="3.2" stroke-linecap="round" class="viego-stage-crown-bar"/>' +
        '  </svg>' +
        '  <div class="viego-domination-banner">SOVEREIGN\u2019S DOMINATION &mdash; RUINED KING MODE</div>' +
        '</div>',
      onScheduled: function () {
        self.viegoBlastTimerId = setTimeout(function () {
          self.viegoBlastTimerId = null;
          if (self.phase === 'viego_domination') {
            viegoExplosionFired = true;
            if (self.callbacks.onViegoExplosion) self.callbacks.onViegoExplosion();
          }
        }, cfg.explosionDelayMs || 1850);
      },
      onComplete: function () {
        if (document.body) document.body.classList.remove('viego-intervening');
        if (!viegoExplosionFired && self.callbacks.onViegoExplosion) {
          viegoExplosionFired = true;
          self.callbacks.onViegoExplosion();
        }
        self.phase = 'calm';
        if (ns.audio && typeof ns.audio.playCalmExhale === 'function') ns.audio.playCalmExhale();
        self.render();
      },
      onSkip: function () {
        if (document.body) document.body.classList.remove('viego-intervening');
        if (!viegoExplosionFired && self.callbacks.onViegoExplosion) {
          viegoExplosionFired = true;
          self.callbacks.onViegoExplosion();
        }
        self.phase = 'calm';
        self.render();
      },
    });
  };

  ReapStageController.prototype.startKalistaSave = function (saveData) {
    var self = this;
    var cfg = ns.KALISTA_EVENT || {};
    var durationMs = cfg.durationMs || 3900;
    var rec = saveData && saveData.status && saveData.status.record;
    if (!rec) return;

    this.currentReap = null;
    this.currentShield = saveData;

    this.startBossEncounter({
      phase: 'kalista_save',
      ritualId: 'kalista_save',
      accent: cfg.accent || '#17c3d1',
      ariaLabel: "Kalista's Fate's Call prevented this reaping",
      impactClass: 'stage-impact-kalista',
      bodyClass: 'kalista-intervening',
      apparitionClass: 'kalista-apparition-active',
      nameAnimClass: 'kalista-yank',
      targetName: rec.riotId,
      offense: saveData.offense,
      offenseLabel: 'Attempted Crime',
      eyebrowIcon: SPEAR_ICON_SVG,
      eyebrowText: 'RARE INTERVENTION \u2014 KALISTA',
      progressNote: 'Kalista\u2019s Fate\u2019s Call yanks their soul into spectral safety...',
      durationMs: durationMs,
      skipLocked: Boolean(saveData.skipLocked || saveData.isFirstHarvest),
      autoSkip: Boolean(saveData.autoSkip),
      fxHtml:
        '<div class="fx-layer fx-kalista-stage" aria-hidden="true">' +
        '  <div class="kalista-side-mist left"></div><div class="kalista-side-mist right"></div>' +
        '  <div class="kalista-side-mist left secondary"></div><div class="kalista-side-mist right secondary"></div>' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <radialGradient id="kalistaImpactGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ecfeff" stop-opacity="0.95"/><stop offset="32%" stop-color="#17c3d1" stop-opacity="0.65"/><stop offset="72%" stop-color="#0891b2" stop-opacity="0.22"/><stop offset="100%" stop-color="#042630" stop-opacity="0"/></radialGradient>' +
        '      <linearGradient id="kalistaSpearGrad" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#0891b2"/><stop offset="55%" stop-color="#17c3d1"/><stop offset="100%" stop-color="#ecfeff"/></linearGradient>' +
        '      <linearGradient id="kalistaChannelLeft" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#17c3d1" stop-opacity="0"/><stop offset="55%" stop-color="#17c3d1" stop-opacity="0.85"/><stop offset="100%" stop-color="#ecfeff" stop-opacity="1"/></linearGradient>' +
        '      <linearGradient id="kalistaChannelRight" x1="100%" y1="50%" x2="0%" y2="50%"><stop offset="0%" stop-color="#17c3d1" stop-opacity="0"/><stop offset="55%" stop-color="#17c3d1" stop-opacity="0.85"/><stop offset="100%" stop-color="#ecfeff" stop-opacity="1"/></linearGradient>' +
        '    </defs>' +
        '    <path d="M-20 115 Q120 140 300 180" class="kalista-channel-tendril from-left t1"/>' +
        '    <path d="M-20 180 Q140 165 300 180" class="kalista-channel-tendril from-left t2"/>' +
        '    <path d="M-20 250 Q125 220 300 180" class="kalista-channel-tendril from-left t3"/>' +
        '    <path d="M620 115 Q480 140 300 180" class="kalista-channel-tendril from-right t1"/>' +
        '    <path d="M620 180 Q460 195 300 180" class="kalista-channel-tendril from-right t2"/>' +
        '    <path d="M620 250 Q475 220 300 180" class="kalista-channel-tendril from-right t3"/>' +
        '    <circle cx="300" cy="180" r="145" fill="url(#kalistaImpactGrad)" class="kalista-impact-glow"/>' +
        '    <circle cx="300" cy="180" r="96" class="kalista-protection-dome"/>' +
        '    <g class="kalista-black-spear"><line x1="70" y1="310" x2="515" y2="55" stroke="url(#kalistaSpearGrad)" stroke-width="6" stroke-linecap="round"/><polygon points="535,44 486,52 507,84" fill="#ccfbf1"/></g>' +
        '  </svg>' +
        '  <div class="kalista-shockwave"></div>' +
        '  <div class="kalista-fate-banner">FATE&rsquo;S CALL \u2014 OATHSWORN SAVED</div>' +
        '</div>',
      onComplete: function () {
        self.showShielded(saveData, { keepKalistaTail: true });
        self.kalistaTailTimerId = setTimeout(function () {
          self.kalistaTailTimerId = null;
          if (document.body) document.body.classList.remove('kalista-intervening');
        }, 1200);
      },
      onSkip: function () {
        if (document.body) document.body.classList.remove('kalista-intervening');
        self.showShielded(saveData);
      },
    });
  };

  /* ---- Kindred — Lamb's Respite (Fake-Out Interruption, Shot & Card Assimilation) ---- */

  ReapStageController.prototype.startKindredRespite = function (data) {
    if (!this.overlay || !this.card) return;
    var self = this;
    var cfg = ns.KINDRED_EVENT || {};
    var interrupted = (data && data.interrupted) || 'normal';
    var delays = cfg.interruptDelayMs || {};
    var interruptDelay = typeof delays[interrupted] === 'number' ? delays[interrupted] : 1350;
    var durationMs = cfg.durationMs || 4200;
    var mordeActive = Boolean(document.body && document.body.classList.contains('morde-event-active'));

    // Kindred always enters from the OPPOSITE side of the interrupted champion:
    // Karthus (left) -> Kindred right; Kalista (right) -> Kindred left;
    // Viego (left, or right during Morde Surge) -> Kindred opposite; normal -> right.
    var kindredFromLeft = interrupted === 'kalista' || (interrupted === 'viego' && mordeActive);

    // 1) Launch the fake-out encounter first so the rival champion appears normally
    var fakeOutData = Object.assign({}, data, { skipLocked: true, autoSkip: false });
    if (interrupted === 'karthus') {
      this.startKarthusRequiem(fakeOutData);
    } else if (interrupted === 'viego') {
      this.startViegoDomination(fakeOutData);
    } else if (interrupted === 'kalista') {
      var now = Date.now();
      this.startKalistaSave({
        status: data.status || {
          id: data.id || { key: String(data.targetName || 'target').toLowerCase(), display: data.targetName || 'Target' },
          status: 'shielded',
          record: {
            key: (data.id && data.id.key) || 'target',
            riotId: data.targetName || 'Target',
            region: data.region || 'euw',
            reapedAt: now,
            protectedAt: now,
            shieldUntil: now + 12 * 3600000,
            shieldType: 'kalista',
            protectedBy: 'kalista',
            reapCount: 0,
            lastCrime: data.offense || '',
            lastRitual: (data.ritual && data.ritual.id) || 'lantern',
          },
          remainingMs: 12 * 3600000,
        },
        ritual: data.ritual || ns.getRitualMeta('lantern'),
        offense: data.offense || '',
        tilt: data.tilt,
        quip: '',
        viewerKey: null,
        skipLocked: true,
        autoSkip: false,
      });
    } else {
      this.start(fakeOutData);
    }

    // Cancel the fake-out's completion & Viego's explosion so Kindred hijacks mid-ritual
    if (this.timerId) { clearTimeout(this.timerId); this.timerId = null; }
    if (this.viegoBlastTimerId) { clearTimeout(this.viegoBlastTimerId); this.viegoBlastTimerId = null; }

    var pickedNote = pickRandom(cfg.ritualNotes, 'A pale arrow pierces the Black Mist \u2014 Lamb\u2019s Respite overrides the harvest...');
    var deniedLabels = cfg.deniedLabels || {};
    var bannerText = deniedLabels[interrupted] || 'LAMB\u2019S RESPITE \u2014 HARVEST DENIED (+0 SOULS)';
    var kindredIcon = ns.getRitualIconSvg ? ns.getRitualIconSvg('kindred_respite', 20) : '';

    // Preserve fake-out phase so its requestAnimationFrame apparition still triggers before Kindred arrives
    this.isKindredHijackActive = true;
    this.kindredInterrupted = interrupted;
    this.skipLocked = Boolean(data && (data.skipLocked || data.isFirstHarvest));
    this.pendingSkipCommit = function () {
      self.showKindredDenied(data, interrupted, bannerText);
    };
    this.syncSkipButton();

    if (!this.skipLocked && this.isSkipUnlockedFn() && data && data.autoSkip) {
      this.skip();
      return;
    }

    // 2) Kindred enters from the opposite side
    var isNormalTarget = interrupted === 'normal';
    var tArrive = setTimeout(function () {
      if (!self.overlay || !self.card) return;
      self.phase = 'kindred_respite';
      if (document.body) {
        document.body.classList.remove('karthus-intervening', 'kalista-intervening', 'viego-intervening');
        document.body.classList.add('kindred-intervening');
      }
      self.overlay.classList.remove(
        'kindred-from-left',
        'kindred-from-right',
        'kindred-pose-draw',
        'kindred-shot-active',
        'kindred-victim-struck',
        'kindred-target-card'
      );
      self.overlay.classList.add(kindredFromLeft ? 'kindred-from-left' : 'kindred-from-right');
      if (isNormalTarget) self.overlay.classList.add('kindred-target-card');
      self.overlay.classList.add('kindred-apparition-active');
      self.overlay.setAttribute('aria-label', "Kindred's Lamb's Respite interrupts the harvest");
    }, interruptDelay);

    // 2b) Lamb pulls the bowstring back with her hand (rival champion still finishes speaking their partial line)
    var tDraw = setTimeout(function () {
      if (self.phase !== 'kindred_respite' || !self.overlay) return;
      self.overlay.classList.add('kindred-pose-draw');
      if (ns.audio && typeof ns.audio.playKindredDraw === 'function') ns.audio.playKindredDraw();
    }, interruptDelay + 420);

    // 3) Lamb releases the string (cuts off rival voice mid-sentence, fires arrow & Kindred speaks!)
    var tShot = setTimeout(function () {
      if (self.phase !== 'kindred_respite' || !self.overlay) return;
      self.overlay.classList.add('kindred-shot-active');
      if (ns.audio && typeof ns.audio.playKindredRespite === 'function') ns.audio.playKindredRespite(interrupted);
      if (typeof data.onKindredShot === 'function') data.onKindredShot();
      else if (self.callbacks.onKindredShot) self.callbacks.onKindredShot();
    }, interruptDelay + 840);

    // 4) Arrow strikes rival champion in-place (if any) & corrupts/assimilates the card into Kindred's palette
    var tCorrupt = setTimeout(function () {
      if (self.phase !== 'kindred_respite' || !self.overlay || !self.card) return;
      if (!isNormalTarget) self.overlay.classList.add('kindred-victim-struck');
      self.overlay.classList.add('ritual-kindred_respite');
      self.overlay.style.setProperty('--ritual-accent', cfg.accent || '#f8fafc');
      self.card.classList.add('stage-corrupt-kindred');

      var eyebrow = self.card.querySelector('.plate-eyebrow');
      if (eyebrow) eyebrow.innerHTML = kindredIcon + '<span>WILDCARD INTERVENTION \u2014 KINDRED</span>';
      var progressLabel = self.card.querySelector('.progress-label');
      if (progressLabel) progressLabel.textContent = pickedNote;

      var corruptLayer = document.createElement('div');
      corruptLayer.className = 'fx-layer fx-kindred-corrupt';
      corruptLayer.setAttribute('aria-hidden', 'true');
      corruptLayer.innerHTML =
        '<div class="kindred-corrupt-surface"></div>' +
        '<div class="kindred-corrupt-wipe"></div>' +
        '<svg class="fx-svg" viewBox="0 0 600 360">' +
        '  <path d="M610 55 Q460 72 345 24 T-10 42" class="kindred-corrupt-vein"/>' +
        '  <path d="M610 305 Q460 288 345 336 T-10 318" class="kindred-corrupt-vein v2"/>' +
        '  <circle cx="300" cy="180" r="112" class="kindred-respite-ring"/>' +
        '  <circle cx="300" cy="180" r="88" class="kindred-respite-ring inner"/>' +
        '</svg>' +
        '<div class="kindred-corrupt-banner">' + ns.escapeHtml(bannerText) + '</div>';
      self.card.appendChild(corruptLayer);
    }, interruptDelay + 1040);

    // 5) Resolve into Kindred's Lamb's Respite Denied (+0 Souls) screen
    var tResolve = setTimeout(function () {
      if (self.phase !== 'kindred_respite') return;
      self.showKindredDenied(data, interrupted, bannerText);
    }, interruptDelay + durationMs + 150);

    this.kindredTimers.push(tArrive, tDraw, tShot, tCorrupt, tResolve);
  };

  ReapStageController.prototype.showKindredDenied = function (data, interrupted, bannerText) {
    if (!this.overlay || !this.card) return;
    var self = this;
    var cfg = ns.KINDRED_EVENT || {};
    var mode = interrupted === 'karthus' || interrupted === 'kalista' || interrupted === 'viego' ? interrupted : 'normal';
    var quip =
      (data && data.quip) ||
      (ns.pickKindredQuip ? ns.pickKindredQuip(mode) : pickRandom(cfg.quips, 'Lamb\u2019s Respite denied this harvest (+0 Souls).'));
    var targetName = (data && data.targetName) || 'Unknown Soul';
    var offense = (data && data.offense) || '';
    var safeName = ns.escapeHtml(targetName);
    var crimeHtml = offense ? '<div class="plate-offense">Attempted Crime: ' + ns.escapeHtml(offense) + '</div>' : '';
    var kindredIcon = ns.getRitualIconSvg ? ns.getRitualIconSvg('kindred_respite', 20) : '';
    var regionId = (data && data.region) || null;
    var regionMeta = regionId && ns.getRegion ? ns.getRegion(regionId) : null;
    var regionTag = regionMeta ? ' [' + regionMeta.label + ']' : '';
    var verdictText = bannerText || 'HARVEST DENIED BY LAMB\u2019S RESPITE';

    var receiptSuffix =
      mode === 'karthus'
        ? 'sniped Karthus\u2019s Requiem (+3 Souls denied)'
        : mode === 'kalista'
          ? 'shattered Kalista\u2019s 12h Oathsworn Ward'
          : mode === 'viego'
            ? 'ended Viego\u2019s Ruined King Mode'
            : 'spared their soul with Lamb\u2019s Respite';

    this.clearAllTimers();
    this.phase = 'kindred_denied';
    this.skipLocked = false;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.clearScreenFx();
    this.currentShield = null;
    this.syncDoubleCrown(false);
    this.syncSkipButton();
    this.syncBodyStageClasses();

    this.currentReap = {
      targetName: targetName,
      offense: offense || 'Unspoken transgression',
      ritual: Object.assign({}, ns.getRitualMeta('kindred_respite'), {
        accent: '#f8fafc',
        verdict: verdictText,
        calmQuote: quip,
      }),
      verdict: verdictText,
      calmQuote: quip,
      tilt: (data && data.tilt) || (ns.getTiltMeta ? ns.getTiltMeta(5) : { level: 5, label: 'Tilted', tier: 'mid' }),
      region: regionId,
      reaperRiotId: (data && data.reaperRiotId) || null,
      cosmeticBorder: (data && data.cosmeticBorder) || 'none',
      bonusSouls: 0,
      timestamp: (data && data.timestamp) || Date.now(),
      receiptText:
        'Kindred intervened on ' +
        targetName +
        regionTag +
        ' and ' +
        receiptSuffix +
        ' (+0 Souls, hourly quota still spent) \u2014 ' +
        (ns.SITE_URL || 'https://soulharvester.org'),
    };

    var shareHtml = this.buildShareActionsHtml();

    this.overlay.className = 'reap-overlay ritual-kindred_respite phase-calm';
    this.overlay.style.setProperty('--ritual-accent', cfg.accent || '#f8fafc');
    this.overlay.setAttribute('aria-label', "Harvest denied by Kindred's Lamb's Respite");
    this.card.className = 'reap-stage-card kindred-denied-card';

    this.card.innerHTML =
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + kindredIcon + '<span>LAMB\u2019S RESPITE \u2014 KINDRED</span></div>' +
      '  <h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml +
      '</div>' +
      '<div class="kindred-denied-banner">' +
      '  <span class="kindred-denied-badge">WILDCARD INTERVENTION &middot; +0 SOULS</span>' +
      '  <p class="kindred-denied-title">' + ns.escapeHtml(verdictText) + '</p>' +
      '</div>' +
      '<div class="calm-panel">' +
      this.buildEssenceCalloutHtml(data && data.essenceGained, data && data.itemProcs) +
      '  <p class="calm-quote">&ldquo;' + ns.escapeHtml(quip) + '&rdquo;</p>' +
      '  <p class="kindred-quota-note"><strong>+0 Souls</strong> harvested &middot; Your hourly harvest quota was still spent (+1).</p>' +
      '  <div class="calm-actions">' +
      '    <button type="button" id="kindred-reap-another" class="btn-primary">' + CYCLE_ICON_SVG + '<span>Reap Another</span></button>' +
      '  </div>' +
      shareHtml +
      '</div>';

    var anotherBtn = document.getElementById('kindred-reap-another');
    if (anotherBtn) {
      anotherBtn.focus();
      anotherBtn.addEventListener('click', function () {
        self.close();
        if (self.callbacks.onReapAnother) self.callbacks.onReapAnother();
      });
    }
    this.bindShareButtons();
    this.maybeFireEssenceOrbs(data && data.essenceGained);
  };

  /* ---- Soul Shielded Countdown Screen ---- */

  ReapStageController.prototype.showShielded = function (shieldData, opts) {
    if (!this.overlay || !this.card) return;
    this.captureFocusIfOpening();
    this.clearAllTimers(opts);
    this.currentReap = null;
    this.currentShield = shieldData;
    this.phase = 'shielded';
    this.skipLocked = false;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.clearScreenFx();
    this.syncDoubleCrown(false);
    this.syncSkipButton();
    this.renderShielded();
    this.overlay.classList.remove('hidden');
    this.syncBodyStageClasses();

    var self = this;
    this.countdownId = setInterval(function () { self.tickShieldCountdown(); }, 1000);
  };

  ReapStageController.prototype.getShieldRemainingMs = function () {
    var rec = this.currentShield && this.currentShield.status && this.currentShield.status.record;
    return rec ? Math.max(0, rec.shieldUntil - Date.now()) : 0;
  };

  ReapStageController.prototype.getShieldPct = function (remaining) {
    var rec = this.currentShield && this.currentShield.status && this.currentShield.status.record;
    if (!rec) return 0;
    var startTs = rec.shieldType === 'kalista' && typeof rec.protectedAt === 'number' ? rec.protectedAt : rec.reapedAt;
    var windowMs = Math.max(1, rec.shieldUntil - startTs);
    return Math.min(100, Math.max(0, (remaining / windowMs) * 100));
  };

  ReapStageController.prototype.tickShieldCountdown = function () {
    if (this.phase !== 'shielded' || !this.card) return;
    var remaining = this.getShieldRemainingMs();
    var timerEl = this.card.querySelector('[data-shield-countdown]');
    var barEl = this.card.querySelector('[data-shield-bar]');
    if (timerEl && ns.formatCountdown) timerEl.textContent = ns.formatCountdown(remaining);
    if (barEl) barEl.style.width = this.getShieldPct(remaining).toFixed(2) + '%';
    if (remaining <= 0) {
      if (this.countdownId) { clearInterval(this.countdownId); this.countdownId = null; }
      this.renderShielded();
    }
  };

  ReapStageController.prototype.renderShielded = function () {
    var self = this;
    var data = this.currentShield;
    var rec = data && data.status && data.status.record;
    if (!rec) return;

    this.clearShareTimers();
    var remaining = this.getShieldRemainingMs();
    var expired = remaining <= 0;
    var isKalista = Boolean(rec.shieldType === 'kalista' || rec.protectedBy === 'kalista');
    var kalistaCfg = ns.KALISTA_EVENT || { accent: '#17c3d1', protectionHours: 12, headline: 'Reaping prevented by Kalista' };
    var ritual = data.ritual || ns.getRitualMeta('lantern');
    var safeName = ns.escapeHtml(rec.riotId);
    var reapsLabel = rec.reapCount === 0 ? '0 times' : rec.reapCount === 1 ? 'once' : rec.reapCount + ' times';
    var crimeHtml = rec.lastCrime ? '<div class="plate-offense">Transgression: ' + ns.escapeHtml(rec.lastCrime) + '</div>' : '';

    this.overlay.className = 'reap-overlay phase-shielded' + (isKalista && !expired ? ' kalista-shielded' : '') + (expired ? ' shield-broken' : '');
    this.overlay.style.setProperty('--ritual-accent', expired ? ritual.accent : isKalista ? kalistaCfg.accent : '#a78bfa');
    this.overlay.setAttribute('aria-label', expired ? 'Spectral ward shattered' : isKalista ? 'Reaping prevented by Kalista' : 'Soul warded by the mist');
    this.card.className = 'reap-stage-card shield-card' + (isKalista && !expired ? ' kalista-shield-card' : '') + (expired ? '' : ' shield-bounce');

    var shieldIcon = isKalista && !expired
      ? SPEAR_ICON_SVG
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
        (expired ? '<path d="m9 12 2 2 4-4"/>' : '<rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>') + '</svg>';

    var bodyHtml;
    if (expired) {
      bodyHtml =
        '<div class="calm-panel">' +
        '  <p class="calm-quote">The spectral ward crumbles to ash. Their soul is yours for the taking.</p>' +
        '  <p class="calm-sub">Claimed <strong>' + reapsLabel + '</strong> before &middot; <strong>' + ns.escapeHtml(ritual.name) + '</strong> stands ready.</p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="shield-reap-now" class="btn-primary">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg(ritual.id, 16) : '') + '<span>Harvest Now</span></button>' +
        '    <button type="button" id="shield-return-btn" class="btn-ghost">Return to Sanctum</button>' +
        '  </div>' +
        (rec.region && ns.opggButtonHtml ? '<div class="share-actions">' + ns.opggButtonHtml(rec.region, rec.riotId, 'share-btn opgg-btn') + '</div>' : '') +
        '</div>';
    } else {
      var kalistaShareHtml = '';
      if (isKalista) {
        var kalRegion = rec.region && ns.getRegion ? ns.getRegion(rec.region) : null;
        var kalTag = kalRegion ? ' [' + kalRegion.label + ']' : '';
        this.currentReap = {
          targetName: rec.riotId,
          offense: data.offense || rec.lastCrime || 'Unspoken transgression',
          ritual: Object.assign({}, ns.getRitualMeta('kalista_save'), { verdict: 'REAPING PREVENTED BY KALISTA', calmQuote: data.quip }),
          verdict: 'REAPING PREVENTED BY KALISTA',
          calmQuote: data.quip,
          tilt: data.tilt || (ns.getTiltMeta ? ns.getTiltMeta(data.tiltLevel || 5) : { level: 5, label: 'Tilted', tier: 'mid' }),
          region: rec.region || null,
          cosmeticBorder: (data && data.cosmeticBorder) || 'none',
          timestamp: rec.protectedAt || Date.now(),
          receiptText: 'Kalista intervened with Fate\u2019s Call and saved ' + rec.riotId + kalTag + ' (12h Oathsworn Ward) \u2014 ' + (ns.SITE_URL || 'https://soulharvester.org'),
        };
        kalistaShareHtml = this.buildShareActionsHtml();
      } else {
        this.currentReap = null;
      }

      bodyHtml =
        (isKalista
          ? '<div class="kalista-prevented-banner"><span class="kalista-prevented-badge">FATE&rsquo;S CALL \u2014 ' + (kalistaCfg.protectionHours || 12) + 'H PROTECTION</span><h3 class="kalista-prevented-title">' + ns.escapeHtml(kalistaCfg.headline) + '</h3></div>'
          : '') +
        '<div class="shield-timer-block" role="timer" aria-live="off">' +
        '  <span class="shield-timer-label">' + (isKalista ? 'Kalista\u2019s Oathsworn ward fades in' : 'The mist releases this soul in') + '</span>' +
        '  <span class="shield-timer" data-shield-countdown>' + (ns.formatCountdown ? ns.formatCountdown(remaining) : '') + '</span>' +
        '  <div class="shield-bar"><span data-shield-bar style="width:' + this.getShieldPct(remaining).toFixed(2) + '%"></span></div>' +
        '</div>' +
        '<div class="calm-panel">' +
        (isKalista ? this.buildEssenceCalloutHtml(data && data.essenceGained, data && data.itemProcs) : '') +
        '  <p class="calm-quote">' + ns.escapeHtml(data.quip) + '</p>' +
        '  <p class="calm-sub">' +
        (isKalista
          ? 'Saved by <strong>Kalista&rsquo;s Fate&rsquo;s Call</strong> &middot; your hourly reap quota was <strong>not</strong> spent.'
          : 'The lantern holds this spirit fast until the ward fades.') +
        '  </p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="shield-pick-another" class="btn-primary">' + CYCLE_ICON_SVG + '<span>Claim Another Soul</span></button>' +
        '  </div>' +
        (isKalista
          ? kalistaShareHtml
          : rec.region && ns.opggButtonHtml
            ? '<div class="share-actions">' + ns.opggButtonHtml(rec.region, rec.riotId, 'share-btn opgg-btn') + '</div>'
            : '') +
        '</div>';
    }

    this.card.innerHTML =
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + shieldIcon + '<span>' + (expired ? 'THE WARD SHATTERS' : isKalista ? 'REAPING PREVENTED BY KALISTA' : 'SOUL WARDED &middot; ALREADY SEALED') + '</span></div>' +
      '  <div class="plate-name-wrap settled"><h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml + '</div>' +
      '</div>' +
      bodyHtml;

    var returnBtn = document.getElementById('shield-return-btn');
    var anotherBtn = document.getElementById('shield-pick-another');
    var reapNowBtn = document.getElementById('shield-reap-now');
    if (returnBtn) returnBtn.addEventListener('click', function () { self.close(); });
    if (anotherBtn) {
      anotherBtn.addEventListener('click', function () {
        self.close();
        if (self.callbacks.onReapAnother) self.callbacks.onReapAnother();
      });
    }
    if (reapNowBtn) {
      reapNowBtn.addEventListener('click', function () {
        var shield = self.currentShield;
        self.close();
        if (self.callbacks.onShieldExpired) self.callbacks.onShieldExpired(shield);
      });
    }
    if (isKalista && !expired && this.currentReap) this.bindShareButtons();
    if (isKalista && !expired) this.maybeFireEssenceOrbs(data && data.essenceGained);
  };

  /* ---- Standard Ritual Playback ---- */

  ReapStageController.prototype.start = function (reapData) {
    if (!this.overlay || !this.card || !reapData || !reapData.ritual) return;
    var self = this;
    this.captureFocusIfOpening();
    this.clearAllTimers();
    this._essenceOrbsFiredForReap = false;
    this.currentShield = null;
    this.currentReap = Object.assign({}, reapData, ns.pickRitualCopy ? ns.pickRitualCopy(reapData.ritual) : {});
    this.phase = 'ritual';
    this.skipLocked = Boolean(reapData.skipLocked || reapData.isFirstHarvest);
    this.pendingSkipCommit = function () {
      self.phase = 'calm';
      self.render();
    };
    this.render();
    this.overlay.classList.remove('hidden');
    this.syncSkipButton();
    this.syncBodyStageClasses();

    if (!this.skipLocked && this.isSkipUnlockedFn() && Boolean(reapData.autoSkip)) {
      this.skip();
      return;
    }

    this.timerId = setTimeout(function () {
      self.timerId = null;
      if (self.phase === 'ritual') {
        self.pendingSkipCommit = null;
        self.skipLocked = false;
        self.phase = 'calm';
        if (ns.audio && typeof ns.audio.playCalmExhale === 'function') ns.audio.playCalmExhale();
        self.render();
        self.syncSkipButton();
      }
    }, reapData.ritual.durationMs || 1750);
  };

  ReapStageController.prototype.buildScreenFxHtml = function (ritualId) {
    if (ritualId === 'lantern') {
      var buildInterlockingChainSvg = function (uid) {
        var flatGrad = 'scFlat_' + uid;
        var edgeGrad = 'scEdge_' + uid;
        var specGrad = 'scSpec_' + uid;
        var linkCount = 12;
        var step = 96;
        var backLinks = '';
        var midConnectors = '';
        var frontLinks = '';

        for (var i = 0; i < linkCount; i++) {
          var x = i * step;
          // Alternating horizontal rounded oval link (split into back/front halves for true interlocking)
          backLinks +=
            '<g transform="translate(' + x + ', 44)">' +
            '  <path d="M22,48 H94 C112,48 122,38 122,24 C122,10 112,0 94,0 H22 C4,0 -6,10 -6,24 C-6,38 4,48 22,48 Z" fill="none" stroke="#060d10" stroke-width="26" stroke-linejoin="round"/>' +
            '  <path d="M22,48 H94 C112,48 122,38 122,24 C122,10 112,0 94,0 H22 C4,0 -6,10 -6,24 C-6,38 4,48 22,48 Z" fill="none" stroke="url(#' + flatGrad + ')" stroke-width="20" stroke-linejoin="round"/>' +
            '  <path d="M18,7 H96 C106,7 112,12 114,18" fill="none" stroke="url(#' + specGrad + ')" stroke-width="4.5" stroke-linecap="round" opacity="0.82"/>' +
            '</g>';

          // Interlocking tilted vertical connector link between adjacent horizontal links
          if (i < linkCount - 1) {
            var cx = x + 68;
            midConnectors +=
              '<g transform="translate(' + cx + ', 22) rotate(-14 34 46)">' +
              '  <rect x="8" y="28" width="56" height="36" rx="18" fill="none" stroke="#050b0e" stroke-width="24"/>' +
              '  <rect x="8" y="28" width="56" height="36" rx="18" fill="none" stroke="url(#' + edgeGrad + ')" stroke-width="18"/>' +
              '  <path d="M18,32 H54" fill="none" stroke="#c2fff0" stroke-width="3.6" stroke-linecap="round" opacity="0.72"/>' +
              '  <path d="M20,60 H52" fill="none" stroke="#2de2b3" stroke-width="2.4" stroke-linecap="round" opacity="0.52"/>' +
              '</g>';
          }

          // Front lower lip of horizontal oval link overlapping the connector's inner bar
          frontLinks +=
            '<g transform="translate(' + x + ', 44)">' +
            '  <path d="M22,48 H94 C110,48 120,40 122,28" fill="none" stroke="#060d10" stroke-width="26" stroke-linecap="round"/>' +
            '  <path d="M22,48 H94 C110,48 120,40 122,28" fill="none" stroke="url(#' + flatGrad + ')" stroke-width="20" stroke-linecap="round"/>' +
            '  <path d="M24,42 H92 C104,42 111,38 115,32" fill="none" stroke="#5eead4" stroke-width="3.2" stroke-linecap="round" opacity="0.58"/>' +
            '  <path d="M24,52 H90" fill="none" stroke="#0b1d1c" stroke-width="3" stroke-linecap="round" opacity="0.75"/>' +
            '</g>';
        }

        return (
          '<svg viewBox="0 0 1160 136" class="screen-chain-svg" aria-hidden="true">' +
          '  <defs>' +
          '    <linearGradient id="' + flatGrad + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
          '      <stop offset="0%" stop-color="#8cb4ad"/>' +
          '      <stop offset="28%" stop-color="#354f54"/>' +
          '      <stop offset="62%" stop-color="#132126"/>' +
          '      <stop offset="86%" stop-color="#2c5c56"/>' +
          '      <stop offset="100%" stop-color="#0b1619"/>' +
          '    </linearGradient>' +
          '    <linearGradient id="' + edgeGrad + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
          '      <stop offset="0%" stop-color="#a7d4cc"/>' +
          '      <stop offset="35%" stop-color="#2e464c"/>' +
          '      <stop offset="68%" stop-color="#101b1f"/>' +
          '      <stop offset="100%" stop-color="#388578"/>' +
          '    </linearGradient>' +
          '    <linearGradient id="' + specGrad + '" x1="0%" y1="0%" x2="100%" y2="0%">' +
          '      <stop offset="0%" stop-color="#5eead4" stop-opacity="0.35"/>' +
          '      <stop offset="45%" stop-color="#e6fff9" stop-opacity="0.95"/>' +
          '      <stop offset="100%" stop-color="#2de2b3" stop-opacity="0.4"/>' +
          '    </linearGradient>' +
          '  </defs>' +
          '  <g class="screen-chain-track">' + backLinks + midConnectors + frontLinks + '</g>' +
          '</svg>'
        );
      };
      return (
        '<div class="screen-fx-lantern">' +
        '  <div class="screen-chain-corner top-right">' + buildInterlockingChainSvg('tr') + '</div>' +
        '  <div class="screen-chain-corner bottom-left">' + buildInterlockingChainSvg('bl') + '</div>' +
        '</div>'
      );
    }

    if (ritualId === 'shatter') {
      var popsHtml = SCREEN_BLOOD_POPS.map(function (p) {
        var dripHtml = p.dripH && p.dripH !== '0px'
          ? '<span class="screen-blood-drip" style="--drip-h:' + p.dripH + ';--delay:' + p.delay + '"></span>'
          : '';
        return (
          '<span class="screen-blood-pop" style="left:' + p.x + ';top:' + p.y + ';--size:' + p.size + 'px;--rot:' + p.rot + ';--delay:' + p.delay + '">' +
          dripHtml +
          '</span>'
        );
      }).join('');
      return (
        '<div class="screen-fx-shatter">' +
        '  <div class="screen-slash-cut cut-1"></div>' +
        '  <div class="screen-slash-cut cut-2"></div>' +
        popsHtml +
        '</div>'
      );
    }

    if (ritualId === 'iron_curse') {
      var lpHtml = SCREEN_LP_DROPS.map(function (d) {
        return (
          '<span class="screen-lp-drop" style="left:' + d.x + ';--lp-delay:' + d.delay + ';--lp-dur:' + d.dur + ';--lp-rot:' + d.rot + ';--lp-size:' + d.size + ';--lp-fall:' + d.fall + '">' +
          ns.escapeHtml(d.label) +
          '</span>'
        );
      }).join('');
      return '<div class="screen-fx-iron">' + lpHtml + '</div>';
    }

    if (ritualId === 'perma_mute') {
      var mutePingsHtml = SCREEN_MUTE_PINGS.map(function (p) {
        return (
          '<span class="screen-mute-ping" style="left:' + p.x + ';top:' + p.y + ';--mp-size:' + p.size + 'px;--mp-delay:' + p.delay + '">' +
          '  <span class="screen-mute-ring"></span>' +
          '  <span class="screen-mute-glyph">?</span>' +
          '</span>'
        );
      }).join('');
      return (
        '<div class="screen-fx-mute">' +
        '  <div class="screen-mute-swarm">' + mutePingsHtml + '</div>' +
        '  <div class="screen-mute-bar top"></div>' +
        '  <div class="screen-mute-bar bottom"></div>' +
        '</div>'
      );
    }

    if (ritualId === 'realm_of_death') {
      return (
        '<div class="screen-fx-realm">' +
        '  <span class="screen-realm-pillar left"></span>' +
        '  <span class="screen-realm-pillar right"></span>' +
        '</div>'
      );
    }

    return '';
  };

  ReapStageController.prototype.buildFxHtml = function (ritualId) {
    if (ritualId === 'lantern') {
      return (
        '<div class="fx-layer fx-lantern-stage" aria-hidden="true">' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <radialGradient id="stageOrbGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#2de2b3"/><stop offset="100%" stop-color="#2de2b3" stop-opacity="0"/></radialGradient>' +
        '    </defs>' +
        '    <g class="chain-group">' +
        '      <line x1="-20" y1="20" x2="225" y2="180" class="chain-core chain-1"/><line x1="-20" y1="20" x2="225" y2="180" class="chain-links chain-1"/>' +
        '      <line x1="620" y1="20" x2="375" y2="180" class="chain-core chain-2"/><line x1="620" y1="20" x2="375" y2="180" class="chain-links chain-2"/>' +
        '      <line x1="-20" y1="340" x2="225" y2="215" class="chain-core chain-3"/><line x1="-20" y1="340" x2="225" y2="215" class="chain-links chain-3"/>' +
        '      <line x1="620" y1="340" x2="375" y2="215" class="chain-core chain-4"/><line x1="620" y1="340" x2="375" y2="215" class="chain-links chain-4"/>' +
        '    </g>' +
        '    <g class="lantern-suction-wisps">' +
        '      <path d="M275 215 Q230 160 288 86" class="suction-wisp sw-1"/>' +
        '      <path d="M325 215 Q372 155 312 86" class="suction-wisp sw-2"/>' +
        '      <path d="M300 222 Q268 152 300 84" class="suction-wisp sw-3"/>' +
        '    </g>' +
        '    <g transform="translate(262, 18)"><g class="mini-prison-lantern">' +
        '      <path d="M38 4L52 20L64 28H12L24 20L38 4Z" fill="#0f1d22" stroke="#2de2b3" stroke-width="2"/>' +
        '      <path d="M14 28L6 62L14 96H62L70 62L62 28H14Z" fill="#020a0d" fill-opacity="0.96" stroke="#134e4a" stroke-width="1.6"/>' +
        '      <circle cx="38" cy="62" r="24" fill="url(#stageOrbGrad)" class="lantern-prison-core"/>' +
        '      <path d="M18 28C10 50 10 74 18 96" stroke="#233a42" stroke-width="4" fill="none"/>' +
        '      <g class="lantern-hinged-door">' +
        '        <path d="M18 28H62L70 62L62 96H18Z" fill="#041216" fill-opacity="0.72" stroke="#2de2b3" stroke-width="2"/>' +
        '        <path d="M38 28V96" stroke="#233a42" stroke-width="3.5" fill="none"/>' +
        '        <path d="M58 28C66 50 66 74 58 96" stroke="#233a42" stroke-width="4" fill="none"/>' +
        '      </g>' +
        '      <path d="M10 96H66L54 110H22L10 96Z" fill="#0f1d22" stroke="#2de2b3" stroke-width="1.8"/>' +
        '    </g></g>' +
        '  </svg>' +
        '  <div class="extracted-soul-orb"></div><div class="lantern-seal-ring"></div>' +
        '</div>'
      );
    }
    if (ritualId === 'shatter') {
      var shardsHtml = SHARD_CONFIGS.map(function (s) {
        return '<span class="shatter-shard" style="--tx:' + s.tx + ';--ty:' + s.ty + ';--rot:' + s.rot + ';--delay:' + s.delay + ';--size:' + s.size + 'px"></span>';
      }).join('');
      var bloodHtml = BLOOD_DROP_CONFIGS.map(function (b) {
        return '<span class="shatter-blood-drop" style="--bx:' + b.bx + ';--by:' + b.by + ';--dx:' + b.dx + ';--dy:' + b.dy + ';--rot:' + b.rot + ';--delay:' + b.delay + ';--bw:' + b.w + 'px;--bh:' + b.h + 'px"></span>';
      }).join('');
      var splatsHtml = BLOOD_SPLAT_CONFIGS.map(function (sp) {
        return '<span class="shatter-blood-splat" style="left:' + sp.x + ';top:' + sp.y + ';--ssize:' + sp.size + 'px;--sdelay:' + sp.delay + ';--srot:' + sp.rot + '"></span>';
      }).join('');
      var dripsHtml = BLOOD_DRIP_CONFIGS.map(function (dr) {
        return '<span class="shatter-blood-drip" style="left:' + dr.x + ';top:' + dr.y + ';--dh:' + dr.h + ';--dw:' + dr.w + ';--ddelay:' + dr.delay + '"></span>';
      }).join('');
      return (
        '<div class="fx-layer fx-shatter-stage" aria-hidden="true">' +
        '  <div class="shatter-crimson-vignette"></div>' +
        '  <div class="slash-fracture-line"></div>' +
        '  <div class="slash-fracture-line counter"></div>' +
        '  <div class="shatter-blood-pool"></div>' +
        splatsHtml + dripsHtml +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs><linearGradient id="crimsonBlade" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#7f1d1d"/><stop offset="55%" stop-color="#ef4444"/><stop offset="100%" stop-color="#fee2e2"/></linearGradient></defs>' +
        '    <path d="M35 315 Q260 60 565 40 Q365 135 125 320 Z" fill="url(#crimsonBlade)" class="scythe-arc"/>' +
        '    <line x1="55" y1="305" x2="545" y2="50" class="slash-core-line"/>' +
        '    <path d="M40 42 Q310 135 562 315 Q340 215 110 48 Z" fill="url(#crimsonBlade)" class="scythe-arc counter"/>' +
        '    <line x1="65" y1="54" x2="535" y2="306" class="slash-core-line counter"/>' +
        '  </svg>' +
        '  <div class="shard-burst-origin">' + shardsHtml + bloodHtml + '</div>' +
        '</div>'
      );
    }
    if (ritualId === 'iron_curse') {
      return (
        '<div class="fx-layer fx-curse-stage" aria-hidden="true">' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <circle cx="300" cy="180" r="136" class="curse-ring outer"/>' +
        '    <circle cx="300" cy="180" r="98" class="curse-ring inner"/>' +
        '    <g class="iron-crash-cracks">' +
        '      <path d="M300 228 L232 252 L196 244"/><path d="M300 228 L368 252 L404 244"/>' +
        '      <path d="M300 228 L260 288"/><path d="M300 228 L340 288"/>' +
        '      <path d="M300 228 L210 210"/><path d="M300 228 L390 210"/>' +
        '    </g>' +
        '    <g class="falling-iron-lantern" transform="translate(268, 12)">' +
        '      <line x1="32" y1="-40" x2="32" y2="6" stroke="#78350f" stroke-width="4" stroke-dasharray="5 3" class="falling-chain-stub"/>' +
        '      <path d="M32 6L46 20L56 26H8L18 20L32 6Z" fill="#29150b" stroke="#c86d3b" stroke-width="2"/>' +
        '      <path d="M10 26L4 56L10 86H54L60 56L54 26H10Z" fill="#180b06" fill-opacity="0.96" stroke="#c86d3b" stroke-width="2"/>' +
        '      <circle cx="32" cy="56" r="16" fill="#ea580c" fill-opacity="0.72" class="falling-lantern-ember"/>' +
        '      <path d="M14 26C8 46 8 66 14 86" stroke="#7c2d12" stroke-width="3.5" fill="none"/>' +
        '      <path d="M50 26C56 46 56 66 50 86" stroke="#7c2d12" stroke-width="3.5" fill="none"/>' +
        '      <path d="M6 86H58L48 98H16L6 86Z" fill="#29150b" stroke="#c86d3b" stroke-width="1.8"/>' +
        '    </g>' +
        '  </svg>' +
        '  <div class="rust-shockwave"></div>' +
        '  <div class="rust-shockwave secondary"></div>' +
        '  <div class="lp-drain-brutal">' +
        '    <span class="lp-drain-amount">-1000 LP</span>' +
        '    <span class="lp-drain-sub">DEMOTED TO IRON IV &middot; 0 LP</span>' +
        '  </div>' +
        '</div>'
      );
    }
    if (ritualId === 'realm_of_death') {
      return (
        '<div class="fx-layer fx-death-realm" aria-hidden="true">' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <linearGradient id="mordeQZoneGrad" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#9fb8ad" stop-opacity="0.06"/><stop offset="45%" stop-color="#769487" stop-opacity="0.34"/><stop offset="85%" stop-color="#b8d0c6" stop-opacity="0.52"/><stop offset="100%" stop-color="#2c3a35" stop-opacity="0.1"/></linearGradient>' +
        '      <linearGradient id="mordeIronSteel" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#475852"/><stop offset="50%" stop-color="#1d2623"/><stop offset="100%" stop-color="#0d1311"/></linearGradient>' +
        '      <radialGradient id="mordeCoreGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#e2f2eb" stop-opacity="0.95"/><stop offset="55%" stop-color="#769487" stop-opacity="0.55"/><stop offset="100%" stop-color="#1a2420" stop-opacity="0"/></radialGradient>' +
        '    </defs>' +
        '    <polygon points="274,24 326,24 378,248 300,322 222,248" fill="url(#mordeQZoneGrad)" class="realm-q-hitbox"/>' +
        '    <polygon points="284,42 316,42 358,242 300,302 242,242" fill="none" class="realm-q-hitbox-inner"/>' +
        '    <g class="realm-q-cracks"><path d="M300 226 L236 184 L208 196"/><path d="M300 226 L364 184 L392 196"/><path d="M300 238 L224 268 L194 262"/><path d="M300 238 L376 268 L406 262"/><path d="M300 248 L272 314"/><path d="M300 248 L328 314"/><path d="M300 218 L300 108"/></g>' +
        '    <g class="realm-mace-sigil">' +
        '      <polygon points="293,14 307,14 303,28 297,28" fill="#2a3531" stroke="#8da69b" stroke-width="1.5"/>' +
        '      <line x1="300" y1="24" x2="300" y2="152" class="realm-mace-shaft"/>' +
        '      <polygon points="282,144 318,144 312,158 288,158" fill="#25302c" stroke="#9fb8ad" stroke-width="1.8"/>' +
        '      <polygon points="300,154 328,166 352,158 340,188 366,204 338,224 348,254 322,244 300,282 278,244 252,254 262,224 234,204 260,188 248,158 272,166" fill="url(#mordeIronSteel)" class="realm-mace-head"/>' +
        '      <polygon points="300,164 318,208 300,262 282,208" fill="url(#mordeCoreGlow)" class="realm-mace-core"/>' +
        '      <line x1="256" y1="204" x2="344" y2="204" stroke="#a8bfb5" stroke-width="2" stroke-opacity="0.72"/>' +
        '      <line x1="300" y1="164" x2="300" y2="268" stroke="#d1e3db" stroke-width="2.2" stroke-opacity="0.82"/>' +
        '    </g>' +
        '  </svg>' +
        '  <div class="realm-q-shock"></div><div class="realm-portal-rift"></div>' +
        '</div>'
      );
    }
    var pingsHtml = SPAM_PINGS.map(function (p) {
      return '<span class="spam-ping" style="--px:' + p.x + ';--py:' + p.y + ';--pdelay:' + p.delay + '">?</span>';
    }).join('');
    return (
      '<div class="fx-layer fx-mute-stage" aria-hidden="true">' +
      '  <div class="mute-solitary-vignette"></div>' +
      '  <div class="ping-swarm">' + pingsHtml + '</div>' +
      '  <div class="mute-prison-bars">' +
      '    <span class="prison-bar b1"></span><span class="prison-bar b2"></span><span class="prison-bar b3"></span>' +
      '    <span class="prison-bar b4"></span><span class="prison-bar b5"></span><span class="prison-bar b6"></span>' +
      '  </div>' +
      '  <svg class="fx-svg" viewBox="0 0 600 360">' +
      '    <g class="mute-cross-chains">' +
      '      <line x1="-20" y1="30" x2="620" y2="330" class="mute-chain-core"/>' +
      '      <line x1="-20" y1="30" x2="620" y2="330" class="mute-chain-links"/>' +
      '      <line x1="620" y1="30" x2="-20" y2="330" class="mute-chain-core c2"/>' +
      '      <line x1="620" y1="30" x2="-20" y2="330" class="mute-chain-links c2"/>' +
      '    </g>' +
      '    <g class="mute-heavy-padlock" transform="translate(264, 134)">' +
      '      <path d="M16 32V20C16 9 23 2 36 2C49 2 56 9 56 20V32" fill="none" stroke="#94a3b8" stroke-width="8" stroke-linecap="round" class="padlock-shackle"/>' +
      '      <rect x="6" y="30" width="60" height="48" rx="8" fill="#09131f" stroke="#38bdf8" stroke-width="3"/>' +
      '      <circle cx="36" cy="50" r="6" fill="#38bdf8"/>' +
      '      <polygon points="33,54 39,54 41,68 31,68" fill="#38bdf8"/>' +
      '    </g>' +
      '  </svg>' +
      '  <div class="shackle-jaw left"><span class="jaw-bolt"></span><span class="jaw-bolt"></span><span class="jaw-bolt"></span></div>' +
      '  <div class="shackle-jaw right"><span class="jaw-bolt"></span><span class="jaw-bolt"></span><span class="jaw-bolt"></span></div>' +
      '  <div class="mute-lock-shockwave"></div>' +
      '  <div class="void-scanline"></div>' +
      '</div>'
    );
  };

  /* ---- Share Bar & Unified Async Share Button Binder ---- */

  ReapStageController.prototype.buildShareActionsHtml = function () {
    var reap = this.currentReap;
    if (!reap) return '';
    var opgg = reap.region && ns.opggButtonHtml ? ns.opggButtonHtml(reap.region, reap.targetName, 'share-btn opgg-btn') : '';
    var saveCard = typeof ns.downloadReceiptCard === 'function'
      ? '<button type="button" id="stage-save-card" class="share-btn card-save-btn" title="Download 1200\u00D7630 Soul Receipt PNG"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg><span>Save Card (PNG)</span></button>'
      : '';
    var savePoster = (typeof ns.shareOrDownloadStoryPoster === 'function' || typeof ns.downloadStoryPoster === 'function')
      ? '<button type="button" id="stage-save-poster" class="share-btn poster-save-btn" title="Download 9:16 Wanted by the Black Mist Story Poster (1080\u00D71920 PNG)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg><span>Story Poster (9:16)</span></button>'
      : '';
    var copyImage = typeof ns.copyReceiptCard === 'function'
      ? '<button type="button" id="stage-copy-card" class="share-btn card-copy-btn"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg><span>Copy Image</span></button>'
      : '';
    var copy = reap.receiptText
      ? '<button type="button" id="stage-copy-receipt" class="share-btn receipt-btn"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg><span>Copy Receipt</span></button>'
      : '';
    var bountyLink = (typeof ns.buildReapLink === 'function' && reap.targetName)
      ? '<button type="button" id="stage-copy-bounty" class="share-btn bounty-link-btn" title="Copy a pre-filled Discord bounty link for this Riot ID"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>Copy Bounty Link</span></button>'
      : '';
    if (!opgg && !copy && !saveCard && !savePoster && !copyImage && !bountyLink) return '';
    return (
      '<div class="share-actions">' + saveCard + savePoster + copyImage + copy + bountyLink + opgg + '</div>' +
      (copy ? '<p class="receipt-preview" title="Receipt preview">' + ns.escapeHtml(reap.receiptText) + '</p>' : '')
    );
  };

  ReapStageController.prototype.bindShareButton = function (id, idleText, busyText, actionFn, resetMs) {
    var btn = document.getElementById(id);
    if (!btn) return;
    var self = this;
    var label = btn.querySelector('span');
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      if (busyText) {
        btn.disabled = true;
        if (label) label.textContent = busyText;
      }
      var actionPromise;
      try {
        actionPromise = Promise.resolve(actionFn());
      } catch (syncErr) {
        actionPromise = Promise.reject(syncErr);
      }
      actionPromise
        .then(function (outcome) {
          btn.disabled = false;
          if (outcome && outcome.cancelled) {
            btn.classList.remove('copied', 'copy-failed');
            if (label) label.textContent = idleText;
            return;
          }
          var ok = Boolean(outcome && outcome.ok);
          btn.classList.toggle('copied', ok);
          btn.classList.toggle('copy-failed', !ok);
          if (label && outcome && outcome.text) label.textContent = outcome.text;
          var tid = setTimeout(function () {
            btn.classList.remove('copied', 'copy-failed');
            if (label) label.textContent = idleText;
          }, resetMs || 2200);
          self.shareTimers.push(tid);
        })
        .catch(function () {
          btn.disabled = false;
          btn.classList.remove('copied');
          btn.classList.add('copy-failed');
          if (label) label.textContent = 'Export Failed';
          var tid = setTimeout(function () {
            btn.classList.remove('copied', 'copy-failed');
            if (label) label.textContent = idleText;
          }, resetMs || 2200);
          self.shareTimers.push(tid);
        });
    });
  };

  ReapStageController.prototype.bindShareButtons = function () {
    var reap = this.currentReap;
    if (!reap) return;

    this.bindShareButton('stage-copy-receipt', 'Copy Receipt', null, function () {
      return (ns.copyText ? ns.copyText(reap.receiptText) : Promise.resolve(false)).then(function (ok) {
        return { ok: ok, text: ok ? 'Copied! Go flex.' : 'Copy failed \u2014 select the text below' };
      });
    }, 2200);

    if (typeof ns.downloadReceiptCard === 'function') {
      this.bindShareButton('stage-save-card', 'Save Card (PNG)', 'Forging PNG...', function () {
        return ns.downloadReceiptCard(reap).then(function () { return { ok: true, text: 'Card Saved!' }; });
      }, 2200);
    }

    if (typeof ns.shareOrDownloadStoryPoster === 'function' || typeof ns.downloadStoryPoster === 'function') {
      this.bindShareButton('stage-save-poster', 'Story Poster (9:16)', 'Forging Poster...', function () {
        var fn = typeof ns.shareOrDownloadStoryPoster === 'function'
          ? ns.shareOrDownloadStoryPoster(reap)
          : ns.downloadStoryPoster(reap).then(function () { return { ok: true, method: 'download' }; });
        return fn.then(function (res) {
          if (res && res.method === 'cancelled') return { cancelled: true };
          return { ok: true, text: res && res.method === 'share' ? 'Poster Shared!' : 'Poster Saved!' };
        });
      }, 2200);
    }

    if (typeof ns.buildReapLink === 'function' && reap.targetName) {
      this.bindShareButton('stage-copy-bounty', 'Copy Bounty Link', null, function () {
        var rawCrime = reap.offense && reap.offense !== 'Unspoken transgression' ? reap.offense : '';
        var cleanCrime = ns.sanitizeCrime ? ns.sanitizeCrime(rawCrime) : rawCrime;
        var link = ns.buildReapLink({
          target: reap.targetName,
          region: reap.region || null,
          crime: cleanCrime || '',
          ritual: reap.ritual && reap.ritual.id ? reap.ritual.id : '',
        });
        if (typeof ns.shareOrCopyLink === 'function') {
          return ns.shareOrCopyLink({
            title: 'Soul Harvester Bounty: ' + reap.targetName,
            text: cleanCrime ? 'Crime: ' + cleanCrime : 'Seal their soul in the Shadow Isles lantern.',
            url: link,
          }).then(function (res) {
            if (res && res.cancelled) return { ok: true, text: 'Copy Bounty Link' };
            if (res && res.ok) {
              return { ok: true, text: res.method === 'share' ? 'Bounty Shared!' : 'Bounty Link Copied!' };
            }
            return { ok: false, text: 'Copy Failed' };
          });
        }
        return (ns.copyText ? ns.copyText(link) : Promise.resolve(false)).then(function (ok) {
          return { ok: ok, text: ok ? 'Bounty Copied!' : 'Copy Failed' };
        });
      }, 2200);
    }

    if (typeof ns.copyReceiptCard === 'function') {
      this.bindShareButton('stage-copy-card', 'Copy Image', 'Forging PNG...', function () {
        return ns.copyReceiptCard(reap).then(function (res) {
          var ok = Boolean(res && res.ok);
          return {
            ok: ok,
            text: !ok ? 'Copy Failed' : res.method === 'download' ? 'Saved PNG (Clipboard N/A)' : 'Image Copied!',
          };
        });
      }, 2400);
    }
  };

  /* ---- Ritual & Calm Phase Renderer ---- */

  var ESSENCE_PROC_LABELS = {
    cull: 'Cull (+1)',
    cull_cashout: 'Cull Cashout (+10)',
    essence_reaver: 'Essence Reaver (+1)',
    the_collector: 'The Collector (+3)',
    the_collector_crit: 'Twin Harvest (Crit)',
    thornmail: 'Thornmail (+8)',
    frozen_heart: 'Frozen Heart (+1.5% Rare)',
    frozen_heart_rare: 'Frozen Heart (+1.5% Rare)',
    shadowflame: 'Twin Harvest (Crit)',
    shadowflame_surge: 'Shadowflame Surge (+2)',
    sunfire_cape: 'Sunfire Aegis (+1)',
    trinity_force: 'Trinity Force (+4)',
    hexplate_essence: 'Hexplate: Surge (+3)',
    hexplate_soul: 'Hexplate: Conduit (+1 Soul)',
    hexplate_twin: 'Twin Harvest (Crit)',
    hexplate_omen: 'Hexplate: Omen (+3% Rare)',
    sundered_sky: 'Twin Harvest (Crit)',
    sundered_sky_crit: 'Sundered Sky (+1)',
    rabadons_deathcap: "Rabadon's (+2 Cap)",
    rabadons_deathcap_ess: "Rabadon's (+1)",
    hubris_payout: 'Hubris',
    hubris_crit: 'Twin Harvest (Crit)',
    golden_frenzy: 'Golden Frenzy (2x)',
    golden_essence_x3: 'Gilded Harvest (3x Ess)',
    golden_champ: "Sovereign's Call",
    zhonyas_hourglass: "Zhonya's Streak Freeze",
    zhonyas_recharged: "Zhonya's Recharged",
    muramana_transform: 'Manamune \u2192 Muramana!',
    muramana_essence: 'Muramana (+1)',
    muramana_twin: 'Twin Harvest (Crit)',
    muramana_encounter: 'Muramana (+1% Rare)',
    twin_echo: 'Twin Harvest (Crit)',
    infinity_edge: 'Twin Harvest (Crit)',
    twin_harvest: 'Twin Harvest (Crit)',
    seraphs_embrace: "Seraph's Embrace (+1 Soul)",
    ludens_echo: "Luden's Echo (+2)",
    senna_absolution: 'Senna Absolution (+1)',
    daily_streak: 'Daily Streak (+5)',
  };

  ReapStageController.prototype.buildEssenceCalloutHtml = function (amount, itemProcs) {
    var val = Math.max(0, Math.floor(Number(amount) || 0));
    if (val <= 0) return '';
    var labels = [];
    if (Array.isArray(itemProcs)) {
      for (var i = 0; i < itemProcs.length; i++) {
        var lbl = ESSENCE_PROC_LABELS[itemProcs[i]];
        if (lbl && labels.indexOf(lbl) === -1) labels.push(lbl);
      }
    }
    var detail = labels.length ? ' \u00B7 ' + ns.escapeHtml(labels.join(' \u00B7 ')) : '';
    return (
      '<div class="reap-essence-callout">' +
      '  <span class="reap-essence-badge">+' + val + ' MIST ESSENCE' + detail + '</span>' +
      '</div>'
    );
  };

  ReapStageController.prototype.render = function () {
    if (!this.currentReap || !this.overlay || !this.card) return;
    this.clearShareTimers();

    var self = this;
    var reap = this.currentReap;
    var ritual = reap.ritual || ns.getRitualMeta('lantern');
    var tilt = reap.tilt || (ns.getTiltMeta ? ns.getTiltMeta(5) : { level: 5, label: 'Tilted', tier: 'mid' });
    var safeName = ns.escapeHtml(reap.targetName);
    var offenseHtml = reap.offense ? '<div class="plate-offense">Crime: ' + ns.escapeHtml(reap.offense) + '</div>' : '';
    var isRitual = this.phase === 'ritual';
    if (!isRitual) {
      this.skipLocked = false;
      this.pendingSkipCommit = null;
      this.clearScreenFx();
    } else if (this.screenFx) {
      this.screenFx.innerHTML = this.buildScreenFxHtml(ritual.id);
    }
    this.syncSkipButton();

    var isSennaCalm = !isRitual && Boolean(reap.sennaAbsolution || ritual.id === 'senna_absolution');
    this.overlay.className = 'reap-overlay ritual-' + ritual.id + ' phase-' + this.phase + (!isRitual && reap.viegoDouble ? ' is-viego-double-calm' : '') + (isSennaCalm ? ' is-senna-absolution-calm' : '');
    this.overlay.style.setProperty('--ritual-accent', ritual.accent);
    this.overlay.setAttribute('aria-label', 'Soul harvest ritual: ' + ritual.name);
    this.syncDoubleCrown(!isRitual && Boolean(reap.viegoDouble));
    this.syncBodyStageClasses();
    this.card.className = 'reap-stage-card' + (isRitual ? ' stage-impact-' + ritual.id : '') + (!isRitual && reap.viegoDouble ? ' viego-double-card' : '') + (isSennaCalm ? ' senna-absolution-card' : '');

    var nameplateHtml = isRitual && ritual.id === 'shatter'
      ? '<div class="shatter-split-box"><div class="plate-name-wrap shatter-half top-half"><h2 class="plate-summoner">' + safeName + '</h2>' + offenseHtml + '</div><div class="plate-name-wrap shatter-half bottom-half" aria-hidden="true"><h2 class="plate-summoner">' + safeName + '</h2>' + offenseHtml + '</div></div>'
      : '<div class="plate-name-wrap ' + (isRitual ? 'anim-' + ritual.id : 'settled') + '"><h2 class="plate-summoner">' + safeName + '</h2>' + offenseHtml + '</div>';

    var stampHtml = '';
    if (isRitual && ritual.id === 'iron_curse') {
      stampHtml = '<div class="iron-stamp">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg('iron_curse', 22) : '') + '<span>IRON IV</span></div>';
    } else if (isRitual && ritual.id === 'perma_mute') {
      stampHtml = '<div class="mute-seal"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span>LOCKED UP &middot; SILENCED FOREVER</span></div>';
    } else if (isRitual && ritual.id === 'realm_of_death') {
      stampHtml = '<div class="realm-stamp">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg('realm_of_death', 20) : '') + '<span>DEATH REALM</span></div>';
    }

    var chuckleQuote = ritual.id === 'realm_of_death'
      ? (ns.audio && typeof ns.audio.getLastHighTiltQuote === 'function' && ns.audio.getLastHighTiltQuote()) || 'Mmh-heh-heh-heh...'
      : 'Heh... heh-heh... ha-ha-ha...';
    var chuckleHtml = isRitual && tilt.level >= 9 ? '<div class="demon-chuckle-banner" aria-hidden="true">&ldquo;' + ns.escapeHtml(chuckleQuote) + '&rdquo;</div>' : '';

    var bottomHtml;
    if (isRitual) {
      bottomHtml = '<div class="ritual-progress-note"><span>' + ns.escapeHtml(reap.ritualNote || 'Harvesting spectral essence...') + '</span></div>';
    } else {
      var calmSub = tilt.level >= 9
        ? 'Even the Shadow Isles laughed at <strong>' + tilt.level + '/10</strong> tilt &middot; Take one slow breath before you queue again.'
        : 'Tilt released from <strong>' + ns.escapeHtml(tilt.label) + ' (' + tilt.level + '/10)</strong> &middot; Take one slow breath before you queue again.';
      var karthusBadge = reap.karthusBonusSouls
        ? '<div class="karthus-bonus-callout"><span class="karthus-bonus-badge">MARKED BY REQUIEM \u2014 +' + reap.karthusBonusSouls + ' SOULS MULTIPLE HARVEST</span></div>'
        : '';

      var viegoBadge = '';
      var viegoSigBlock = '';
      if (reap.viegoTriggered) {
        viegoBadge = '<div class="viego-callout"><span class="viego-callout-badge">RUINED KING MODE ACTIVE &mdash; 10% DOUBLE SOULS (+2) UNTIL 14/14</span></div>';
      } else if (reap.viegoDouble) {
        var vCfg = ns.VIEGO_EVENT || {};
        if (!reap._viegoEchoQuote) reap._viegoEchoQuote = pickRandom(vCfg.echoQuotes, 'One soul was never enough. Twice claimed in the name of the Ruined King.');
        viegoBadge = '<div class="viego-callout"><span class="viego-callout-badge">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg('viego_domination', 13) : '') + '<span>RUINED ECHO &mdash; +2 SOULS DOUBLE HARVEST</span></span></div>';
        viegoSigBlock = '<div class="viego-signature-seal"><p class="viego-signature-quote">&ldquo;' + ns.escapeHtml(reap._viegoEchoQuote) + '&rdquo;</p><div class="viego-signature-line"><span class="viego-sig-crest" aria-hidden="true">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg('viego_domination', 14) : '') + '</span><span class="viego-sig-name">' + ns.escapeHtml(vCfg.signature || '\u2014 Viego, The Ruined King') + '</span></div></div>';
      } else if (reap.viegoEnded) {
        viegoBadge = '<div class="viego-callout"><span class="viego-callout-badge viego-ended">THE RUINED KING DEPARTS &mdash; 14/14 LIMIT REACHED</span></div>';
      }

      var vaultNudgeHtml = reap.isFirstHarvest
        ? '<div class="calm-vault-nudge"><button type="button" id="stage-vault-search-btn" class="calm-vault-nudge-link">Check if your own Riot ID has been reaped in the Vault &rarr;</button></div>'
        : '';

      var kofiHtml = ns.KOFI && ns.KOFI.url
        ? '<div class="calm-tribute"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg><span>' + ns.escapeHtml(ns.KOFI.calmPrompt) + '</span><a href="' + ns.escapeHtml(ns.KOFI.url) + '" target="_blank" rel="noopener noreferrer" class="calm-tribute-link">' + ns.escapeHtml(ns.KOFI.calmCta) + '</a></div>'
        : '';

      var wispBonusBadge = reap.wispEmpoweredConsumed
        ? '<div class="wisp-bonus-callout"><span class="wisp-bonus-badge">WISP EMPOWERED \u2014 +1 BONUS SOUL CLAIMED</span></div>'
        : '';

      var sennaBadge = reap.sennaAbsolution || ritual.id === 'senna_absolution'
        ? '<div class="senna-absolution-callout"><span class="senna-absolution-badge">ABSOLUTION \u2014 +1 BONUS SOUL CLAIMED</span></div>'
        : '';

      var essenceCallout = this.buildEssenceCalloutHtml(reap.essenceGained, reap.itemProcs);

      bottomHtml =
        '<div class="calm-panel">' +
        karthusBadge + sennaBadge + viegoBadge + viegoSigBlock + wispBonusBadge + essenceCallout +
        '  <div class="breath-guide"><div class="breath-ring"></div><svg class="breath-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/></svg></div>' +
        '  <p class="calm-quote">' + ns.escapeHtml(reap.calmQuote || ritual.calmQuote) + '</p>' +
        '  <p class="calm-sub">' + calmSub + '</p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="stage-reap-another" class="btn-primary">' + CYCLE_ICON_SVG + '<span>Reap Another</span></button>' +
        '  </div>' +
        this.buildShareActionsHtml() + vaultNudgeHtml + kofiHtml +
        '</div>';
    }

    var soulOrbHtml = isRitual && (ritual.id === 'shatter' || ritual.id === 'iron_curse' || ritual.id === 'perma_mute')
      ? '<div class="soul-convert-orb orb-' + ritual.id + '" aria-hidden="true"></div>' +
        (ritual.id === 'shatter' ? '<div class="soul-explode-ring" aria-hidden="true"></div>' : '')
      : '';

    var streakBadgeHtml = '';
    if (!isRitual && reap.streak && reap.streak.count >= 1) {
      var sCount = Math.floor(Number(reap.streak.count) || 1);
      var sColor = (ritual && ritual.accent) || '#2de2b3';
      var isFirstOfDay = Boolean(reap.streak.incremented);
      streakBadgeHtml =
        '<div class="reap-streak-badge' + (isFirstOfDay ? ' is-first-of-day' : '') + '" style="--streak-color:' + ns.escapeHtml(sColor) + '" title="Daily harvest streak">' +
        '  <svg class="reap-streak-flame" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '    <path d="M12 2c.5 3.2-1.2 5.4-2.8 7.2-.9 1-1.7 2-1.7 3.4 0 2.5 2 4.4 4.5 4.4s4.5-1.9 4.5-4.4c0-1.6-.7-3-1.8-4.4.4 1.3-.1 2.5-1.2 3-.1-3.3-1-6.5-1.5-9.2z"/>' +
        '    <path d="M12 19.5c-3.9 0-7-2.9-7-6.8 0-2.6 1.5-4.8 3.2-6.6 1.1-1.2 2.2-2.4 2.7-4.1C14.8 4.4 19 8.2 19 12.7c0 3.9-3.1 6.8-7 6.8z" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
        '  </svg>' +
        '  <strong>' + sCount + '</strong>' +
        '  <span>' + (sCount === 1 ? 'DAY' : 'DAYS') + '</span>' +
        (isFirstOfDay ? '<em class="reap-streak-plus">+1</em>' : '') +
        '</div>';
    }

    this.card.innerHTML =
      streakBadgeHtml +
      (isRitual ? '<div class="impact-flash flash-' + ritual.id + '" aria-hidden="true"></div>' + this.buildFxHtml(ritual.id) : '') +
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg(ritual.id, 20) : '') + '<span>' + ns.escapeHtml(isRitual ? ritual.name.toUpperCase() : (reap.verdict || ritual.verdict)) + '</span></div>' +
      nameplateHtml + soulOrbHtml + stampHtml + chuckleHtml +
      '</div>' +
      bottomHtml;

    if (!isRitual) {
      this.bindShareButtons();
      this.maybeFireEssenceOrbs(reap.essenceGained);
      var reapAnotherBtn = document.getElementById('stage-reap-another');
      if (reapAnotherBtn) {
        reapAnotherBtn.addEventListener('click', function () {
          self.close();
          if (self.callbacks.onReapAnother) self.callbacks.onReapAnother();
        });
      }
      var vaultSearchBtn = document.getElementById('stage-vault-search-btn');
      if (vaultSearchBtn) {
        vaultSearchBtn.addEventListener('click', function () {
          self.close();
          if (self.callbacks.onOpenVaultSearch) self.callbacks.onOpenVaultSearch();
        });
      }
    }
  };

  /* ---- Fiddlesticks Banished Self-Harvest Horror Sequence ---- */

  var FIDDLE_EYES_SVG_INNER =
    '<defs>' +
    '  <radialGradient id="fiddleFogL" cx="50%" cy="50%" r="50%">' +
    '    <stop offset="0%" stop-color="#ff1a1a" stop-opacity="0.72"/>' +
    '    <stop offset="38%" stop-color="#7f1d1d" stop-opacity="0.32"/>' +
    '    <stop offset="100%" stop-color="#7f1d1d" stop-opacity="0"/>' +
    '  </radialGradient>' +
    '  <radialGradient id="fiddleCoreL" cx="50%" cy="50%" r="50%">' +
    '    <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>' +
    '    <stop offset="18%" stop-color="#ff2e2e" stop-opacity="0.98"/>' +
    '    <stop offset="52%" stop-color="#b91c1c" stop-opacity="0.62"/>' +
    '    <stop offset="100%" stop-color="#b91c1c" stop-opacity="0"/>' +
    '  </radialGradient>' +
    '  <radialGradient id="fiddleFogR" cx="50%" cy="50%" r="50%">' +
    '    <stop offset="0%" stop-color="#ff1a1a" stop-opacity="0.68"/>' +
    '    <stop offset="38%" stop-color="#7f1d1d" stop-opacity="0.3"/>' +
    '    <stop offset="100%" stop-color="#7f1d1d" stop-opacity="0"/>' +
    '  </radialGradient>' +
    '  <radialGradient id="fiddleCoreR" cx="50%" cy="50%" r="50%">' +
    '    <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>' +
    '    <stop offset="18%" stop-color="#ff2e2e" stop-opacity="0.96"/>' +
    '    <stop offset="52%" stop-color="#b91c1c" stop-opacity="0.58"/>' +
    '    <stop offset="100%" stop-color="#b91c1c" stop-opacity="0"/>' +
    '  </radialGradient>' +
    '</defs>' +
    '<g class="fiddle-svg-eye-l">' +
    '  <ellipse cx="96" cy="64" rx="92" ry="58" fill="url(#fiddleFogL)"/>' +
    '  <ellipse cx="98" cy="65" rx="58" ry="18" transform="rotate(7 98 65)" fill="url(#fiddleCoreL)"/>' +
    '  <ellipse class="fiddle-svg-pupil" cx="101" cy="65" rx="6" ry="5" fill="#ffffff"/>' +
    '</g>' +
    '<g class="fiddle-svg-eye-r">' +
    '  <ellipse cx="304" cy="72" rx="84" ry="52" fill="url(#fiddleFogR)"/>' +
    '  <ellipse cx="302" cy="71" rx="50" ry="14" transform="rotate(-11 302 71)" fill="url(#fiddleCoreR)"/>' +
    '  <ellipse class="fiddle-svg-pupil" cx="298" cy="71" rx="5.2" ry="4.4" fill="#ffffff"/>' +
    '</g>';

  ReapStageController.prototype.stopFiddleEyeTweens = function () {
    var list = this.fiddleEyeTweens;
    if (list && list.length) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] && typeof list[i].kill === 'function') {
          list[i].kill();
        }
      }
    }
    this.fiddleEyeTweens = [];
  };

  ReapStageController.prototype.animateFiddleEyes = function (rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    var g = typeof window !== 'undefined' && window.gsap ? window.gsap : null;
    if (!g || typeof g.to !== 'function') return;
    if (!this.fiddleEyeTweens) this.fiddleEyeTweens = [];
    var eyeL = rootEl.querySelector('.fiddle-svg-eye-l');
    var eyeR = rootEl.querySelector('.fiddle-svg-eye-r');
    var pupils = rootEl.querySelectorAll('.fiddle-svg-pupil');
    if (eyeL) {
      this.fiddleEyeTweens.push(
        g.to(eyeL, {
          scaleX: 1.09,
          scaleY: 1.18,
          opacity: 0.72,
          duration: 1.15,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
          svgOrigin: '98 65',
        })
      );
    }
    if (eyeR) {
      this.fiddleEyeTweens.push(
        g.to(eyeR, {
          scaleX: 1.07,
          scaleY: 1.16,
          opacity: 0.68,
          duration: 1.4,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
          svgOrigin: '302 71',
        })
      );
    }
    for (var pi = 0; pi < pupils.length; pi++) {
      this.fiddleEyeTweens.push(
        g.to(pupils[pi], {
          opacity: 0.65,
          duration: 0.55 + pi * 0.14,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        })
      );
    }
    if (typeof g.timeline === 'function') {
      var miniPairs = rootEl.querySelectorAll('.fiddle-mini-pair');
      for (var mi = 0; mi < miniPairs.length; mi++) {
        var pairEyes = miniPairs[mi].querySelectorAll('.fiddle-mini-eye');
        if (!pairEyes || !pairEyes.length) continue;
        g.set(pairEyes, { scaleY: 1, opacity: 0.96, transformOrigin: '50% 50%' });
        var blinkTl = g.timeline({
          repeat: -1,
          repeatDelay: 0.7 + Math.random() * 1.9,
          delay: Math.random() * 1.2,
        });
        blinkTl.to(pairEyes, { scaleY: 0.03, opacity: 0, duration: 0.08, ease: 'power2.in' });
        blinkTl.to(pairEyes, { scaleY: 1, opacity: 0.96, duration: 0.1, ease: 'power2.out' }, '+=0.09');
        if (mi % 2 === 0) {
          blinkTl.to(pairEyes, { scaleY: 0.03, opacity: 0, duration: 0.08, ease: 'power2.in' }, '+=0.14');
          blinkTl.to(pairEyes, { scaleY: 1, opacity: 0.96, duration: 0.1, ease: 'power2.out' }, '+=0.07');
        }
        this.fiddleEyeTweens.push(blinkTl);
      }
    }
  };

  ReapStageController.prototype.stopFiddleWorldChaos = function () {
    this.stopFiddleEyeTweens();
    var tweens = this.fiddleChaosTweens;
    if (tweens && tweens.length) {
      for (var i = 0; i < tweens.length; i++) {
        if (tweens[i] && typeof tweens[i].kill === 'function') {
          tweens[i].kill();
        }
      }
    }
    this.fiddleChaosTweens = [];
    if (ns.fiddlesticks && typeof ns.fiddlesticks.stopCurseStorm === 'function') {
      ns.fiddlesticks.stopCurseStorm();
    }
    var targets = document.querySelectorAll('.altar-card, .lantern-wrap, .top-bar, .tilt-card, .mist-feed-section');
    var g = typeof window !== 'undefined' && window.gsap ? window.gsap : null;
    for (var j = 0; j < targets.length; j++) {
      if (g && typeof g.set === 'function') {
        g.set(targets[j], { clearProps: 'transform' });
      } else if (targets[j].style) {
        targets[j].style.transform = '';
      }
    }
  };

  ReapStageController.prototype.triggerFiddleWorldChaos = function () {
    var fEyes = document.getElementById('fiddle-altar-eyes');
    var fVig = document.getElementById('fiddle-curse-vignette');
    if (fEyes && fEyes.classList) fEyes.classList.remove('hidden');
    if (fVig && fVig.classList) fVig.classList.remove('hidden');
    if (document.body && document.body.classList) {
      document.body.classList.add('fiddle-self-curse-active');
    }

    this.stopFiddleWorldChaos();
    // Reuse the real Fiddlesticks crowstorm vortex strobe + tattered crows (without scarecrow cutout)
    if (ns.fiddlesticks && typeof ns.fiddlesticks.triggerCurseStorm === 'function') {
      ns.fiddlesticks.triggerCurseStorm();
    }

    var g = typeof window !== 'undefined' && window.gsap ? window.gsap : null;
    if (!g || typeof g.to !== 'function') return;

    var specs = [
      { sel: '.altar-card', x: 18, y: 12, rot: 2.8, dur: 0.09 },
      { sel: '.lantern-wrap', x: 24, y: 10, rot: 14, dur: 0.11 },
      { sel: '.top-bar', x: 12, y: 6, rot: 1.2, dur: 0.1 },
      { sel: '.tilt-card', x: 16, y: 14, rot: 3.6, dur: 0.095 },
      { sel: '.mist-feed-section', x: 14, y: 8, rot: 1.5, dur: 0.12 },
    ];
    this.fiddleChaosTweens = [];
    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var el = document.querySelector(sp.sel);
      if (!el) continue;
      this.fiddleChaosTweens.push(
        g.to(el, {
          x: function () { return (Math.random() - 0.5) * 2 * sp.x; },
          y: function () { return (Math.random() - 0.5) * 2 * sp.y; },
          rotation: function () { return (Math.random() - 0.5) * 2 * sp.rot; },
          duration: sp.dur,
          repeat: -1,
          repeatRefresh: true,
          ease: 'none',
          force3D: true,
        })
      );
    }
    if (fEyes) {
      this.fiddleChaosTweens.push(
        g.fromTo(
          fEyes,
          { scale: 0.72, opacity: 0 },
          { scale: 1.15, opacity: 1, duration: 1.1, ease: 'power3.out' }
        )
      );
    }
  };

  ReapStageController.prototype.startFiddleSelfReap = function (payload) {
    if (!this.overlay || !this.card) return;
    var p = payload || {};
    this.captureFocusIfOpening();
    this.clearAllTimers();
    this.currentReap = p;
    this.phase = 'fiddle_self_reap';
    this.skipLocked = true;
    this.pendingSkipCommit = null;
    this.isKindredHijackActive = false;
    this.clearScreenFx();
    this.syncDoubleCrown(false);

    var target = ns.utils.escapeHtml(p.targetName || 'YOU');
    var bonusSouls = Number(p.bonusSouls) || 1;
    var ess = Number(p.essenceGained) || 0;
    var rewardLine = '+' + bonusSouls + ' SOUL' + (bonusSouls === 1 ? '' : 'S') + (ess > 0 ? ' \u00B7 +' + ess + ' ESSENCE' : '');
    var copyText = String(
      p.receiptText ||
      ('03:33 // ' + (p.targetName || 'YOU') + ' \u2014 SELF-HARVESTED (' + rewardLine + ')')
    );

    this.overlay.className = 'reap-overlay ritual-fiddle_self_reap';
    this.card.className = 'reap-stage-card is-fiddle-self-reap';
    this.card.innerHTML =
      '<div class="fiddle-card-eyes-only" aria-hidden="true">' +
      '  <svg class="fiddle-eyes-svg" viewBox="0 0 400 140">' + FIDDLE_EYES_SVG_INNER + '</svg>' +
      '</div>' +
      '<div class="fiddle-self-card-body">' +
      '  <span class="fiddle-self-stamp">03:33</span>' +
      '  <h2 class="fiddle-self-title">' + target + '</h2>' +
      '  <div class="fiddle-self-rewards">' + ns.utils.escapeHtml(rewardLine) + '</div>' +
      '  <button type="button" id="fiddle-quick-copy-btn" class="fiddle-quick-copy-btn">' +
      '    <span>COPY</span>' +
      '    <span class="fiddle-quick-copy-bar" aria-hidden="true"></span>' +
      '  </button>' +
      '</div>';

    var copyBtn = document.getElementById('fiddle-quick-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var label = copyBtn.querySelector ? copyBtn.querySelector('span') : null;
        var markCopied = function () {
          copyBtn.classList.add('is-copied');
          if (label) label.textContent = 'COPIED';
        };
        if (ns.utils && typeof ns.utils.copyText === 'function') {
          Promise.resolve(ns.utils.copyText(copyText)).then(markCopied).catch(markCopied);
        } else if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(copyText).then(markCopied).catch(markCopied);
        } else {
          markCopied();
        }
      });
    }

    if (this.skipBtn) this.skipBtn.classList.add('hidden');
    if (this.overlay.classList) this.overlay.classList.remove('hidden');
    this.syncBodyStageClasses();
    this.stopFiddleEyeTweens();
    this.animateFiddleEyes(this.card);

    if (ns.audio && typeof ns.audio.playFiddlesticksDemonicLaugh === 'function') {
      ns.audio.playFiddlesticksDemonicLaugh();
    }

    var self = this;
    var triggerCrash = function () {
      if (document.body && document.body.classList) {
        document.body.classList.add('fiddle-crash-glitch');
      }
      var crashTimer = setTimeout(function () {
        self.stopFiddleWorldChaos();
        var eyesEl = document.getElementById('fiddle-altar-eyes');
        var vigEl = document.getElementById('fiddle-curse-vignette');
        var crashEl = document.getElementById('fiddle-crash-screen');
        var returnBtn = document.getElementById('fiddle-crash-return-btn');
        if (eyesEl && eyesEl.classList) eyesEl.classList.add('hidden');
        if (vigEl && vigEl.classList) vigEl.classList.add('hidden');
        if (document.body && document.body.classList) {
          document.body.classList.remove('fiddle-self-curse-active', 'fiddle-crash-glitch');
        }
        self.close();
        if (crashEl && crashEl.classList) {
          crashEl.classList.remove('hidden', 'is-fading-out');
          self.animateFiddleEyes(crashEl);
        }
        if (returnBtn && !returnBtn._fiddleBound) {
          returnBtn._fiddleBound = true;
          returnBtn.addEventListener('click', function () {
            if (crashEl && crashEl._fiddleReturning) return;
            if (crashEl) crashEl._fiddleReturning = true;
            if (ns.audio && typeof ns.audio.playFiddlesticksSpeak === 'function') {
              ns.audio.playFiddlesticksSpeak();
            }
            if (ns.audio && typeof ns.audio.playCrowScatter === 'function') {
              ns.audio.playCrowScatter();
            }
            var g = typeof window !== 'undefined' && window.gsap ? window.gsap : null;
            var cardEl = crashEl ? crashEl.querySelector('.fiddle-destroyed-card') : null;
            var swarmEl = crashEl ? crashEl.querySelector('.fiddle-swarm-eyes') : null;
            var miniEyes = crashEl ? crashEl.querySelectorAll('.fiddle-mini-eye') : [];
            var flickerEl = crashEl ? crashEl.querySelector('.fiddle-crash-flicker') : null;
            var bgEyesEl = crashEl ? crashEl.querySelector('.fiddle-crash-bg-eyes') : null;
            var bgEyeL = crashEl ? crashEl.querySelector('.fiddle-svg-eye-l') : null;
            var bgEyeR = crashEl ? crashEl.querySelector('.fiddle-svg-eye-r') : null;
            var altarCardEl = document.querySelector('.altar-card');
            var bgSvgParts = crashEl
              ? crashEl.querySelectorAll('.fiddle-svg-eye-l, .fiddle-svg-eye-r, .fiddle-svg-pupil, .fiddle-mini-eye')
              : [];
            self.stopFiddleEyeTweens();
            var finishReturn = function () {
              self.stopFiddleEyeTweens();
              if (crashEl) {
                crashEl._fiddleReturning = false;
                if (crashEl.classList) {
                  crashEl.classList.add('hidden');
                  crashEl.classList.remove('is-fading-out');
                }
                if (g && typeof g.set === 'function') {
                  g.set([crashEl, cardEl, swarmEl, flickerEl, bgEyesEl, altarCardEl].filter(Boolean), { clearProps: 'opacity,transform' });
                  if (bgSvgParts && bgSvgParts.length) {
                    g.set(bgSvgParts, { clearProps: 'opacity,transform' });
                  }
                }
              }
            };
            if (g && crashEl && typeof g.timeline === 'function') {
              var outTl = g.timeline({ onComplete: finishReturn });
              // Beat 1 (0.00s): Destroyed card snaps down & watching eye swarm ripple-blinks shut
              if (cardEl) {
                outTl.to(cardEl, { y: 18, scale: 0.86, opacity: 0, duration: 0.28, ease: 'power3.in' }, 0);
              }
              if (miniEyes && miniEyes.length) {
                outTl.to(
                  miniEyes,
                  { scaleY: 0.02, opacity: 0, duration: 0.16, stagger: { each: 0.035, from: 'random' }, ease: 'power2.in' },
                  0
                );
              }
              // Beat 2 (0.14s): Final predatory surge closer with crimson dread flash
              if (flickerEl) {
                outTl.fromTo(flickerEl, { opacity: 0.85 }, { opacity: 0, duration: 0.65, ease: 'power2.out' }, 0.14);
              }
              if (bgEyesEl) {
                g.set(bgEyesEl, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
                outTl.to(bgEyesEl, { scale: 1.32, opacity: 1, duration: 0.52, ease: 'power2.out' }, 0.14);
              }
              // Beat 3 (0.62s): Main eyes narrow into razor-thin glowing slits & dissolve
              if (bgEyeL) {
                outTl.to(bgEyeL, { scaleY: 0.05, scaleX: 1.25, duration: 0.55, ease: 'power3.in', svgOrigin: '98 65' }, 0.62);
              }
              if (bgEyeR) {
                outTl.to(bgEyeR, { scaleY: 0.05, scaleX: 1.25, duration: 0.55, ease: 'power3.in', svgOrigin: '302 71' }, 0.62);
              }
              if (bgEyesEl) {
                outTl.to(bgEyesEl, { opacity: 0, duration: 0.72, ease: 'power2.inOut' }, 0.62);
              }
              // Beat 4 (0.78s -> 1.95s): Pitch-black void dissolves & Sanctum exhales back
              outTl.to(crashEl, { opacity: 0, duration: 1.15, ease: 'power2.inOut' }, 0.78);
              if (altarCardEl) {
                outTl.fromTo(
                  altarCardEl,
                  { scale: 0.985, opacity: 0.7 },
                  { scale: 1, opacity: 1, duration: 0.9, ease: 'power2.out' },
                  0.95
                );
              }
            } else if (crashEl && crashEl.classList) {
              crashEl.classList.add('is-fading-out');
              setTimeout(finishReturn, 1480);
            }
          });
        }
      }, 460);
      self.timers.push(crashTimer);
    };

    var t = setTimeout(triggerCrash, 3600);
    this.timers.push(t);
  };

  ns.ReapStageController = ReapStageController;
})((window.SoulHarvester = window.SoulHarvester || {}));
