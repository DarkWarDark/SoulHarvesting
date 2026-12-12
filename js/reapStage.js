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
    this.callbacks = callbacks || {};
    this.phase = 'idle';
    this.timerId = null;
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

  /** Calm and Soul-Shield screens can be dismissed; the ritual animation cannot. */
  ReapStageController.prototype.isDismissable = function () {
    return this.phase === 'calm' || this.phase === 'shielded';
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
    this.renderShielded();
    this.overlay.classList.remove('hidden');

    var self = this;
    this.countdownId = setInterval(function () {
      self.tickShieldCountdown();
    }, 1000);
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
    var windowMs = Math.max(1, rec.shieldUntil - rec.reapedAt);
    return Math.min(100, Math.max(0, (remaining / windowMs) * 100));
  };

  ReapStageController.prototype.renderShielded = function () {
    var self = this;
    var data = this.currentShield;
    if (!data) return;

    var rec = data.status.record;
    var remaining = this.getShieldRemainingMs();
    var expired = remaining <= 0;
    var ritual = data.ritual;
    var safeName = ns.escapeHtml(rec.riotId);
    var reapsLabel = rec.reapCount === 1 ? 'once' : rec.reapCount + ' times';
    var claimedByText = '';
    if (rec.lastReaperRiotId) {
      var bySelf = data.viewerKey && rec.lastReaperKey && data.viewerKey === rec.lastReaperKey;
      claimedByText = bySelf
        ? ' &middot; last sealed by <strong>you</strong>'
        : ' &middot; last sealed by <strong>' + ns.escapeHtml(rec.lastReaperRiotId) + '</strong>';
    }
    var crimeHtml = rec.lastCrime
      ? '<div class="plate-offense">Transgression: ' + ns.escapeHtml(rec.lastCrime) + '</div>'
      : '';

    this.overlay.className = 'reap-overlay phase-shielded' + (expired ? ' shield-broken' : '');
    this.overlay.style.setProperty('--ritual-accent', expired ? ritual.accent : '#a78bfa');
    this.overlay.setAttribute('aria-label', expired ? 'Spectral ward shattered' : 'Soul warded by the mist');
    this.card.className = 'reap-stage-card shield-card' + (expired ? '' : ' shield-bounce');

    var shieldIcon =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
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
      bodyHtml =
        '<div class="shield-timer-block" role="timer" aria-live="off">' +
        '  <span class="shield-timer-label">The mist releases this soul in</span>' +
        '  <span class="shield-timer" data-shield-countdown>' + ns.formatCountdown(remaining) + '</span>' +
        '  <div class="shield-bar"><span data-shield-bar style="width:' + this.getShieldPct(remaining).toFixed(2) + '%"></span></div>' +
        '</div>' +
        '<div class="calm-panel">' +
        '  <p class="calm-quote">' + ns.escapeHtml(data.quip) + '</p>' +
        '  <p class="calm-sub">Claimed <strong>' + reapsLabel + '</strong>' + claimedByText + ' &middot; the lantern holds this spirit fast until the ward fades.</p>' +
        '  <div class="calm-actions">' +
        '    <button type="button" id="shield-pick-another" class="btn-primary">' +
        '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>' +
        '      <span>Claim Another Soul</span>' +
        '    </button>' +
        '    <button type="button" id="shield-return-btn" class="btn-ghost">Return to Sanctum</button>' +
        '  </div>' +
        (rec.region ? '<div class="share-actions">' + ns.opggButtonHtml(rec.region, rec.riotId, 'share-btn opgg-btn') + '</div>' : '') +
        '</div>';
    }

    this.card.innerHTML =
      '<div class="reap-target-plate">' +
      '  <div class="plate-eyebrow">' + shieldIcon +
      '    <span>' + (expired ? 'THE WARD SHATTERS' : 'SOUL WARDED &middot; ALREADY SEALED') + '</span>' +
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
  };

  ReapStageController.prototype.start = function (reapData) {
    var self = this;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.clearCountdown();
    this.currentShield = null;

    this.currentReap = reapData;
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
    this.clearCountdown();
    this.phase = 'idle';
    this.currentReap = null;
    this.currentShield = null;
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
        '      <radialGradient id="realmAbyssGrad" cx="50%" cy="50%" r="50%">' +
        '        <stop offset="0%" stop-color="#9fb8ad" stop-opacity="0.38"/>' +
        '        <stop offset="55%" stop-color="#3c4c46" stop-opacity="0.24"/>' +
        '        <stop offset="100%" stop-color="#0a0e0d" stop-opacity="0"/>' +
        '      </radialGradient>' +
        '    </defs>' +
        '    <circle cx="300" cy="180" r="165" fill="url(#realmAbyssGrad)" class="realm-abyss-core"/>' +
        '    <circle cx="300" cy="180" r="146" class="realm-arena-ring outer"/>' +
        '    <circle cx="300" cy="180" r="108" class="realm-arena-ring inner"/>' +
        '    <g class="realm-mace-sigil">' +
        '      <line x1="300" y1="36" x2="300" y2="146" class="realm-mace-shaft"/>' +
        '      <polygon points="300,104 328,136 300,168 272,136" class="realm-mace-head"/>' +
        '    </g>' +
        '  </svg>' +
        '  <div class="realm-shockwave"></div>' +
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
    var saveCard = hasCard
      ? '<button type="button" id="stage-save-card" class="share-btn card-save-btn">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>' +
        '<span data-save-card-label>Save Card (PNG)</span>' +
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
    if (!opgg && !copy && !saveCard && !copyImage) return '';
    return (
      '<div class="share-actions">' + saveCard + copyImage + copy + opgg + '</div>' +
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

    this.overlay.className = 'reap-overlay ritual-' + ritual.id + ' phase-' + this.phase;
    this.overlay.style.setProperty('--ritual-accent', ritual.accent);
    this.overlay.setAttribute('aria-label', 'Soul harvest ritual: ' + ritual.name);

    this.card.className = 'reap-stage-card' + (isRitual ? ' stage-impact-' + ritual.id : '');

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
        '  <span>Harvesting spectral essence...</span>' +
        '</div>';
    } else {
      var calmSub =
        tilt.level >= 9
          ? 'Even the Shadow Isles laughed at <strong>' + tilt.level + '/10</strong> tilt &middot; Take one slow breath before you queue again.'
          : 'Tilt released from <strong>' + ns.escapeHtml(tilt.label) + ' (' + tilt.level + '/10)</strong> &middot; Take one slow breath before you queue again.';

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
        revengeBadge +
        '  <div class="breath-guide">' +
        '    <div class="breath-ring"></div>' +
        '    <svg class="breath-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/></svg>' +
        '  </div>' +
        '  <p class="calm-quote">' + ns.escapeHtml(ritual.calmQuote) + '</p>' +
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
      '    <span>' + ns.escapeHtml(isRitual ? ritual.name.toUpperCase() : ritual.verdict) + '</span>' +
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
