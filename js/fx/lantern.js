(function (ns) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  // Active through Jan 1, 2027 (auto-hides starting Jan 2, 2027 UTC)
  var CHRISTMAS_HAT_UNTIL_UTC = Date.UTC(2027, 0, 2, 0, 0, 0);

  function isChristmasHatActive(nowMs) {
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    return ts < CHRISTMAS_HAT_UNTIL_UTC;
  }

  function mixWithDark(hex, ratio) {
    var c = ns.utils.hexToRgb(hex);
    var r = Math.round(c.r * (1 - ratio) + 6 * ratio);
    var g = Math.round(c.g * (1 - ratio) + 10 * ratio);
    var b = Math.round(c.b * (1 - ratio) + 14 * ratio);
    return 'rgb(' + r + ', ' + g + ', ' + b + ')';
  }

  function LanternController(opts) {
    var o = opts || {};
    this.onEasterEgg = typeof o.onEasterEgg === 'function' ? o.onEasterEgg : null;
    this.onFiddlePoke = typeof o.onFiddlePoke === 'function' ? o.onFiddlePoke : null;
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
    this.santaHatGroup = document.getElementById('lantern-santa-hat-group');
    this._stopNodes = [this.coreStopMid, this.coreStopOuter, this.edgeStopTop, this.edgeStopBottom];
    this._strokeNodes = [this.chainAccent, this.crownLine, this.glass, this.ribGlow, this.bottomSpike];

    this.syncSeasonalHat();

    this.pokeCount = 0;
    this.kindredPokeCount = 0;
    this.pokeDir = 1;
    this.pokeAnimTimerId = null;
    this.whisperTimerId = null;
    this.renderedWispCount = 0;
    this.lastColorKey = null;
    this.lastPulseDuration = null;
    this.lastSoulCount = null;
    this.lastWispTint = null;

    var self = this;
    if (this.svg) {
      this.svg.addEventListener('click', function () { self.handlePoke(); });
      this.svg.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          self.handlePoke();
        }
      });
    }
  }

  LanternController.prototype.syncSeasonalHat = function () {
    if (!this.santaHatGroup) return;
    if (isChristmasHatActive()) {
      this.santaHatGroup.classList.remove('hidden');
    } else {
      this.santaHatGroup.classList.add('hidden');
    }
  };

  LanternController.prototype.showWhisper = function (text) {
    var self = this;
    if (!this.whisperEl || !text) return;
    if (this.whisperTimerId) {
      clearTimeout(this.whisperTimerId);
      this.whisperTimerId = null;
    }
    this.whisperEl.textContent = '\u201C' + text + '\u201D';
    this.whisperEl.classList.remove('hidden');
    ns.utils.restartCssAnimation(this.whisperEl, 'visible', 0);

    this.whisperTimerId = setTimeout(function () {
      self.whisperEl.classList.remove('visible');
      self.whisperTimerId = setTimeout(function () {
        self.whisperEl.classList.add('hidden');
        self.whisperTimerId = null;
      }, 320);
    }, 3400);
  };

  LanternController.prototype.resetKindredPokes = function () {
    this.kindredPokeCount = 0;
    if (this.whisperTimerId) {
      clearTimeout(this.whisperTimerId);
      this.whisperTimerId = null;
    }
    if (this.whisperEl) {
      this.whisperEl.classList.remove('visible');
      this.whisperEl.classList.add('hidden');
    }
  };

  LanternController.prototype.handlePoke = function () {
    var self = this;
    var isMordeEvent = Boolean(document.body && document.body.classList.contains('morde-event-active'));
    var isFiddleAmbush = Boolean(document.body && document.body.classList.contains('fiddle-ambush-active'));
    if (isFiddleAmbush && this.onFiddlePoke) {
      this.onFiddlePoke();
      return;
    }
    var isKindredGaze = Boolean(!isMordeEvent && !isFiddleAmbush && document.body && document.body.classList.contains('kindred-gaze-active'));
    if (ns.audio && typeof ns.audio.playLanternPoke === 'function') ns.audio.playLanternPoke();

    var milestoneQuote = null;
    if (isMordeEvent) {
      if (ns.audio && typeof ns.audio.playMordeLanternClick === 'function') {
        milestoneQuote = ns.audio.playMordeLanternClick();
      }
    } else if (isKindredGaze) {
      this.kindredPokeCount += 1;
      if (this.kindredPokeCount >= 6) {
        this.kindredPokeCount = 0;
        if (ns.audio && typeof ns.audio.playKindredGazeLantern === 'function') {
          milestoneQuote = ns.audio.playKindredGazeLantern();
        }
      }
    } else {
      this.kindredPokeCount = 0;
      this.pokeCount += 1;
      var count = this.pokeCount;
      var triggerAt = ns.LANTERN_POKE_TRIGGER || 23;
      if (this.pokeCount >= triggerAt) {
        this.pokeCount = 0;
        if (this.onEasterEgg) this.onEasterEgg();
      }
      if (ns.audio && typeof ns.audio.playLanternMilestone === 'function') {
        milestoneQuote = ns.audio.playLanternMilestone(count);
      }
    }

    if (this.svg) {
      this.pokeDir = -this.pokeDir;
      var swingClass = this.pokeDir > 0 ? 'lantern-poke-right' : 'lantern-poke-left';
      this.svg.classList.remove('lantern-poke-left', 'lantern-poke-right', 'lantern-milestone-flare');
      // SVGElement lacks HTMLElement.offsetWidth; getBoundingClientRect() forces reflow cleanly
      this.svg.getBoundingClientRect();
      this.svg.classList.add(swingClass);
      if (milestoneQuote) this.svg.classList.add('lantern-milestone-flare');
      if (this.pokeAnimTimerId) clearTimeout(this.pokeAnimTimerId);
      this.pokeAnimTimerId = setTimeout(function () {
        self.svg.classList.remove('lantern-poke-left', 'lantern-poke-right', 'lantern-milestone-flare');
        self.pokeAnimTimerId = null;
      }, 650);
    }

    if (milestoneQuote) this.showWhisper(milestoneQuote);
  };

  LanternController.prototype.update = function (opts) {
    var o = opts || {};
    var soulCount = Math.max(0, Number(o.soulCount) || 0);
    var tiltLevel = typeof o.tiltLevel === 'number' && isFinite(o.tiltLevel) ? o.tiltLevel : 5;
    var viegoActive = Boolean(o.viegoActive);
    var accent = viegoActive
      ? (ns.VIEGO_EVENT && ns.VIEGO_EVENT.accent) || '#0d6b54'
      : o.accent || '#2de2b3';
    var colorKey = accent + '|' + (viegoActive ? 1 : 0);
    var colorChanged = this.lastColorKey !== colorKey;
    var soulChanged = this.lastSoulCount !== soulCount;
    var pulseDuration = Math.max(0.85, 3.2 - tiltLevel * 0.22).toFixed(2) + 's';
    var brightTint;
    var darkGlass;
    if (colorChanged) {
      this.lastColorKey = colorKey;
      brightTint = ns.utils.mixWithWhite(accent, viegoActive ? 0.52 : 0.72);
      this.lastWispTint = ns.utils.mixWithWhite(accent, viegoActive ? 0.34 : 0.45);
      darkGlass = mixWithDark(accent, viegoActive ? 0.94 : 0.88);
    }

    if (this.wrap) {
      if (colorChanged) this.wrap.style.setProperty('--lantern-accent', accent);
      if (pulseDuration !== this.lastPulseDuration) {
        this.lastPulseDuration = pulseDuration;
        this.wrap.style.setProperty('--pulse-duration', pulseDuration);
      }
      this.wrap.classList.toggle('lantern-reaping', Boolean(o.isReaping));
      this.wrap.classList.toggle('viego-possessed', viegoActive);
    }

    if (this.svg && soulChanged) {
      this.svg.setAttribute('aria-label', 'Shadow Isles Soul Lantern holding ' + soulCount + ' harvested souls');
    }

    if (colorChanged) {
      for (var i = 0; i < this._stopNodes.length; i++) {
        if (this._stopNodes[i]) this._stopNodes[i].setAttribute('stop-color', accent);
      }
      if (this.coreStopInner) this.coreStopInner.setAttribute('stop-color', brightTint);
      if (this.innerOrb) this.innerOrb.setAttribute('fill', brightTint);

      for (var j = 0; j < this._strokeNodes.length; j++) {
        if (this._strokeNodes[j]) this._strokeNodes[j].setAttribute('stroke', accent);
      }
      if (this.glass) this.glass.setAttribute('fill', darkGlass);
      if (this.gem) this.gem.setAttribute('fill', accent);
    }

    if (this.counterText && soulChanged) {
      this.counterText.textContent = String(soulCount);
      if (typeof this.lastSoulCount === 'number' && soulCount > this.lastSoulCount && ns.utils && ns.utils.restartCssAnimation) {
        ns.utils.restartCssAnimation(this.counterText, 'counter-bump', 420);
      }
    }
    this.lastSoulCount = soulCount;

    // Update wisps in place unless wisp count changed so slider drags never jitter orbit animations
    if (this.wispsGroup) {
      var targetWisps = Math.min(8, Math.max(1, soulCount));
      var wispsRebuilt = this.renderedWispCount !== targetWisps;
      if (wispsRebuilt) {
        this.wispsGroup.innerHTML = '';
        var frag = typeof document.createDocumentFragment === 'function' ? document.createDocumentFragment() : this.wispsGroup;
        for (var idx = 0; idx < targetWisps; idx++) {
          var angle = (Math.PI * 2 * idx) / targetWisps;
          var circle = document.createElementNS(SVG_NS, 'circle');
          circle.setAttribute('cx', (110 + Math.cos(angle) * 26).toFixed(2));
          circle.setAttribute('cy', (148 + Math.sin(angle) * 28).toFixed(2));
          circle.setAttribute('r', idx % 2 === 0 ? '3.5' : '2.6');
          circle.setAttribute('class', 'trapped-wisp');
          circle.style.animationDelay = idx * 0.25 + 's';
          frag.appendChild(circle);
        }
        if (frag !== this.wispsGroup) this.wispsGroup.appendChild(frag);
        this.renderedWispCount = targetWisps;
      }
      if (colorChanged || wispsRebuilt) {
        var children = this.wispsGroup.children;
        var wispTint = this.lastWispTint || accent;
        for (var k = 0; k < children.length; k++) {
          children[k].setAttribute('fill', k % 2 === 0 ? wispTint : accent);
        }
      }
    }
  };

  ns.LanternController = LanternController;
})((window.SoulHarvester = window.SoulHarvester || {}));
