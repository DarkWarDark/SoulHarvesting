(function (ns) {
  'use strict';

  var SHARD_CONFIGS = [
    { tx: '-150px', ty: '-95px', rot: '-140deg', delay: '0.46s', size: 14 },
    { tx: '-110px', ty: '85px', rot: '110deg', delay: '0.48s', size: 11 },
    { tx: '145px', ty: '-105px', rot: '165deg', delay: '0.45s', size: 15 },
    { tx: '165px', ty: '70px', rot: '-120deg', delay: '0.49s', size: 12 },
    { tx: '-45px', ty: '-135px', rot: '95deg', delay: '0.47s', size: 10 },
    { tx: '55px', ty: '120px', rot: '-95deg', delay: '0.5s', size: 13 },
    { tx: '-185px', ty: '-15px', rot: '200deg', delay: '0.48s', size: 9 },
    { tx: '190px', ty: '-22px', rot: '-190deg', delay: '0.46s', size: 10 },
    { tx: '-80px', ty: '-40px', rot: '75deg', delay: '0.51s', size: 8 },
    { tx: '95px', ty: '35px', rot: '-75deg', delay: '0.52s', size: 9 },
    { tx: '-15px', ty: '115px', rot: '135deg', delay: '0.47s', size: 11 },
    { tx: '25px', ty: '-115px', rot: '-155deg', delay: '0.49s', size: 12 },
  ];

  var SPAM_PINGS = [
    { x: '-38%', y: '-34%', delay: '0.05s' },
    { x: '36%', y: '-38%', delay: '0.14s' },
    { x: '-44%', y: '18%', delay: '0.22s' },
    { x: '42%', y: '22%', delay: '0.3s' },
    { x: '4%', y: '-46%', delay: '0.38s' },
  ];

  function ReapStageController(callbacks) {
    this.overlay = document.getElementById('reap-overlay');
    this.backdrop = document.getElementById('reap-backdrop');
    this.card = document.getElementById('reap-stage-card');
    this.doubleCrownEl = document.getElementById('viego-double-crown');
    this.callbacks = callbacks || {};
    this.phase = 'idle';
    this.timerId = null;
    this.kalistaFadeTimerId = null;
    this.kalistaTailTimerId = null;
    this.karthusFadeTimerId = null;
    this.countdownId = null;
    this.currentReap = null;
    this.currentShield = null;

    var self = this;
    if (this.backdrop) {
      this.backdrop.addEventListener('click', function () {
        if (self.isDismissable()) {
          self.close();
        }
      });
    }
  }

  ReapStageController.prototype.isOpen = function () {
    return this.phase !== 'idle';
  };

  /** Calm, Soul-Shield, and Self-Reap screens can be dismissed; the ritual animation cannot. */
  ReapStageController.prototype.isDismissable = function () {
    return this.phase === 'calm' || this.phase === 'shielded' || this.phase === 'self_reap';
  };

  ReapStageController.prototype.syncDoubleCrown = function (show) {
    if (!this.doubleCrownEl) return;
    if (show) {
      this.doubleCrownEl.classList.remove('hidden', 'crown-placed');
      void this.doubleCrownEl.offsetWidth;
      this.doubleCrownEl.classList.add('crown-placed');
    } else {
      this.doubleCrownEl.classList.remove('crown-placed');
      this.doubleCrownEl.classList.add('hidden');
    }
  };

  ReapStageController.prototype.clearCountdown = function () {
    if (this.countdownId) {
      clearInterval(this.countdownId);
      this.countdownId = null;
    }
  };

  /**
   * Show the "Soul Shielded / Already Sealed" screen with a live countdown
   * instead of re-running a ritual.
   * shieldData: { status, ritual, quip }
   */
  ReapStageController.prototype.showShielded = function (shieldData) {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearCountdown();

    this.currentReap = null;
    this.currentShield = shieldData;
    this.phase = 'shielded';
    this.syncDoubleCrown(false);
    this.renderShielded();
    this.overlay.classList.remove('hidden');

    var self = this;
    this.countdownId = setInterval(function () {
      self.tickShieldCountdown();
    }, 1000);
  };

  /**
   * Easter Egg: White-dark monochrome popup when a signed-in user tries to reap themselves.
   * data: { riotId, quip }
   */
  ReapStageController.prototype.showSelfReap = function (data) {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearKalistaTimers();
    this.clearCountdown();

    this.currentReap = null;
    this.currentShield = null;
    this.phase = 'self_reap';
    this.syncDoubleCrown(false);

    var self = this;
    var safeName = ns.escapeHtml((data && data.riotId) || 'Your Own Soul');
    var safeQuip = ns.escapeHtml(
      (data && data.quip) || 'The Black Mist stares back. You cannot seal your own soul.'
    );

    this.overlay.className = 'reap-overlay phase-self_reap';
    this.overlay.style.setProperty('--ritual-accent', '#f8fafc');
    this.overlay.setAttribute('aria-label', 'You cannot reap yourself');
    this.card.className = 'reap-stage-card self-reap-card';

    this.card.innerHTML =
      '<div class="self-reap-emblem" aria-hidden="true">' +
      '  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '    <circle cx="12" cy="12" r="9"/>' +
      '    <path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/>' +
      '  </svg>' +
      '</div>' +
      '<div class="self-reap-badge">MIRROR WARD &middot; SELF-HARVEST DENIED</div>' +
      '<h2 class="self-reap-title">You Cannot Reap Yourself</h2>' +
      '<div class="self-reap-id">' + safeName + '</div>' +
      '<p class="self-reap-quip">&ldquo;' + safeQuip + '&rdquo;</p>' +
      '<p class="self-reap-sub">Your hourly harvest quota was <strong>not</strong> spent.</p>' +
      '<div class="self-reap-actions">' +
      '  <button type="button" id="self-reap-pick-other" class="self-reap-btn-primary">Fair Enough</button>' +
      '  <button type="button" id="self-reap-close-btn" class="self-reap-btn-ghost">Return to Sanctum</button>' +
      '</div>';

    this.overlay.classList.remove('hidden');

    var fairBtn = document.getElementById('self-reap-pick-other');
    var closeBtn = document.getElementById('self-reap-close-btn');
    if (fairBtn) {
      fairBtn.focus();
      fairBtn.addEventListener('click', function () {
        self.close();
        if (self.callbacks.onReapAnother) self.callbacks.onReapAnother();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        self.close();
      });
    }
  };

  ReapStageController.prototype.getShieldRemainingMs = function () {
    if (!this.currentShield) return 0;
    return Math.max(0, this.currentShield.status.record.shieldUntil - Date.now());
  };

  ReapStageController.prototype.tickShieldCountdown = function () {
    if (this.phase !== 'shielded') return;
    var remaining = this.getShieldRemainingMs();
    var timerEl = this.card.querySelector('[data-shield-countdown]');
    var barEl = this.card.querySelector('[data-shield-bar]');

    if (timerEl) timerEl.textContent = ns.formatCountdown(remaining);
    if (barEl) barEl.style.width = this.getShieldPct(remaining).toFixed(2) + '%';

    if (remaining <= 0) {
      this.clearCountdown();
      this.renderShielded();
    }
  };

  ReapStageController.prototype.getShieldPct = function (remaining) {
    var rec = this.currentShield.status.record;
    var startTs =
      rec.shieldType === 'kalista' && typeof rec.protectedAt === 'number'
        ? rec.protectedAt
        : rec.reapedAt;
    var windowMs = Math.max(1, rec.shieldUntil - startTs);
    return Math.min(100, Math.max(0, (remaining / windowMs) * 100));
  };

  /**
   * Rare 1% Boss Encounter: Karthus's Requiem locks a vertical sky-beam onto the target
   * and detonates for a Multiple Harvest (+3 Souls), then transitions to the calm-down screen.
   */
  ReapStageController.prototype.startKarthusRequiem = function (reapData) {
    var self = this;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearKalistaTimers();
    this.clearCountdown();

    var karthusCfg = ns.KARTHUS_EVENT || {
      accent: '#16804a',
      durationMs: 5200,
      bonusSouls: 3,
      headline: 'MARKED BY REQUIEM',
      verdict: 'REQUIEM DETONATED +3 SOULS',
      ritualNotes: ['The Deathsinger channels Requiem across the Shadow Isles...'],
      calmQuotes: ['The Deathsinger answered your tilt with a triple harvest (+3 Souls).'],
    };

    var notes = karthusCfg.ritualNotes || [];
    var calms = karthusCfg.calmQuotes || [];
    var pickedNote = notes[Math.floor(Math.random() * notes.length)] || 'Channeling Requiem...';
    var pickedCalm = calms[Math.floor(Math.random() * calms.length)] || 'Requiem detonated (+3 Souls).';

    var karthusRitual = {
      id: 'karthus_requiem',
      name: 'Requiem',
      shortLabel: 'Requiem',
      accent: karthusCfg.accent || '#16804a',
      verdict: karthusCfg.verdict || 'REQUIEM DETONATED +3 SOULS',
      calmQuote: pickedCalm,
      durationMs: karthusCfg.durationMs || 5200,
    };

    this.currentShield = null;
    this.currentReap = Object.assign({}, reapData, {
      ritual: karthusRitual,
      ritualNote: pickedNote,
      verdict: karthusRitual.verdict,
      calmQuote: pickedCalm,
      karthusBonusSouls: reapData.bonusSouls || karthusCfg.bonusSouls || 3,
    });
    this.phase = 'karthus_requiem';
    this.syncDoubleCrown(false);

    var safeName = ns.escapeHtml(reapData.targetName);
    var safeOffense = reapData.offense ? ns.escapeHtml(reapData.offense) : '';
    var crimeHtml = safeOffense ? '<div class="plate-offense">Crime: ' + safeOffense + '</div>' : '';

    var requiemIcon =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 2v20"/><path d="M5 12h14"/><circle cx="12" cy="12" r="5"/>' +
      '</svg>';

    this.overlay.className = 'reap-overlay ritual-karthus_requiem phase-ritual';
    this.overlay.style.setProperty('--ritual-accent', karthusRitual.accent);
    this.overlay.setAttribute('aria-label', "Karthus's Requiem detonates for +3 Souls");
    this.card.className = 'reap-stage-card stage-impact-karthus';

    this.card.innerHTML =
      '<div class="fx-layer fx-karthus-stage" aria-hidden="true">' +
      '  <div class="karthus-beam-core"></div>' +
      '  <div class="karthus-detonation-ring"></div>' +
      '  <div class="karthus-requiem-banner">MARKED BY REQUIEM +3 SOULS</div>' +
      '</div>' +
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + requiemIcon + '<span>RARE ENCOUNTER — KARTHUS</span></div>' +
      '  <div class="plate-name-wrap">' +
      '    <h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml +
      '  </div>' +
      '</div>' +
      '<div class="ritual-progress">' +
      '  <span class="progress-label">' + ns.escapeHtml(pickedNote) + '</span>' +
      '  <div class="progress-track"><span class="progress-fill" style="animation-duration:' + karthusRitual.durationMs + 'ms"></span></div>' +
      '</div>';

    this.overlay.classList.remove('hidden');
    void this.overlay.offsetWidth;
    if (document.body) {
      document.body.classList.add('karthus-intervening');
    }

    requestAnimationFrame(function () {
      if (self.phase === 'karthus_requiem') {
        self.overlay.classList.add('karthus-apparition-active');
      }
    });

    var durationMs = karthusRitual.durationMs;
    this.timerId = setTimeout(function () {
      self.timerId = null;
      if (self.phase === 'karthus_requiem') {
        self.phase = 'calm';
        self.render();
      }
    }, durationMs);
  };

  /**
   * Rare Boss Encounter: Viego's Sovereign's Domination sweeps the Sanctum in black-emerald
   * Ruination mist, possesses the target's soul, and activates persistent Ruined King Mode
   * (10% Double Souls + Exclusive Event Lock) until 14/14 or the clock hour resets.
   */
  ReapStageController.prototype.startViegoDomination = function (reapData) {
    var self = this;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearKalistaTimers();
    this.clearCountdown();

    var viegoCfg = ns.VIEGO_EVENT || {
      accent: '#0d6b54',
      durationMs: 6350,
      explosionDelayMs: 1850,
      headline: 'SOVEREIGN\u2019S DOMINATION',
      verdict: 'POSSESSED BY THE RUINED KING',
      ritualNotes: ['Waves of Black Mist surge inward from every edge of the Sanctum...'],
      calmQuotes: ['The Ruined King now rules your Sanctum until 14/14 or the hour resets.'],
    };

    var notes = viegoCfg.ritualNotes || [];
    var calms = viegoCfg.calmQuotes || [];
    var pickedNote = notes[Math.floor(Math.random() * notes.length)] || 'Waves of Black Mist surge inward from all sides...';
    var pickedCalm = calms[Math.floor(Math.random() * calms.length)] || 'Ruined King Mode is now active.';

    var viegoRitual = {
      id: 'viego_domination',
      name: 'Sovereign\u2019s Domination',
      shortLabel: 'Ruination',
      accent: viegoCfg.accent || '#0d6b54',
      verdict: viegoCfg.verdict || 'POSSESSED BY THE RUINED KING',
      calmQuote: pickedCalm,
      durationMs: viegoCfg.durationMs || 6350,
    };

    this.currentShield = null;
    this.currentReap = Object.assign({}, reapData, {
      ritual: viegoRitual,
      ritualNote: pickedNote,
      verdict: viegoRitual.verdict,
      calmQuote: pickedCalm,
      viegoTriggered: true,
    });
    this.phase = 'viego_domination';
    this.syncDoubleCrown(false);

    var safeName = ns.escapeHtml(reapData.targetName);
    var safeOffense = reapData.offense ? ns.escapeHtml(reapData.offense) : '';
    var crimeHtml = safeOffense ? '<div class="plate-offense">Crime: ' + safeOffense + '</div>' : '';
    var crownIcon = ns.getRitualIconSvg ? ns.getRitualIconSvg('viego_domination', 20) : '';

    this.overlay.className = 'reap-overlay ritual-viego_domination phase-ritual';
    this.overlay.style.setProperty('--ritual-accent', viegoRitual.accent);
    this.overlay.setAttribute('aria-label', "Viego's Sovereign's Domination claims the Sanctum");
    this.card.className = 'reap-stage-card stage-impact-viego';

    this.card.innerHTML =
      '<div class="fx-layer fx-viego-stage" aria-hidden="true">' +
      '  <div class="viego-card-blast-flash"></div>' +
      '  <svg class="fx-svg" viewBox="0 0 600 360">' +
      '    <defs>' +
      '      <linearGradient id="viegoCrownGrad" x1="50%" y1="0%" x2="50%" y2="100%">' +
      '        <stop offset="0%" stop-color="#9be8d2"/>' +
      '        <stop offset="48%" stop-color="#117a60"/>' +
      '        <stop offset="100%" stop-color="#041918"/>' +
      '      </linearGradient>' +
      '      <radialGradient id="viegoPossessGlow" cx="50%" cy="50%" r="50%">' +
      '        <stop offset="0%" stop-color="#72d9bc" stop-opacity="0.72"/>' +
      '        <stop offset="40%" stop-color="#0d6b54" stop-opacity="0.38"/>' +
      '        <stop offset="76%" stop-color="#041819" stop-opacity="0.22"/>' +
      '        <stop offset="100%" stop-color="#010406" stop-opacity="0"/>' +
      '      </radialGradient>' +
      '      <linearGradient id="viegoCardThreadL" x1="0%" y1="50%" x2="100%" y2="50%">' +
      '        <stop offset="0%" stop-color="#062822" stop-opacity="0"/>' +
      '        <stop offset="55%" stop-color="#117a60" stop-opacity="0.88"/>' +
      '        <stop offset="100%" stop-color="#6be8c4" stop-opacity="0.95"/>' +
      '      </linearGradient>' +
      '      <linearGradient id="viegoCardThreadR" x1="100%" y1="50%" x2="0%" y2="50%">' +
      '        <stop offset="0%" stop-color="#062822" stop-opacity="0"/>' +
      '        <stop offset="55%" stop-color="#117a60" stop-opacity="0.88"/>' +
      '        <stop offset="100%" stop-color="#6be8c4" stop-opacity="0.95"/>' +
      '      </linearGradient>' +
      '    </defs>' +
      '    <!-- Sleek dark Black Mist threads converging into the center crown -->' +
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
      '</div>' +
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + crownIcon + '<span>RARE ENCOUNTER &mdash; VIEGO</span></div>' +
      '  <div class="plate-name-wrap viego-possess-name">' +
      '    <h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml +
      '  </div>' +
      '</div>' +
      '<div class="ritual-progress">' +
      '  <span class="progress-label">' + ns.escapeHtml(pickedNote) + '</span>' +
      '  <div class="progress-track"><span class="progress-fill" style="animation-duration:' + viegoRitual.durationMs + 'ms"></span></div>' +
      '</div>';

    this.overlay.classList.remove('hidden');
    void this.overlay.offsetWidth;
    if (document.body) {
      document.body.classList.add('viego-intervening');
    }

    requestAnimationFrame(function () {
      if (self.phase === 'viego_domination') {
        self.overlay.classList.add('viego-apparition-active');
      }
    });

    // Trigger canvas Ruination Explosion at 1.85s right when all 10 mist waves merge at center
    var blastDelayMs = viegoCfg.explosionDelayMs || 1850;
    this.viegoBlastTimerId = setTimeout(function () {
      self.viegoBlastTimerId = null;
      if (self.phase === 'viego_domination' && self.callbacks.onViegoExplosion) {
        self.callbacks.onViegoExplosion();
      }
    }, blastDelayMs);

    var durationMs = viegoRitual.durationMs;
    this.timerId = setTimeout(function () {
      self.timerId = null;
      if (self.phase === 'viego_domination') {
        self.phase = 'calm';
        if (document.body) {
          document.body.classList.remove('viego-intervening');
        }
        self.render();
      }
    }, durationMs);
  };

  /**
   * Rare 1% Boss Intervention: Kalista's Fate's Call pulls the soul out of the
   * lantern into 12 hours of spectral Oathsworn protection, then displays the
   * Kalista shielded screen.
   */
  ReapStageController.prototype.clearKalistaTimers = function () {
    if (this.kalistaFadeTimerId) {
      clearTimeout(this.kalistaFadeTimerId);
      this.kalistaFadeTimerId = null;
    }
    if (this.kalistaTailTimerId) {
      clearTimeout(this.kalistaTailTimerId);
      this.kalistaTailTimerId = null;
    }
    if (this.karthusFadeTimerId) {
      clearTimeout(this.karthusFadeTimerId);
      this.karthusFadeTimerId = null;
    }
    if (this.viegoBlastTimerId) {
      clearTimeout(this.viegoBlastTimerId);
      this.viegoBlastTimerId = null;
    }
    if (document.body) {
      document.body.classList.remove('kalista-intervening');
      document.body.classList.remove('karthus-intervening');
      document.body.classList.remove('viego-intervening');
    }
  };

  ReapStageController.prototype.startKalistaSave = function (saveData) {
    var self = this;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearKalistaTimers();
    this.clearCountdown();

    var kalistaCfg = ns.KALISTA_EVENT || {
      accent: '#17c3d1',
      durationMs: 3900,
      headline: 'Reaping prevented by Kalista',
      quips: ['Kalista pulled this Oathsworn soul beyond your reach for 12 hours.'],
    };

    this.currentReap = null;
    this.currentShield = saveData;
    this.phase = 'kalista_save';
    this.syncDoubleCrown(false);

    var rec = saveData.status.record;
    var safeName = ns.escapeHtml(rec.riotId);
    var safeOffense = saveData.offense ? ns.escapeHtml(saveData.offense) : '';
    var crimeHtml = safeOffense ? '<div class="plate-offense">Attempted Crime: ' + safeOffense + '</div>' : '';

    var spearIcon =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M5 19 19 5"/><path d="M13 5h6v6"/><path d="M9 15 5 19"/><path d="M14 10 19 5"/>' +
      '</svg>';

    this.overlay.className = 'reap-overlay ritual-kalista_save phase-ritual';
    this.overlay.style.setProperty('--ritual-accent', kalistaCfg.accent || '#00e5c3');
    this.overlay.setAttribute('aria-label', "Kalista's Fate's Call prevented this reaping");
    this.card.className = 'reap-stage-card stage-impact-kalista';

    this.card.innerHTML =
      '<div class="fx-layer fx-kalista-stage" aria-hidden="true">' +
      '  <div class="kalista-side-mist left"></div>' +
      '  <div class="kalista-side-mist right"></div>' +
      '  <div class="kalista-side-mist left secondary"></div>' +
      '  <div class="kalista-side-mist right secondary"></div>' +
      '  <svg class="fx-svg" viewBox="0 0 600 360">' +
      '    <defs>' +
      '      <radialGradient id="kalistaImpactGrad" cx="50%" cy="50%" r="50%">' +
      '        <stop offset="0%" stop-color="#ecfeff" stop-opacity="0.95"/>' +
      '        <stop offset="32%" stop-color="#17c3d1" stop-opacity="0.65"/>' +
      '        <stop offset="72%" stop-color="#0891b2" stop-opacity="0.22"/>' +
      '        <stop offset="100%" stop-color="#042630" stop-opacity="0"/>' +
      '      </radialGradient>' +
      '      <linearGradient id="kalistaSpearGrad" x1="0%" y1="100%" x2="100%" y2="0%">' +
      '        <stop offset="0%" stop-color="#0891b2"/>' +
      '        <stop offset="55%" stop-color="#17c3d1"/>' +
      '        <stop offset="100%" stop-color="#ecfeff"/>' +
      '      </linearGradient>' +
      '      <linearGradient id="kalistaChannelLeft" x1="0%" y1="50%" x2="100%" y2="50%">' +
      '        <stop offset="0%" stop-color="#17c3d1" stop-opacity="0"/>' +
      '        <stop offset="55%" stop-color="#17c3d1" stop-opacity="0.85"/>' +
      '        <stop offset="100%" stop-color="#ecfeff" stop-opacity="1"/>' +
      '      </linearGradient>' +
      '      <linearGradient id="kalistaChannelRight" x1="100%" y1="50%" x2="0%" y2="50%">' +
      '        <stop offset="0%" stop-color="#17c3d1" stop-opacity="0"/>' +
      '        <stop offset="55%" stop-color="#17c3d1" stop-opacity="0.85"/>' +
      '        <stop offset="100%" stop-color="#ecfeff" stop-opacity="1"/>' +
      '      </linearGradient>' +
      '    </defs>' +
      '    <!-- Channeling mist tendrils rushing in from left & right into the center -->' +
      '    <path d="M-20 115 Q120 140 300 180" class="kalista-channel-tendril from-left t1"/>' +
      '    <path d="M-20 180 Q140 165 300 180" class="kalista-channel-tendril from-left t2"/>' +
      '    <path d="M-20 250 Q125 220 300 180" class="kalista-channel-tendril from-left t3"/>' +
      '    <path d="M620 115 Q480 140 300 180" class="kalista-channel-tendril from-right t1"/>' +
      '    <path d="M620 180 Q460 195 300 180" class="kalista-channel-tendril from-right t2"/>' +
      '    <path d="M620 250 Q475 220 300 180" class="kalista-channel-tendril from-right t3"/>' +
      '    <!-- Center protection impact dome -->' +
      '    <circle cx="300" cy="180" r="145" fill="url(#kalistaImpactGrad)" class="kalista-impact-glow"/>' +
      '    <circle cx="300" cy="180" r="96" class="kalista-protection-dome"/>' +
      '    <!-- Black Spear thrust -->' +
      '    <g class="kalista-black-spear">' +
      '      <line x1="70" y1="310" x2="515" y2="55" stroke="url(#kalistaSpearGrad)" stroke-width="6" stroke-linecap="round"/>' +
      '      <polygon points="535,44 486,52 507,84" fill="#ccfbf1"/>' +
      '    </g>' +
      '  </svg>' +
      '  <div class="kalista-shockwave"></div>' +
      '  <div class="kalista-fate-banner">FATE&rsquo;S CALL — OATHSWORN SAVED</div>' +
      '</div>' +
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + spearIcon + '<span>RARE INTERVENTION — KALISTA</span></div>' +
      '  <div class="plate-name-wrap kalista-yank">' +
      '    <h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml +
      '  </div>' +
      '</div>' +
      '<div class="ritual-progress">' +
      '  <span class="progress-label">Kalista&rsquo;s Fate&rsquo;s Call yanks their soul into spectral safety...</span>' +
      '  <div class="progress-track"><span class="progress-fill" style="animation-duration:' + (kalistaCfg.durationMs || 2800) + 'ms"></span></div>' +
      '</div>';

    this.overlay.classList.remove('hidden');
    // Force layout flush so the lunge-in transition from the right always plays cleanly
    void this.overlay.offsetWidth;
    if (document.body) {
      document.body.classList.add('kalista-intervening');
    }

    // Trigger smooth Kalista right-side lunge & full-page mist surge on next frame
    requestAnimationFrame(function () {
      if (self.phase === 'kalista_save') {
        self.overlay.classList.add('kalista-apparition-active');
      }
    });

    var durationMs = kalistaCfg.durationMs || 3900;
    this.timerId = setTimeout(function () {
      self.timerId = null;
      self.showShielded(saveData);
      // Let remaining full-page mist particles finish drifting cleanly before lowering canvas z-index
      self.kalistaTailTimerId = setTimeout(function () {
        self.kalistaTailTimerId = null;
        if (document.body) {
          document.body.classList.remove('kalista-intervening');
        }
      }, 1200);
    }, durationMs);
  };

  ReapStageController.prototype.renderShielded = function () {
    var self = this;
    var data = this.currentShield;
    if (!data) return;

    var rec = data.status.record;
    var remaining = this.getShieldRemainingMs();
    var expired = remaining <= 0;
    var isKalista = Boolean(rec.shieldType === 'kalista' || rec.protectedBy === 'kalista');
    var kalistaCfg = ns.KALISTA_EVENT || {
      accent: '#00e5c3',
      protectionHours: 12,
      headline: 'Reaping prevented by Kalista',
    };
    var ritual = data.ritual;
    var safeName = ns.escapeHtml(rec.riotId);
    var reapsLabel = rec.reapCount === 0 ? '0 times' : rec.reapCount === 1 ? 'once' : rec.reapCount + ' times';
    var claimedByText = '';
    if (!isKalista && rec.lastReaperRiotId) {
      var bySelf = data.viewerKey && rec.lastReaperKey && data.viewerKey === rec.lastReaperKey;
      claimedByText = bySelf
        ? ' &middot; last sealed by <strong>you</strong>'
        : ' &middot; last sealed by <strong>' + ns.escapeHtml(rec.lastReaperRiotId) + '</strong>';
    }
    var crimeHtml = rec.lastCrime
      ? '<div class="plate-offense">Transgression: ' + ns.escapeHtml(rec.lastCrime) + '</div>'
      : '';

    this.overlay.className =
      'reap-overlay phase-shielded' +
      (isKalista && !expired ? ' kalista-shielded' : '') +
      (expired ? ' shield-broken' : '');
    this.overlay.style.setProperty(
      '--ritual-accent',
      expired ? ritual.accent : isKalista ? kalistaCfg.accent || '#00e5c3' : '#a78bfa'
    );
    this.overlay.setAttribute(
      'aria-label',
      expired
        ? 'Spectral ward shattered'
        : isKalista
          ? 'Reaping prevented by Kalista'
          : 'Soul warded by the mist'
    );
    this.card.className =
      'reap-stage-card shield-card' +
      (isKalista && !expired ? ' kalista-shield-card' : '') +
      (expired ? '' : ' shield-bounce');

    var shieldIcon = isKalista && !expired
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5"/><path d="M13 5h6v6"/><path d="M9 15 5 19"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
        (expired ? '<path d="m9 12 2 2 4-4"/>' : '<rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>') +
        '</svg>';

    var bodyHtml;
    if (expired) {
      bodyHtml =
        '<div class="calm-panel">' +
        '  <p class="calm-quote">The spectral ward crumbles to ash. Their soul is yours for the taking.</p>' +
        '  <p class="calm-sub">Claimed <strong>' + reapsLabel + '</strong> before &middot; <strong>' + ns.escapeHtml(ritual.name) + '</strong> stands ready.</p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="shield-reap-now" class="btn-primary">' + ns.getRitualIconSvg(ritual.id, 16) + '<span>Harvest Now</span></button>' +
        '    <button type="button" id="shield-return-btn" class="btn-ghost">Return to Sanctum</button>' +
        '  </div>' +
        (rec.region ? '<div class="share-actions">' + ns.opggButtonHtml(rec.region, rec.riotId, 'share-btn opgg-btn') + '</div>' : '') +
        '</div>';
    } else {
      var kalistaBannerHtml = isKalista
        ? '<div class="kalista-prevented-banner">' +
          '  <span class="kalista-prevented-badge">FATE&rsquo;S CALL — ' + (kalistaCfg.protectionHours || 12) + 'H PROTECTION</span>' +
          '  <h3 class="kalista-prevented-title">' + ns.escapeHtml(kalistaCfg.headline || 'Reaping prevented by Kalista') + '</h3>' +
          '</div>'
        : '';
      var timerLabel = isKalista
        ? 'Kalista\u2019s Oathsworn ward fades in'
        : 'The mist releases this soul in';
      var subText = isKalista
        ? 'Saved by <strong>Kalista&rsquo;s Fate&rsquo;s Call</strong> &middot; your hourly reap quota was <strong>not</strong> spent.'
        : 'Claimed <strong>' + reapsLabel + '</strong>' + claimedByText + ' &middot; the lantern holds this spirit fast until the ward fades.';

      var kalistaShareHtml = '';
      if (isKalista) {
        var kalistaRegionMeta = rec.region && ns.getRegion ? ns.getRegion(rec.region) : null;
        var kalistaRegionTag = kalistaRegionMeta ? ' [' + kalistaRegionMeta.label + ']' : '';
        var kalistaCrime = data.offense || rec.lastCrime || 'Unspoken transgression';
        this.currentReap = {
          targetName: rec.riotId,
          offense: kalistaCrime,
          ritual: {
            id: 'kalista_save',
            name: "Fate's Call",
            shortLabel: "Fate's Call",
            accent: kalistaCfg.accent || '#17c3d1',
            verdict: 'REAPING PREVENTED BY KALISTA',
            calmQuote: data.quip,
          },
          verdict: 'REAPING PREVENTED BY KALISTA',
          calmQuote: data.quip,
          tilt: ns.getTiltMeta ? ns.getTiltMeta(8) : { level: 8, label: 'Feral', tier: 'high' },
          region: rec.region || null,
          timestamp: rec.protectedAt || Date.now(),
          receiptText:
            'Kalista intervened with Fate\u2019s Call and saved ' +
            rec.riotId +
            kalistaRegionTag +
            ' (12h Oathsworn Ward) \u2014 ' +
            (ns.SITE_URL || 'https://soulharvesting.pages.dev'),
        };
        kalistaShareHtml = this.buildShareActionsHtml();
      } else {
        this.currentReap = null;
      }

      bodyHtml =
        kalistaBannerHtml +
        '<div class="shield-timer-block" role="timer" aria-live="off">' +
        '  <span class="shield-timer-label">' + timerLabel + '</span>' +
        '  <span class="shield-timer" data-shield-countdown>' + ns.formatCountdown(remaining) + '</span>' +
        '  <div class="shield-bar"><span data-shield-bar style="width:' + this.getShieldPct(remaining).toFixed(2) + '%"></span></div>' +
        '</div>' +
        '<div class="calm-panel">' +
        '  <p class="calm-quote">' + ns.escapeHtml(data.quip) + '</p>' +
        '  <p class="calm-sub">' + subText + '</p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="shield-pick-another" class="btn-primary">' +
        '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>' +
        '      <span>Claim Another Soul</span>' +
        '    </button>' +
        '    <button type="button" id="shield-return-btn" class="btn-ghost">Return to Sanctum</button>' +
        '  </div>' +
        (isKalista
          ? kalistaShareHtml
          : rec.region
            ? '<div class="share-actions">' + ns.opggButtonHtml(rec.region, rec.riotId, 'share-btn opgg-btn') + '</div>'
            : '') +
        '</div>';
    }

    var eyebrowLabel = expired
      ? 'THE WARD SHATTERS'
      : isKalista
        ? 'REAPING PREVENTED BY KALISTA'
        : 'SOUL WARDED &middot; ALREADY SEALED';

    this.card.innerHTML =
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + shieldIcon +
      '    <span>' + eyebrowLabel + '</span>' +
      '  </div>' +
      '  <div class="plate-name-wrap settled">' +
      '    <h2 class="plate-summoner">' + safeName + '</h2>' + crimeHtml +
      '  </div>' +
      '</div>' +
      bodyHtml;

    var returnBtn = document.getElementById('shield-return-btn');
    var anotherBtn = document.getElementById('shield-pick-another');
    var reapNowBtn = document.getElementById('shield-reap-now');

    if (returnBtn) {
      returnBtn.addEventListener('click', function () {
        self.close();
      });
    }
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
    if (isKalista && !expired && this.currentReap) {
      this.bindCopyReceipt();
    }
  };

  ReapStageController.prototype.start = function (reapData) {
    var self = this;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearCountdown();
    this.currentShield = null;

    this.currentReap = Object.assign(
      {},
      reapData,
      ns.pickRitualCopy ? ns.pickRitualCopy(reapData.ritual) : {}
    );
    this.phase = 'ritual';
    this.render();
    this.overlay.classList.remove('hidden');

    this.timerId = setTimeout(function () {
      self.phase = 'calm';
      ns.audio.playCalmExhale();
      self.render();
    }, reapData.ritual.durationMs);
  };

  ReapStageController.prototype.close = function () {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearKalistaTimers();
    this.clearCountdown();
    this.phase = 'idle';
    this.currentReap = null;
    this.currentShield = null;
    this.syncDoubleCrown(false);
    if (document.body) {
      document.body.classList.remove('kalista-intervening');
    }
    this.overlay.classList.remove(
      'kalista-apparition-active',
      'kalista-apparition-fade',
      'karthus-apparition-active',
      'karthus-apparition-fade',
      'viego-apparition-active'
    );
    this.overlay.classList.add('hidden');
    this.card.innerHTML = '';
    if (this.callbacks.onClose) {
      this.callbacks.onClose();
    }
  };

  ReapStageController.prototype.buildFxHtml = function (ritualId) {
    if (ritualId === 'lantern') {
      return (
        '<div class="fx-layer fx-lantern-stage" aria-hidden="true">' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <radialGradient id="stageOrbGrad" cx="50%" cy="50%" r="50%">' +
        '        <stop offset="0%" stop-color="#ffffff"/>' +
        '        <stop offset="45%" stop-color="#2de2b3"/>' +
        '        <stop offset="100%" stop-color="#2de2b3" stop-opacity="0"/>' +
        '      </radialGradient>' +
        '    </defs>' +
        '    <g class="chain-group">' +
        '      <line x1="-20" y1="20" x2="225" y2="180" class="chain-core chain-1"/>' +
        '      <line x1="-20" y1="20" x2="225" y2="180" class="chain-links chain-1"/>' +
        '      <line x1="620" y1="20" x2="375" y2="180" class="chain-core chain-2"/>' +
        '      <line x1="620" y1="20" x2="375" y2="180" class="chain-links chain-2"/>' +
        '      <line x1="-20" y1="340" x2="225" y2="215" class="chain-core chain-3"/>' +
        '      <line x1="-20" y1="340" x2="225" y2="215" class="chain-links chain-3"/>' +
        '      <line x1="620" y1="340" x2="375" y2="215" class="chain-core chain-4"/>' +
        '      <line x1="620" y1="340" x2="375" y2="215" class="chain-links chain-4"/>' +
        '    </g>' +
        '    <g transform="translate(262, 18)">' +
        '      <g class="mini-prison-lantern">' +
        '        <path d="M38 4L52 20L64 28H12L24 20L38 4Z" fill="#0f1d22" stroke="#2de2b3" stroke-width="2"/>' +
        '        <path d="M14 28L6 62L14 96H62L70 62L62 28H14Z" fill="#041216" fill-opacity="0.92" stroke="#2de2b3" stroke-width="2"/>' +
        '        <circle cx="38" cy="62" r="24" fill="url(#stageOrbGrad)" class="lantern-prison-core"/>' +
        '        <path d="M18 28C10 50 10 74 18 96" stroke="#233a42" stroke-width="4" fill="none"/>' +
        '        <path d="M58 28C66 50 66 74 58 96" stroke="#233a42" stroke-width="4" fill="none"/>' +
        '        <path d="M10 96H66L54 110H22L10 96Z" fill="#0f1d22" stroke="#2de2b3" stroke-width="1.8"/>' +
        '      </g>' +
        '    </g>' +
        '  </svg>' +
        '  <div class="extracted-soul-orb"></div>' +
        '  <div class="lantern-seal-ring"></div>' +
        '</div>'
      );
    }

    if (ritualId === 'shatter') {
      var shardsHtml = SHARD_CONFIGS.map(function (s) {
        return (
          '<span class="shatter-shard" style="--tx:' + s.tx + ';--ty:' + s.ty + ';--rot:' + s.rot + ';--delay:' + s.delay + ';--size:' + s.size + 'px"></span>'
        );
      }).join('');

      return (
        '<div class="fx-layer fx-shatter-stage" aria-hidden="true">' +
        '  <div class="slash-fracture-line"></div>' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <linearGradient id="crimsonBlade" x1="0%" y1="100%" x2="100%" y2="0%">' +
        '        <stop offset="0%" stop-color="#991b1b"/>' +
        '        <stop offset="55%" stop-color="#ef4444"/>' +
        '        <stop offset="100%" stop-color="#fee2e2"/>' +
        '      </linearGradient>' +
        '    </defs>' +
        '    <path d="M35 315 Q260 60 565 40 Q365 135 125 320 Z" fill="url(#crimsonBlade)" class="scythe-arc"/>' +
        '    <line x1="55" y1="305" x2="545" y2="50" class="slash-core-line"/>' +
        '  </svg>' +
        '  <div class="shard-burst-origin">' + shardsHtml + '</div>' +
        '</div>'
      );
    }

    if (ritualId === 'iron_curse') {
      return (
        '<div class="fx-layer fx-curse-stage" aria-hidden="true">' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <circle cx="300" cy="180" r="132" class="curse-ring outer"/>' +
        '    <circle cx="300" cy="180" r="96" class="curse-ring inner"/>' +
        '  </svg>' +
        '  <div class="rust-shockwave"></div>' +
        '  <div class="lp-drain-float">-100 LP &middot; DEMOTED</div>' +
        '</div>'
      );
    }

    if (ritualId === 'realm_of_death') {
      return (
        '<div class="fx-layer fx-death-realm" aria-hidden="true">' +
        '  <svg class="fx-svg" viewBox="0 0 600 360">' +
        '    <defs>' +
        '      <linearGradient id="mordeQZoneGrad" x1="50%" y1="0%" x2="50%" y2="100%">' +
        '        <stop offset="0%" stop-color="#9fb8ad" stop-opacity="0.06"/>' +
        '        <stop offset="45%" stop-color="#769487" stop-opacity="0.34"/>' +
        '        <stop offset="85%" stop-color="#b8d0c6" stop-opacity="0.52"/>' +
        '        <stop offset="100%" stop-color="#2c3a35" stop-opacity="0.1"/>' +
        '      </linearGradient>' +
        '      <linearGradient id="mordeIronSteel" x1="0%" y1="0%" x2="100%" y2="100%">' +
        '        <stop offset="0%" stop-color="#475852"/>' +
        '        <stop offset="50%" stop-color="#1d2623"/>' +
        '        <stop offset="100%" stop-color="#0d1311"/>' +
        '      </linearGradient>' +
        '      <radialGradient id="mordeCoreGlow" cx="50%" cy="50%" r="50%">' +
        '        <stop offset="0%" stop-color="#e2f2eb" stop-opacity="0.95"/>' +
        '        <stop offset="55%" stop-color="#769487" stop-opacity="0.55"/>' +
        '        <stop offset="100%" stop-color="#1a2420" stop-opacity="0"/>' +
        '      </radialGradient>' +
        '    </defs>' +
        '    <!-- Tapered Mordekaiser Q Obliterate mace-shaped impact zone (no circle) -->' +
        '    <polygon points="274,24 326,24 378,248 300,322 222,248" fill="url(#mordeQZoneGrad)" class="realm-q-hitbox"/>' +
        '    <polygon points="284,42 316,42 358,242 300,302 242,242" fill="none" class="realm-q-hitbox-inner"/>' +
        '    <!-- Shattered iron ground cracks radiating from the mace impact -->' +
        '    <g class="realm-q-cracks">' +
        '      <path d="M300 226 L236 184 L208 196"/>' +
        '      <path d="M300 226 L364 184 L392 196"/>' +
        '      <path d="M300 238 L224 268 L194 262"/>' +
        '      <path d="M300 238 L376 268 L406 262"/>' +
        '      <path d="M300 248 L272 314"/>' +
        '      <path d="M300 248 L328 314"/>' +
        '      <path d="M300 218 L300 108"/>' +
        '    </g>' +
        '    <!-- Nightfall: Mordekaiser spiked flanged iron mace slamming straight down -->' +
        '    <g class="realm-mace-sigil">' +
        '      <!-- Pommel & heavy forged haft -->' +
        '      <polygon points="293,14 307,14 303,28 297,28" fill="#2a3531" stroke="#8da69b" stroke-width="1.5"/>' +
        '      <line x1="300" y1="24" x2="300" y2="152" class="realm-mace-shaft"/>' +
        '      <!-- Collar guard -->' +
        '      <polygon points="282,144 318,144 312,158 288,158" fill="#25302c" stroke="#9fb8ad" stroke-width="1.8"/>' +
        '      <!-- Massive flanged spiked mace head (Nightfall) -->' +
        '      <polygon points="300,154 328,166 352,158 340,188 366,204 338,224 348,254 322,244 300,282 278,244 252,254 262,224 234,204 260,188 248,158 272,166" fill="url(#mordeIronSteel)" class="realm-mace-head"/>' +
        '      <!-- Center iron spine & spectral core -->' +
        '      <polygon points="300,164 318,208 300,262 282,208" fill="url(#mordeCoreGlow)" class="realm-mace-core"/>' +
        '      <line x1="256" y1="204" x2="344" y2="204" stroke="#a8bfb5" stroke-width="2" stroke-opacity="0.72"/>' +
        '      <line x1="300" y1="164" x2="300" y2="268" stroke="#d1e3db" stroke-width="2.2" stroke-opacity="0.82"/>' +
        '    </g>' +
        '  </svg>' +
        '  <div class="realm-q-shock"></div>' +
        '  <div class="realm-portal-rift"></div>' +
        '</div>'
      );
    }

    var pingsHtml = SPAM_PINGS.map(function (p) {
      return (
        '<span class="spam-ping" style="--px:' + p.x + ';--py:' + p.y + ';--pdelay:' + p.delay + '">?</span>'
      );
    }).join('');

    return (
      '<div class="fx-layer fx-mute-stage" aria-hidden="true">' +
      '  <div class="ping-swarm">' + pingsHtml + '</div>' +
      '  <div class="shackle-jaw left"><span class="jaw-bolt"></span><span class="jaw-bolt"></span></div>' +
      '  <div class="shackle-jaw right"><span class="jaw-bolt"></span><span class="jaw-bolt"></span></div>' +
      '  <div class="void-scanline"></div>' +
      '</div>'
    );
  };

  /** Post-harvest share row: Save Card (PNG), Copy Image, Copy Receipt, and OP.GG link. */
  ReapStageController.prototype.buildShareActionsHtml = function () {
    var reap = this.currentReap;
    if (!reap) return '';
    var opgg = reap.region ? ns.opggButtonHtml(reap.region, reap.targetName, 'share-btn opgg-btn') : '';
    var hasCard = typeof ns.downloadReceiptCard === 'function';
    var hasPoster = typeof ns.downloadStoryPoster === 'function';
    var saveCard = hasCard
      ? '<button type="button" id="stage-save-card" class="share-btn card-save-btn" title="Download 1200×630 Soul Receipt PNG">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>' +
        '<span data-save-card-label>Save Card (PNG)</span>' +
        '</button>'
      : '';
    var savePoster = hasPoster
      ? '<button type="button" id="stage-save-poster" class="share-btn poster-save-btn" title="Download 9:16 Wanted by the Black Mist Story Poster (1080×1920 PNG)">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>' +
        '<span data-save-poster-label>Story Poster (9:16)</span>' +
        '</button>'
      : '';
    var copyImage = hasCard
      ? '<button type="button" id="stage-copy-card" class="share-btn card-copy-btn">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>' +
        '<span data-copy-card-label>Copy Image</span>' +
        '</button>'
      : '';
    var copy = reap.receiptText
      ? '<button type="button" id="stage-copy-receipt" class="share-btn receipt-btn">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>' +
        '<span data-copy-label>Copy Receipt</span>' +
        '</button>'
      : '';
    if (!opgg && !copy && !saveCard && !savePoster && !copyImage) return '';
    return (
      '<div class="share-actions">' + saveCard + savePoster + copyImage + copy + opgg + '</div>' +
      (copy
        ? '<p class="receipt-preview" title="Receipt preview">' + ns.escapeHtml(reap.receiptText) + '</p>'
        : '')
    );
  };

  ReapStageController.prototype.bindCopyReceipt = function () {
    var reap = this.currentReap;
    if (!reap) return;

    var btn = document.getElementById('stage-copy-receipt');
    if (btn) {
      var label = btn.querySelector('[data-copy-label]');
      var resetId = null;

      btn.addEventListener('click', function () {
        ns.copyText(reap.receiptText).then(function (ok) {
          btn.classList.toggle('copied', ok);
          btn.classList.toggle('copy-failed', !ok);
          if (label) label.textContent = ok ? 'Copied! Go flex.' : 'Copy failed — select the text below';
          if (resetId) clearTimeout(resetId);
          resetId = setTimeout(function () {
            btn.classList.remove('copied', 'copy-failed');
            if (label) label.textContent = 'Copy Receipt';
          }, 2200);
        });
      });
    }

    var saveCardBtn = document.getElementById('stage-save-card');
    if (saveCardBtn && typeof ns.downloadReceiptCard === 'function') {
      var saveLabel = saveCardBtn.querySelector('[data-save-card-label]');
      var saveResetId = null;

      saveCardBtn.addEventListener('click', function () {
        if (saveCardBtn.disabled) return;
        saveCardBtn.disabled = true;
        if (saveLabel) saveLabel.textContent = 'Forging PNG...';

        ns.downloadReceiptCard(reap)
          .then(function () {
            saveCardBtn.disabled = false;
            saveCardBtn.classList.add('copied');
            saveCardBtn.classList.remove('copy-failed');
            if (saveLabel) saveLabel.textContent = 'Card Saved!';
          })
          .catch(function () {
            saveCardBtn.disabled = false;
            saveCardBtn.classList.remove('copied');
            saveCardBtn.classList.add('copy-failed');
            if (saveLabel) saveLabel.textContent = 'Export Failed';
          })
          .then(function () {
            if (saveResetId) clearTimeout(saveResetId);
            saveResetId = setTimeout(function () {
              saveCardBtn.classList.remove('copied', 'copy-failed');
              if (saveLabel) saveLabel.textContent = 'Save Card (PNG)';
            }, 2200);
          });
      });
    }

    var savePosterBtn = document.getElementById('stage-save-poster');
    if (savePosterBtn && (typeof ns.shareOrDownloadStoryPoster === 'function' || typeof ns.downloadStoryPoster === 'function')) {
      var posterLabel = savePosterBtn.querySelector('[data-save-poster-label]');
      var posterResetId = null;

      savePosterBtn.addEventListener('click', function () {
        if (savePosterBtn.disabled) return;
        savePosterBtn.disabled = true;
        if (posterLabel) posterLabel.textContent = 'Forging Poster...';

        var posterAction =
          typeof ns.shareOrDownloadStoryPoster === 'function'
            ? ns.shareOrDownloadStoryPoster(reap)
            : ns.downloadStoryPoster(reap).then(function () {
                return { ok: true, method: 'download' };
              });

        posterAction
          .then(function (res) {
            savePosterBtn.disabled = false;
            var method = res && res.method;
            if (method === 'cancelled') {
              savePosterBtn.classList.remove('copied', 'copy-failed');
              if (posterLabel) posterLabel.textContent = 'Story Poster (9:16)';
              return;
            }
            savePosterBtn.classList.add('copied');
            savePosterBtn.classList.remove('copy-failed');
            if (posterLabel) {
              posterLabel.textContent = method === 'share' ? 'Poster Shared!' : 'Poster Saved!';
            }
          })
          .catch(function () {
            savePosterBtn.disabled = false;
            savePosterBtn.classList.remove('copied');
            savePosterBtn.classList.add('copy-failed');
            if (posterLabel) posterLabel.textContent = 'Export Failed';
          })
          .then(function () {
            if (posterResetId) clearTimeout(posterResetId);
            posterResetId = setTimeout(function () {
              savePosterBtn.classList.remove('copied', 'copy-failed');
              if (posterLabel) posterLabel.textContent = 'Story Poster (9:16)';
            }, 2200);
          });
      });
    }

    var copyCardBtn = document.getElementById('stage-copy-card');
    if (copyCardBtn && typeof ns.copyReceiptCard === 'function') {
      var copyCardLabel = copyCardBtn.querySelector('[data-copy-card-label]');
      var copyCardResetId = null;

      copyCardBtn.addEventListener('click', function () {
        if (copyCardBtn.disabled) return;
        copyCardBtn.disabled = true;
        if (copyCardLabel) copyCardLabel.textContent = 'Forging PNG...';

        ns.copyReceiptCard(reap)
          .then(function (res) {
            copyCardBtn.disabled = false;
            var ok = res && res.ok;
            copyCardBtn.classList.toggle('copied', Boolean(ok));
            copyCardBtn.classList.toggle('copy-failed', !ok);
            if (copyCardLabel) {
              if (!ok) copyCardLabel.textContent = 'Copy Failed';
              else if (res.method === 'download') copyCardLabel.textContent = 'Saved PNG (Clipboard N/A)';
              else copyCardLabel.textContent = 'Image Copied!';
            }
          })
          .catch(function () {
            copyCardBtn.disabled = false;
            copyCardBtn.classList.remove('copied');
            copyCardBtn.classList.add('copy-failed');
            if (copyCardLabel) copyCardLabel.textContent = 'Copy Failed';
          })
          .then(function () {
            if (copyCardResetId) clearTimeout(copyCardResetId);
            copyCardResetId = setTimeout(function () {
              copyCardBtn.classList.remove('copied', 'copy-failed');
              if (copyCardLabel) copyCardLabel.textContent = 'Copy Image';
            }, 2400);
          });
      });
    }
  };

  ReapStageController.prototype.render = function () {
    if (!this.currentReap) return;

    var self = this;
    var ritual = this.currentReap.ritual;
    var tilt = this.currentReap.tilt;
    var safeName = ns.escapeHtml(this.currentReap.targetName);
    var safeOffense = this.currentReap.offense ? ns.escapeHtml(this.currentReap.offense) : '';
    var isRitual = this.phase === 'ritual';

    this.overlay.className =
      'reap-overlay ritual-' +
      ritual.id +
      ' phase-' +
      this.phase +
      (!isRitual && this.currentReap.viegoDouble ? ' is-viego-double-calm' : '');
    this.overlay.style.setProperty('--ritual-accent', ritual.accent);
    this.overlay.setAttribute('aria-label', 'Soul harvest ritual: ' + ritual.name);

    // Place Viego's Ruined Crown on top of the reap card ONLY when a double reap happens
    this.syncDoubleCrown(!isRitual && Boolean(this.currentReap.viegoDouble));

    this.card.className =
      'reap-stage-card' +
      (isRitual ? ' stage-impact-' + ritual.id : '') +
      (!isRitual && this.currentReap.viegoDouble ? ' viego-double-card' : '');

    var offenseHtml = safeOffense ? '<div class="plate-offense">Crime: ' + safeOffense + '</div>' : '';

    var nameplateHtml;
    if (isRitual && ritual.id === 'shatter') {
      nameplateHtml =
        '<div class="shatter-split-box">' +
        '  <div class="plate-name-wrap shatter-half top-half">' +
        '    <h2 class="plate-summoner">' + safeName + '</h2>' + offenseHtml +
        '  </div>' +
        '  <div class="plate-name-wrap shatter-half bottom-half" aria-hidden="true">' +
        '    <h2 class="plate-summoner">' + safeName + '</h2>' + offenseHtml +
        '  </div>' +
        '</div>';
    } else {
      nameplateHtml =
        '<div class="plate-name-wrap ' + (isRitual ? 'anim-' + ritual.id : 'settled') + '">' +
        '  <h2 class="plate-summoner">' + safeName + '</h2>' + offenseHtml +
        '</div>';
    }

    var stampHtml = '';
    if (isRitual && ritual.id === 'iron_curse') {
      stampHtml =
        '<div class="iron-stamp">' + ns.getRitualIconSvg('iron_curse', 22) + '<span>IRON IV</span></div>';
    } else if (isRitual && ritual.id === 'perma_mute') {
      stampHtml =
        '<div class="mute-seal">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' +
        '<span>? PINGS REVOKED</span>' +
        '</div>';
    } else if (isRitual && ritual.id === 'realm_of_death') {
      stampHtml =
        '<div class="realm-stamp">' +
        ns.getRitualIconSvg('realm_of_death', 20) +
        '<span>DEATH REALM</span>' +
        '</div>';
    }

    var chuckleQuote =
      ritual.id === 'realm_of_death'
        ? (ns.audio && typeof ns.audio.getLastHighTiltQuote === 'function' && ns.audio.getLastHighTiltQuote()) ||
          'Mmh-heh-heh-heh...'
        : 'Heh... heh-heh... ha-ha-ha...';

    var chuckleHtml =
      isRitual && tilt.level >= 9
        ? '<div class="demon-chuckle-banner" aria-hidden="true">&ldquo;' + ns.escapeHtml(chuckleQuote) + '&rdquo;</div>'
        : '';

    var bottomHtml;
    if (isRitual) {
      bottomHtml =
        '<div class="ritual-progress-note">' +
        '  <span class="pulse-dot"></span>' +
        '  <span>' + ns.escapeHtml(this.currentReap.ritualNote || 'Harvesting spectral essence...') + '</span>' +
        '</div>';
    } else {
      var calmSub =
        tilt.level >= 9
          ? 'Even the Shadow Isles laughed at <strong>' + tilt.level + '/10</strong> tilt &middot; Take one slow breath before you queue again.'
          : 'Tilt released from <strong>' + ns.escapeHtml(tilt.label) + ' (' + tilt.level + '/10)</strong> &middot; Take one slow breath before you queue again.';

      var karthusBadge = this.currentReap.karthusBonusSouls
        ? '<div class="karthus-bonus-callout"><span class="karthus-bonus-badge">MARKED BY REQUIEM — +' +
          this.currentReap.karthusBonusSouls +
          ' SOULS MULTIPLE HARVEST</span></div>'
        : '';

      var viegoBadge = '';
      var viegoSigBlock = '';
      if (this.currentReap.viegoTriggered) {
        viegoBadge =
          '<div class="viego-callout">' +
          '<span class="viego-callout-badge">RUINED KING MODE ACTIVE &mdash; 10% DOUBLE SOULS (+2) UNTIL 14/14</span>' +
          '</div>';
      } else if (this.currentReap.viegoDouble) {
        var vCfg = ns.VIEGO_EVENT || {};
        var echoPool = vCfg.echoQuotes && vCfg.echoQuotes.length ? vCfg.echoQuotes : [
          'One soul was never enough. Twice claimed in the name of the Ruined King.',
        ];
        if (!this.currentReap._viegoEchoQuote) {
          this.currentReap._viegoEchoQuote = echoPool[Math.floor(Math.random() * echoPool.length)];
        }
        viegoBadge =
          '<div class="viego-callout">' +
          '<span class="viego-callout-badge">' +
          (ns.getRitualIconSvg ? ns.getRitualIconSvg('viego_domination', 13) : '') +
          '<span>RUINED ECHO &mdash; +2 SOULS DOUBLE HARVEST</span>' +
          '</span>' +
          '</div>';
        viegoSigBlock =
          '<div class="viego-signature-seal">' +
          '  <p class="viego-signature-quote">&ldquo;' + ns.escapeHtml(this.currentReap._viegoEchoQuote) + '&rdquo;</p>' +
          '  <div class="viego-signature-line">' +
          '    <span class="viego-sig-crest" aria-hidden="true">' + (ns.getRitualIconSvg ? ns.getRitualIconSvg('viego_domination', 14) : '') + '</span>' +
          '    <span class="viego-sig-name">' + ns.escapeHtml(vCfg.signature || '\u2014 Viego, The Ruined King') + '</span>' +
          '  </div>' +
          '</div>';
      } else if (this.currentReap.viegoEnded) {
        viegoBadge =
          '<div class="viego-callout">' +
          '<span class="viego-callout-badge viego-ended">THE RUINED KING DEPARTS &mdash; 14/14 LIMIT REACHED</span>' +
          '</div>';
      }

      var revengeBadge = this.currentReap.isRevenge
        ? '<div class="revenge-callout"><span class="feud-badge">Blood Feud &middot; Revenge Claimed</span></div>'
        : '';

      var kofiHtml =
        ns.KOFI && ns.KOFI.url
          ? '<div class="calm-tribute">' +
            '  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>' +
            '  <span>' + ns.escapeHtml(ns.KOFI.calmPrompt || 'Saved your LP mental?') + '</span>' +
            '  <a href="' + ns.escapeHtml(ns.KOFI.url) + '" target="_blank" rel="noopener noreferrer" class="calm-tribute-link">' +
            ns.escapeHtml(ns.KOFI.calmCta || 'Toss a coin to the Reap Master') +
            '</a>' +
            '</div>'
          : '';

      bottomHtml =
        '<div class="calm-panel">' +
        karthusBadge +
        viegoBadge +
        viegoSigBlock +
        revengeBadge +
        '  <div class="breath-guide">' +
        '    <div class="breath-ring"></div>' +
        '    <svg class="breath-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/></svg>' +
        '  </div>' +
        '  <p class="calm-quote">' + ns.escapeHtml(this.currentReap.calmQuote || ritual.calmQuote) + '</p>' +
        '  <p class="calm-sub">' + calmSub + '</p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="stage-reap-another" class="btn-primary">' +
        '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>' +
        '      <span>Reap Another</span>' +
        '    </button>' +
        '    <button type="button" id="stage-return-btn" class="btn-ghost">Return to Sanctum</button>' +
        '  </div>' +
        this.buildShareActionsHtml() +
        kofiHtml +
        '</div>';
    }

    this.card.innerHTML =
      (isRitual ? '<div class="impact-flash flash-' + ritual.id + '" aria-hidden="true"></div>' : '') +
      (isRitual ? this.buildFxHtml(ritual.id) : '') +
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' +
      ns.getRitualIconSvg(ritual.id, 20) +
      '    <span>' + ns.escapeHtml(isRitual ? ritual.name.toUpperCase() : (this.currentReap.verdict || ritual.verdict)) + '</span>' +
      '  </div>' +
      nameplateHtml +
      stampHtml +
      chuckleHtml +
      '</div>' +
      bottomHtml;

    if (!isRitual) {
      this.bindCopyReceipt();
      var reapAnotherBtn = document.getElementById('stage-reap-another');
      var returnBtn = document.getElementById('stage-return-btn');
      if (reapAnotherBtn) {
        reapAnotherBtn.addEventListener('click', function () {
          self.close();
          if (self.callbacks.onReapAnother) self.callbacks.onReapAnother();
        });
      }
      if (returnBtn) {
        returnBtn.addEventListener('click', function () {
          self.close();
        });
      }
    }
  };

  ns.ReapStageController = ReapStageController;
})((window.SoulHarvester = window.SoulHarvester || {}));
