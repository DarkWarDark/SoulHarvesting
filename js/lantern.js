(function (ns) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function hexToRgb(hex) {
    var clean = String(hex || '#2de2b3').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return { r: 45, g: 226, b: 179 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function mixWithWhite(hex, ratio) {
    var c = hexToRgb(hex);
    var r = Math.round(c.r + (255 - c.r) * ratio);
    var g = Math.round(c.g + (255 - c.g) * ratio);
    var b = Math.round(c.b + (255 - c.b) * ratio);
    return 'rgb(' + r + ', ' + g + ', ' + b + ')';
  }

  function mixWithDark(hex, ratio) {
    var c = hexToRgb(hex);
    var r = Math.round(c.r * (1 - ratio) + 6 * ratio);
    var g = Math.round(c.g * (1 - ratio) + 10 * ratio);
    var b = Math.round(c.b * (1 - ratio) + 14 * ratio);
    return 'rgb(' + r + ', ' + g + ', ' + b + ')';
  }

  function LanternController() {
    this.wrap = document.getElementById('lantern-wrap');
    this.svg = document.getElementById('lantern-svg');
    this.wispsGroup = document.getElementById('lantern-wisps');
    this.counterText = document.getElementById('lantern-counter-text');
    this.coreStopInner = document.getElementById('core-stop-inner');
    this.coreStopMid = document.getElementById('core-stop-mid');
    this.coreStopOuter = document.getElementById('core-stop-outer');
    this.edgeStopTop = document.getElementById('edge-stop-top');
    this.edgeStopBottom = document.getElementById('edge-stop-bottom');
    this.innerOrb = document.getElementById('lantern-inner-orb');
    this.chainAccent = document.getElementById('lantern-chain-accent');
    this.crownLine = document.getElementById('lantern-crown-line');
    this.glass = document.getElementById('lantern-glass');
    this.ribGlow = document.getElementById('lantern-rib-glow');
    this.bottomSpike = document.getElementById('lantern-bottom-spike');
    this.gem = document.getElementById('lantern-gem');
    this.whisperEl = document.getElementById('lantern-whisper');

    this.pokeCount = 0;
    this.pokeDir = 1;
    this.pokeAnimTimerId = null;
    this.whisperTimerId = null;

    var self = this;
    if (this.svg) {
      this.svg.addEventListener('click', function () {
        self.handlePoke();
      });
      this.svg.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          self.handlePoke();
        }
      });
    }
  }

  LanternController.prototype.showWhisper = function (text) {
    var self = this;
    if (!this.whisperEl || !text) return;
    if (this.whisperTimerId) {
      clearTimeout(this.whisperTimerId);
      this.whisperTimerId = null;
    }
    this.whisperEl.textContent = '\u201C' + text + '\u201D';
    this.whisperEl.classList.remove('hidden', 'visible');
    void this.whisperEl.offsetWidth;
    this.whisperEl.classList.add('visible');

    this.whisperTimerId = setTimeout(function () {
      self.whisperEl.classList.remove('visible');
      self.whisperTimerId = setTimeout(function () {
        self.whisperEl.classList.add('hidden');
        self.whisperTimerId = null;
      }, 320);
    }, 3400);
  };

  LanternController.prototype.handlePoke = function () {
    var self = this;
    var isMordeEvent = Boolean(
      typeof document !== 'undefined' &&
        document.body &&
        document.body.classList.contains('morde-event-active')
    );

    if (ns.audio && typeof ns.audio.playLanternPoke === 'function') {
      ns.audio.playLanternPoke();
    }

    var milestoneQuote = null;
    if (isMordeEvent) {
      if (ns.audio && typeof ns.audio.playMordeLanternClick === 'function') {
        milestoneQuote = ns.audio.playMordeLanternClick();
      }
    } else {
      this.pokeCount += 1;
      var count = this.pokeCount;
      if (this.pokeCount >= 23) {
        this.pokeCount = 0;
      }
      if (ns.audio && typeof ns.audio.playLanternMilestone === 'function') {
        milestoneQuote = ns.audio.playLanternMilestone(count);
      }
    }

    if (this.svg) {
      this.pokeDir = -this.pokeDir;
      var swingClass = this.pokeDir > 0 ? 'lantern-poke-right' : 'lantern-poke-left';
      this.svg.classList.remove('lantern-poke-left', 'lantern-poke-right', 'lantern-milestone-flare');
      void this.svg.offsetWidth;
      this.svg.classList.add(swingClass);
      if (milestoneQuote) {
        this.svg.classList.add('lantern-milestone-flare');
      }
      if (this.pokeAnimTimerId) clearTimeout(this.pokeAnimTimerId);
      this.pokeAnimTimerId = setTimeout(function () {
        self.svg.classList.remove('lantern-poke-left', 'lantern-poke-right', 'lantern-milestone-flare');
        self.pokeAnimTimerId = null;
      }, 650);
    }

    if (milestoneQuote) {
      this.showWhisper(milestoneQuote);
    }
  };

  LanternController.prototype.update = function (opts) {
    var soulCount = opts.soulCount || 0;
    var tiltLevel = opts.tiltLevel || 5;
    var viegoActive = Boolean(opts.viegoActive);
    var accent = viegoActive ? ((ns.VIEGO_EVENT && ns.VIEGO_EVENT.accent) || '#138a6b') : (opts.accent || '#2de2b3');
    var isReaping = Boolean(opts.isReaping);
    var brightTint = mixWithWhite(accent, viegoActive ? 0.52 : 0.72);
    var wispTint = mixWithWhite(accent, viegoActive ? 0.34 : 0.45);
    var darkGlass = mixWithDark(accent, viegoActive ? 0.94 : 0.88);

    if (this.wrap) {
      var pulseDuration = Math.max(0.85, 3.2 - tiltLevel * 0.22).toFixed(2) + 's';
      this.wrap.style.setProperty('--lantern-accent', accent);
      this.wrap.style.setProperty('--pulse-duration', pulseDuration);
      this.wrap.classList.toggle('lantern-reaping', isReaping);
      this.wrap.classList.toggle('viego-possessed', viegoActive);
    }

    if (this.svg) {
      this.svg.setAttribute(
        'aria-label',
        'Shadow Isles Soul Lantern holding ' + soulCount + ' harvested souls'
      );
    }

    if (this.coreStopInner) this.coreStopInner.setAttribute('stop-color', brightTint);
    if (this.coreStopMid) this.coreStopMid.setAttribute('stop-color', accent);
    if (this.coreStopOuter) this.coreStopOuter.setAttribute('stop-color', accent);
    if (this.edgeStopTop) this.edgeStopTop.setAttribute('stop-color', accent);
    if (this.edgeStopBottom) this.edgeStopBottom.setAttribute('stop-color', accent);
    if (this.innerOrb) this.innerOrb.setAttribute('fill', brightTint);
    if (this.chainAccent) this.chainAccent.setAttribute('stroke', accent);
    if (this.crownLine) this.crownLine.setAttribute('stroke', accent);
    if (this.glass) {
      this.glass.setAttribute('stroke', accent);
      this.glass.setAttribute('fill', darkGlass);
    }
    if (this.ribGlow) this.ribGlow.setAttribute('stroke', accent);
    if (this.bottomSpike) this.bottomSpike.setAttribute('stroke', accent);
    if (this.gem) this.gem.setAttribute('fill', accent);

    if (this.counterText) {
      var label = soulCount === 1 ? 'Soul' : 'Souls';
      this.counterText.innerHTML = '<strong>' + soulCount + '</strong> ' + label + ' Sealed';
    }

    if (this.wispsGroup) {
      var trappedWisps = Math.min(8, Math.max(1, soulCount));
      this.wispsGroup.innerHTML = '';
      for (var idx = 0; idx < trappedWisps; idx++) {
        var angle = (Math.PI * 2 * idx) / trappedWisps;
        var cx = (110 + Math.cos(angle) * 26).toFixed(2);
        var cy = (148 + Math.sin(angle) * 28).toFixed(2);
        var circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', cx);
        circle.setAttribute('cy', cy);
        circle.setAttribute('r', idx % 2 === 0 ? '3.5' : '2.6');
        circle.setAttribute('fill', idx % 2 === 0 ? wispTint : accent);
        circle.setAttribute('class', 'trapped-wisp');
        circle.style.animationDelay = idx * 0.25 + 's';
        this.wispsGroup.appendChild(circle);
      }
    }
  };

  ns.LanternController = LanternController;
})((window.SoulHarvester = window.SoulHarvester || {}));
