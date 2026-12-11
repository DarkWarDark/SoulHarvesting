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
    this.currentReap = null;

    var self = this;
    if (this.backdrop) {
      this.backdrop.addEventListener('click', function () {
        if (self.phase === 'calm') {
          self.close();
        }
      });
    }
  }

  ReapStageController.prototype.isOpen = function () {
    return this.phase !== 'idle';
  };

  ReapStageController.prototype.start = function (reapData) {
    var self = this;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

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
    this.phase = 'idle';
    this.currentReap = null;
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
    }

    var chuckleHtml =
      isRitual && tilt.level >= 9
        ? '<div class="demon-chuckle-banner" aria-hidden="true">&ldquo;Heh... heh-heh... ha-ha-ha...&rdquo;</div>'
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

      bottomHtml =
        '<div class="calm-panel">' +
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
