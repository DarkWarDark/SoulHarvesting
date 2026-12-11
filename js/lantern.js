(function (ns) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function LanternController() {
    this.wrap = document.getElementById('lantern-wrap');
    this.svg = document.getElementById('lantern-svg');
    this.wispsGroup = document.getElementById('lantern-wisps');
    this.counterText = document.getElementById('lantern-counter-text');
    this.coreStopMid = document.getElementById('core-stop-mid');
    this.edgeStopTop = document.getElementById('edge-stop-top');
    this.chainAccent = document.getElementById('lantern-chain-accent');
    this.crownLine = document.getElementById('lantern-crown-line');
    this.glass = document.getElementById('lantern-glass');
    this.ribGlow = document.getElementById('lantern-rib-glow');
    this.bottomSpike = document.getElementById('lantern-bottom-spike');
    this.gem = document.getElementById('lantern-gem');
  }

  LanternController.prototype.update = function (opts) {
    var soulCount = opts.soulCount || 0;
    var tiltLevel = opts.tiltLevel || 5;
    var accent = opts.accent || '#2de2b3';
    var isReaping = Boolean(opts.isReaping);

    if (this.wrap) {
      var pulseDuration = Math.max(0.85, 3.2 - tiltLevel * 0.22).toFixed(2) + 's';
      this.wrap.style.setProperty('--lantern-accent', accent);
      this.wrap.style.setProperty('--pulse-duration', pulseDuration);
      this.wrap.classList.toggle('lantern-reaping', isReaping);
    }

    if (this.svg) {
      this.svg.setAttribute(
        'aria-label',
        'Shadow Isles Soul Lantern holding ' + soulCount + ' harvested souls'
      );
    }

    if (this.coreStopMid) this.coreStopMid.setAttribute('stop-color', accent);
    if (this.edgeStopTop) this.edgeStopTop.setAttribute('stop-color', accent);
    if (this.chainAccent) this.chainAccent.setAttribute('stroke', accent);
    if (this.crownLine) this.crownLine.setAttribute('stroke', accent);
    if (this.glass) this.glass.setAttribute('stroke', accent);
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
        circle.setAttribute('fill', idx % 2 === 0 ? '#a7fff0' : accent);
        circle.setAttribute('class', 'trapped-wisp');
        circle.style.animationDelay = idx * 0.25 + 's';
        this.wispsGroup.appendChild(circle);
      }
    }
  };

  ns.LanternController = LanternController;
})((window.SoulHarvester = window.SoulHarvester || {}));
