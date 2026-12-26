(function (ns) {
  'use strict';

  var MAX_AMBIENT_DESKTOP = 28;
  var MAX_AMBIENT_LOW = 26;
  var MAX_AMBIENT_REDUCED = 14;
  var MAX_BURST_PARTICLES = 96;
  var SPRITE_SIZE = 64;
  var BURST_SPRITE_SIZE = 32;
  var RENDER_SCALE = 0.6;

  function getAmbientBudget(reduced) {
    if (reduced) return MAX_AMBIENT_REDUCED;
    var cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8;
    var narrow = typeof window !== 'undefined' && window.innerWidth < 768;
    return cores <= 4 || narrow ? MAX_AMBIENT_LOW : MAX_AMBIENT_DESKTOP;
  }

  function buildGlowSprite(color, fadeColor, size) {
    var dim = size || SPRITE_SIZE;
    var off = document.createElement('canvas');
    off.width = dim;
    off.height = dim;
    var octx = off.getContext('2d');
    var half = dim * 0.5;
    var grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, color);
    grad.addColorStop(1, fadeColor);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, dim, dim);
    return off;
  }

  function MistCanvasController(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d', { alpha: true }) : null;
    this.tiltLevel = 5;
    this.accent = '#2de2b3';
    this.accentTint = '#5efce8';
    this.accentFade = 'rgba(45, 226, 179, 0)';
    this.spriteMain = null;
    this.spriteTint = null;
    this.colorSprites = {};
    this._tintCache = {};
    this.particles = [];
    this.burstParticles = [];
    this.shockwaves = [];
    this.animId = 0;
    this._resizeTimer = 0;
    this._lastDraw = 0;
    this.viewW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    this.viewH = typeof window !== 'undefined' ? window.innerHeight : 720;
    this._bounds = { left: 0, top: 0, scaleX: 1, scaleY: 1 };
    this.drawFrame = null;
    this.lastFrameTime = 0;
    this.reducedMotion = ns.utils.prefersReducedMotion();

    if (this.canvas && this.ctx) {
      this.rebuildSprites();
      this.init();
    }
  }

  MistCanvasController.prototype.getGlowSprite = function (color) {
    var key = color || this.accent;
    if (this.colorSprites[key]) return this.colorSprites[key];
    var rgb = ns.utils.hexToRgb(key);
    var sprite = buildGlowSprite(key, 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', 0)', BURST_SPRITE_SIZE);
    this.colorSprites[key] = sprite;
    return sprite;
  };

  MistCanvasController.prototype.rebuildSprites = function () {
    this.spriteMain = buildGlowSprite(this.accent, this.accentFade);
    this.spriteTint = buildGlowSprite(this.accentTint, this.accentFade);
  };

  MistCanvasController.prototype.setTiltLevel = function (level) {
    this.tiltLevel = level;
  };

  MistCanvasController.prototype.syncBounds = function () {
    if (!this.canvas) return;
    var rect = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : null;
    this._bounds = {
      left: rect ? rect.left : 0,
      top: rect ? rect.top : 0,
      scaleX: rect && rect.width ? this.viewW / rect.width : 1,
      scaleY: rect && rect.height ? this.viewH / rect.height : 1,
    };
  };

  MistCanvasController.prototype.resizeBacking = function () {
    if (!this.canvas || !this.ctx) return;
    this.viewW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    this.viewH = typeof window !== 'undefined' ? window.innerHeight : 720;
    this.canvas.width = Math.max(1, Math.round(this.viewW * RENDER_SCALE));
    this.canvas.height = Math.max(1, Math.round(this.viewH * RENDER_SCALE));
    if (typeof this.ctx.setTransform === 'function') {
      this.ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    }
    this.syncBounds();
  };

  MistCanvasController.prototype.getWispTint = function (primary, ratio, fallback) {
    var key = primary + '|' + ratio;
    if (this._tintCache[key]) return this._tintCache[key];
    var tint = ns.utils && ns.utils.mixWithWhite ? ns.utils.mixWithWhite(primary, ratio) : fallback;
    this._tintCache[key] = tint;
    return tint;
  };

  MistCanvasController.prototype.capBurstParticles = function () {
    if (this.burstParticles.length > MAX_BURST_PARTICLES) {
      this.burstParticles.splice(0, this.burstParticles.length - MAX_BURST_PARTICLES);
    }
  };

  MistCanvasController.prototype.setAccent = function (accent) {
    var nextAccent = accent || '#2de2b3';
    if (nextAccent === this.accent && this.spriteMain && this.spriteTint) return;
    var rgb = ns.utils.hexToRgb(nextAccent);
    this.accent = nextAccent;
    this.accentTint = ns.utils.mixWithWhite(this.accent, 0.42);
    this.accentFade = 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', 0)';
    this.rebuildSprites();
  };

  MistCanvasController.prototype.resetAmbient = function (p, randomY) {
    var w = this.viewW;
    var h = this.viewH;
    p.x = Math.random() * w;
    p.y = randomY ? Math.random() * h : h + 20;
    p.vx = (Math.random() - 0.5) * 0.35;
    p.vy = -(0.35 + Math.random() * 0.85);
    p.size = 1.5 + Math.random() * 3.5;
    p.alpha = 0.15 + Math.random() * 0.45;
    p.phase = Math.random() * Math.PI * 2;
    p.isTint = Math.random() <= 0.3;
    return p;
  };

  MistCanvasController.prototype.spawnAmbient = function (randomY) {
    return this.resetAmbient({}, randomY);
  };

  MistCanvasController.prototype.emitShockwave = function (cx, cy, r0, r1, alpha, color) {
    this.shockwaves.push({ x: cx, y: cy, radius: r0, targetRadius: r1, alpha: alpha, color: color });
  };

  MistCanvasController.prototype.emitVortex = function (cx, cy, cfg) {
    var count = this.reducedMotion ? Math.ceil(cfg.count * 0.45) : cfg.count;
    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + Math.random() * (cfg.jitter || 0.3);
      var dist = cfg.distMin + Math.random() * cfg.distSpread;
      var spd = cfg.speedMin + Math.random() * cfg.speedSpread;
      this.burstParticles.push({
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: -Math.cos(angle) * spd,
        vy: -Math.sin(angle) * spd,
        size: cfg.sizeMin + Math.random() * cfg.sizeSpread,
        alpha: cfg.alpha || 0.95,
        decay: cfg.decayMin + Math.random() * cfg.decaySpread,
        color: cfg.pickColor(i),
        mode: 'vortex',
        targetX: cx,
        targetY: cy,
      });
    }
  };

  MistCanvasController.prototype.emitRadial = function (cx, cy, cfg) {
    var count = this.reducedMotion ? Math.ceil(cfg.count * 0.42) : cfg.count;
    var spreadPos = cfg.posJitter || 0;
    for (var i = 0; i < count; i++) {
      var angle = cfg.even ? (Math.PI * 2 * i) / count + Math.random() * (cfg.angleJitter || 0) : Math.random() * Math.PI * 2;
      var spd = cfg.speedMin + Math.random() * cfg.speedSpread;
      this.burstParticles.push({
        x: cx + (Math.random() - 0.5) * spreadPos,
        y: cy + (Math.random() - 0.5) * spreadPos,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: cfg.sizeMin + Math.random() * cfg.sizeSpread,
        alpha: cfg.alpha || 0.95,
        decay: cfg.decayMin + Math.random() * (cfg.decaySpread || 0),
        color: cfg.pickColor(i),
        mode: cfg.mode || 'shard',
      });
    }
  };

  MistCanvasController.prototype.emitViegoWave = function (waveIndex) {
    if (!this.canvas) return;
    var w = this.viewW;
    var h = this.viewH;
    var cx = w * 0.5;
    var cy = h * 0.5;
    var perWave = this.reducedMotion ? 12 : 28;
    for (var k = 0; k < perWave; k++) {
      var dir = (k + waveIndex) % 8;
      var sx, sy;
      if (dir === 0) { sx = -30 - Math.random() * 60; sy = Math.random() * h; }
      else if (dir === 1) { sx = w + 30 + Math.random() * 60; sy = Math.random() * h; }
      else if (dir === 2) { sx = Math.random() * w; sy = -30 - Math.random() * 60; }
      else if (dir === 3) { sx = Math.random() * w; sy = h + 30 + Math.random() * 60; }
      else if (dir === 4) { sx = -20; sy = -20; }
      else if (dir === 5) { sx = w + 20; sy = -20; }
      else if (dir === 6) { sx = -20; sy = h + 20; }
      else { sx = w + 20; sy = h + 20; }

      var dx = cx - sx;
      var dy = cy - sy;
      var dist = Math.max(1, Math.hypot(dx, dy));
      var spd = (dist / 52) * (0.8 + Math.random() * 0.48);
      this.burstParticles.push({
        x: sx,
        y: sy,
        vx: (dx / dist) * spd,
        vy: (dy / dist) * spd,
        size: 3.2 + Math.random() * 5.4,
        alpha: 0.92,
        decay: 0.015 + Math.random() * 0.008,
        color: k % 6 === 0 ? '#3aa88b' : k % 3 === 0 ? '#0d6b54' : k % 2 === 0 ? '#04241e' : '#030d10',
        mode: 'vortex',
        targetX: cx,
        targetY: cy,
      });
    }
  };

  MistCanvasController.prototype.toCanvasCoords = function (clientX, clientY) {
    if (!this._bounds) return { x: clientX, y: clientY };
    return {
      x: (clientX - this._bounds.left) * this._bounds.scaleX,
      y: (clientY - this._bounds.top) * this._bounds.scaleY,
    };
  };

  MistCanvasController.prototype.emitWispTrail = function (clientX, clientY, vx, vy, accentColor) {
    if (!this.canvas || this.reducedMotion) return;
    var pt = this.toCanvasCoords(clientX, clientY);
    var cx = pt.x;
    var cy = pt.y;
    var primary = accentColor || this.accent || '#2de2b3';
    var tint = ns.utils && ns.utils.mixWithWhite ? ns.utils.mixWithWhite(primary, 0.58) : '#99f6e4';
    var driftX = -(Number(vx) || 0) * 0.14;
    var driftY = -(Number(vy) || 0) * 0.14;

    // 1 soft mist mote + 1 bright rising ember spark
    for (var i = 0; i < 2; i++) {
      var isSpark = i === 1;
      this.burstParticles.push({
        x: cx + (Math.random() - 0.5) * (isSpark ? 10 : 16),
        y: cy + (Math.random() - 0.5) * (isSpark ? 10 : 14),
        vx: driftX + (Math.random() - 0.5) * (isSpark ? 0.9 : 0.45),
        vy: driftY - (isSpark ? 0.45 + Math.random() * 0.65 : 0.2 + Math.random() * 0.35),
        size: isSpark ? 1.4 + Math.random() * 1.9 : 3.2 + Math.random() * 3.4,
        alpha: isSpark ? 0.88 : 0.44,
        decay: isSpark ? 0.022 + Math.random() * 0.014 : 0.014 + Math.random() * 0.01,
        color: isSpark ? (Math.random() < 0.45 ? '#ffffff' : tint) : primary,
        mode: 'ember',
      });
    }
    if (this.burstParticles.length > MAX_BURST_PARTICLES) {
      this.burstParticles.splice(0, this.burstParticles.length - MAX_BURST_PARTICLES);
    }
    if (typeof this.resume === 'function') this.resume();
  };

  MistCanvasController.prototype.emitWispBurst = function (clientX, clientY, accentColor) {
    if (!this.canvas) return;
    var pt = this.toCanvasCoords(clientX, clientY);
    var cx = pt.x;
    var cy = pt.y;
    var primary = accentColor || this.accent || '#2de2b3';
    var tint = ns.utils && ns.utils.mixWithWhite ? ns.utils.mixWithWhite(primary, 0.55) : '#a7f3d0';
    this.emitShockwave(cx, cy, 8, 92, 0.72, primary);
    this.emitRadial(cx, cy, {
      count: 26,
      even: false,
      posJitter: 12,
      speedMin: 1.8,
      speedSpread: 4.4,
      sizeMin: 2.2,
      sizeSpread: 3.6,
      alpha: 0.95,
      decayMin: 0.018,
      decaySpread: 0.016,
      pickColor: function (idx) {
        return idx % 3 === 0 ? '#ffffff' : idx % 2 === 0 ? tint : primary;
      },
      mode: 'shard',
    });
    if (this.burstParticles.length > MAX_BURST_PARTICLES) {
      this.burstParticles.splice(0, this.burstParticles.length - MAX_BURST_PARTICLES);
    }
    if (typeof this.resume === 'function') this.resume();
  };

  MistCanvasController.prototype.triggerBurst = function (ritualId) {
    if (!this.canvas) return;
    var w = this.viewW;
    var h = this.viewH;
    var cx = w * 0.5;
    var cy = h * 0.5;
    var maxDim = Math.max(w, h);
    var i;

    if (ritualId === 'lantern') {
      this.emitVortex(cx, cy, {
        count: 48, distMin: 160, distSpread: 280, speedMin: 2.5, speedSpread: 2.5,
        sizeMin: 2, sizeSpread: 4, decayMin: 0.015, decaySpread: 0.01,
        pickColor: function (idx) { return idx % 3 === 0 ? '#8efce4' : '#2de2b3'; },
      });
      this.emitShockwave(cx, cy, 260, 18, 0.7, '#2de2b3');
    } else if (ritualId === 'shatter') {
      this.emitRadial(cx, cy, {
        count: 64, posJitter: 40, speedMin: 3, speedSpread: 9, sizeMin: 2.5, sizeSpread: 5,
        alpha: 1, decayMin: 0.016, decaySpread: 0.014,
        pickColor: function (idx) { return idx % 3 === 0 ? '#fca5a5' : '#ef4444'; },
      });
      this.emitShockwave(cx, cy, 16, 340, 0.85, '#ef4444');
    } else if (ritualId === 'iron_curse') {
      var fallCount = this.reducedMotion ? 22 : 52;
      for (i = 0; i < fallCount; i++) {
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * 320,
          y: cy - 80 + Math.random() * 80,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 2.2 + Math.random() * 4.5,
          size: 2.5 + Math.random() * 4.5,
          alpha: 0.95,
          decay: 0.014 + Math.random() * 0.01,
          color: i % 3 === 0 ? '#e0824a' : '#b45309',
          mode: 'fall',
        });
      }
      this.emitShockwave(cx, cy, 20, 280, 0.75, '#c86d3b');
    } else if (ritualId === 'realm_of_death') {
      this.emitVortex(cx, cy, {
        count: 60, jitter: 0.25, distMin: 140, distSpread: 260, speedMin: 2.2, speedSpread: 2.8,
        sizeMin: 2.5, sizeSpread: 4.5, alpha: 0.98, decayMin: 0.013, decaySpread: 0.01,
        pickColor: function (idx) { return idx % 3 === 0 ? '#c4d4cd' : idx % 2 === 0 ? '#769487' : '#596661'; },
      });
      this.emitShockwave(cx, cy, 300, 24, 0.9, '#769487');
      this.emitShockwave(cx, cy, 18, 320, 0.72, '#c084fc');
    } else if (ritualId === 'kalista_save') {
      var maxR = Math.hypot(cx, cy) * 1.08;
      var swirlCount = this.reducedMotion ? 28 : 64;
      for (i = 0; i < swirlCount; i++) {
        var fromLeft = i % 2 === 0;
        var startAngle = (fromLeft ? Math.PI : 0) + (Math.random() - 0.5) * 1.15;
        var startRadius = maxR * (0.62 + Math.random() * 0.42);
        var px = cx + Math.cos(startAngle) * startRadius;
        var py = cy + Math.sin(startAngle) * startRadius;
        this.burstParticles.push({
          x: px, y: py, prevX: px, prevY: py, vx: 0, vy: 0,
          radius: startRadius, angle: startAngle,
          radialSpeed: 5.5 + Math.random() * 6.5,
          angularSpeed: (0.032 + Math.random() * 0.038) * (fromLeft ? 1 : -1),
          size: 3.5 + Math.random() * 6.5, alpha: 0.98,
          decay: 0.0085 + Math.random() * 0.006,
          color: i % 4 === 0 ? '#ecfeff' : i % 2 === 0 ? '#17c3d1' : '#0891b2',
          mode: 'swirl', targetX: cx, targetY: cy,
        });
      }
      this.emitShockwave(cx, cy, 26, maxDim * 0.52, 0.92, '#17c3d1');
      this.emitShockwave(cx, cy, 14, maxDim * 0.34, 0.8, '#a5f3fc');
    } else if (ritualId === 'kindred_respite') {
      this.emitRadial(cx, cy, {
        count: 72, posJitter: 44, speedMin: 3.4, speedSpread: 11, sizeMin: 2.4, sizeSpread: 5.2,
        alpha: 0.98, decayMin: 0.011, decaySpread: 0.01, mode: 'spark',
        pickColor: function (idx) { return idx % 3 === 0 ? '#ffffff' : idx % 2 === 0 ? '#7dd3fc' : '#38bdf8'; },
      });
      this.emitShockwave(cx, cy, 22, maxDim * 0.55, 0.94, '#f8fafc');
      this.emitShockwave(cx, cy, 12, maxDim * 0.38, 0.88, '#38bdf8');
    } else if (ritualId === 'senna_absolution') {
      this.emitRadial(cx, cy, {
        count: 68, posJitter: 36, speedMin: 3.6, speedSpread: 11, sizeMin: 2.4, sizeSpread: 5.0,
        alpha: 0.98, decayMin: 0.011, decaySpread: 0.01, mode: 'spark',
        pickColor: function (idx) { return idx % 3 === 0 ? '#ede3cc' : idx % 2 === 0 ? '#c89b3c' : '#7c5819'; },
      });
      this.emitShockwave(cx, cy, 22, maxDim * 0.55, 0.9, '#c89b3c');
      this.emitShockwave(cx, cy, 12, maxDim * 0.36, 0.78, '#ede3cc');
    } else if (ritualId === 'karthus_requiem') {
      var pillarCount = this.reducedMotion ? 26 : 64;
      for (i = 0; i < pillarCount; i++) {
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * Math.min(220, w * 0.28),
          y: -20 - Math.random() * (h * 0.45),
          vx: (Math.random() - 0.5) * 1.4,
          vy: 9 + Math.random() * 14,
          size: 2.8 + Math.random() * 5.2, alpha: 0.96,
          decay: 0.011 + Math.random() * 0.008,
          color: i % 4 === 0 ? '#bbf7d0' : i % 2 === 0 ? '#16804a' : '#0b4a2b',
          mode: 'spark',
        });
      }
      this.emitRadial(cx, cy, {
        count: 52, posJitter: 32, speedMin: 3.2, speedSpread: 11.5, sizeMin: 2.6, sizeSpread: 4.8,
        decayMin: 0.013, decaySpread: 0.01, mode: 'spark',
        pickColor: function (idx) { return idx % 3 === 0 ? '#dcfce7' : idx % 2 === 0 ? '#16804a' : '#062e1a'; },
      });
      this.emitShockwave(cx, cy, 22, maxDim * 0.56, 0.95, '#16804a');
      this.emitShockwave(cx, cy, 10, maxDim * 0.36, 0.8, '#86efac');
    } else if (ritualId === 'viego_domination') {
      var self = this;
      this.emitViegoWave(0);
      [360, 740, 1120].forEach(function (delay, idx) {
        setTimeout(function () { self.emitViegoWave(idx + 1); }, delay);
      });
    } else if (ritualId === 'viego_explosion') {
      var jetCount = 12;
      var jetAngles = [];
      for (var j = 0; j < jetCount; j++) {
        jetAngles.push((Math.PI * 2 * j) / jetCount + (Math.random() - 0.5) * 0.32);
      }
      var blastCount = this.reducedMotion ? 36 : 92;
      for (i = 0; i < blastCount; i++) {
        var isCore = i % 4 === 0;
        var bAngle = jetAngles[i % jetCount] + (Math.random() - 0.5) * (isCore ? 0.85 : 0.22);
        var boost = i % 3 === 0 ? 1.4 : i % 2 === 0 ? 1.05 : 0.72;
        var bSpeed = isCore ? 2.2 + Math.random() * 6.4 : (5.4 + Math.random() * 14) * boost;
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * 30, y: cy + (Math.random() - 0.5) * 30,
          vx: Math.cos(bAngle) * bSpeed, vy: Math.sin(bAngle) * bSpeed,
          size: isCore ? 5.5 + Math.random() * 8 : 2.4 + Math.random() * 5.2,
          alpha: isCore ? 0.76 : 0.98,
          decay: isCore ? 0.017 + Math.random() * 0.01 : 0.015 + Math.random() * 0.012,
          color: i % 7 === 0 ? '#7ef0d0' : i % 3 === 0 ? '#117a60' : i % 2 === 0 ? '#052922' : '#030d10',
          mode: isCore ? 'spark' : 'shard',
        });
      }
    } else if (ritualId === 'viego_echo') {
      this.emitRadial(cx, cy, {
        count: 56, even: true, angleJitter: 0.25, posJitter: 28, speedMin: 2.8, speedSpread: 7.8,
        sizeMin: 2.2, sizeSpread: 4.4, decayMin: 0.014, decaySpread: 0.01,
        pickColor: function (idx) { return idx % 3 === 0 ? '#3aa88b' : idx % 2 === 0 ? '#0d6b54' : '#04161a'; },
      });
      this.emitShockwave(cx, cy, 18, maxDim * 0.44, 0.84, '#0d6b54');
      this.emitShockwave(cx, cy, 10, maxDim * 0.3, 0.76, '#3aa88b');
    } else {
      this.emitRadial(cx, cy, {
        count: 42, even: true, speedMin: 1.6, speedSpread: 3.8, sizeMin: 2, sizeSpread: 3.5,
        alpha: 0.9, decayMin: 0.02,
        pickColor: function (idx) { return idx % 2 === 0 ? '#38bdf8' : '#7dd3fc'; },
      });
      this.emitShockwave(cx, cy, 220, 8, 0.85, '#38bdf8');
    }

    this.capBurstParticles();
    this.resume();
  };

  MistCanvasController.prototype.isOverlayPausingAmbient = function () {
    if (this.burstParticles.length > 0 || this.shockwaves.length > 0) return false;
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return false;
    return (
      document.body.classList.contains('reap-stage-open') ||
      document.body.classList.contains('reap-calm-open') ||
      document.body.classList.contains('modal-open')
    );
  };

  MistCanvasController.prototype.resume = function () {
    if (!this.canvas || !this.ctx || !this.drawFrame) return;
    if (document.hidden || this.isOverlayPausingAmbient()) return;
    if (!this.animId) {
      this.lastFrameTime = 0;
      this.animId = requestAnimationFrame(this.drawFrame);
    }
  };

  MistCanvasController.prototype.init = function () {
    var self = this;
    var resizeTimer = null;
    this._onResize = function () {
      if (self._resizeTimer) clearTimeout(self._resizeTimer);
      self._resizeTimer = setTimeout(function () {
        self._resizeTimer = 0;
        self.resizeBacking();
      }, 60);
    };
    this.resizeBacking();
    window.addEventListener('resize', this._onResize, { passive: true });

    var targetCount = getAmbientBudget(this.reducedMotion);
    for (var i = 0; i < targetCount; i++) this.particles.push(this.spawnAmbient(true));

    var draw = function (now) {
      if (document.hidden || self.isOverlayPausingAmbient()) {
        self.animId = 0;
        self.lastFrameTime = 0;
        return;
      }
      var hasBurst = self.burstParticles.length > 0 || self.shockwaves.length > 0;
      var stageOpen = Boolean(document.body && document.body.classList && document.body.classList.contains('reap-stage-open'));
      var elevated = Boolean(
        document.body &&
          document.body.classList &&
          (document.body.classList.contains('kalista-intervening') || document.body.classList.contains('viego-intervening'))
      );
      var minInterval = hasBurst ? (stageOpen && !elevated ? 45 : 22) : 45;
      if (typeof now === 'number' && now - (self._lastDraw || 0) < minInterval) {
        self.animId = requestAnimationFrame(draw);
        return;
      }
      self._lastDraw = now;
      var dt = 1;
      if (self.lastFrameTime > 0 && typeof now === 'number') {
        dt = Math.min(2.5, Math.max(0.25, (now - self.lastFrameTime) / 16.6667));
      }
      self.lastFrameTime = typeof now === 'number' ? now : performance.now();

      var w = self.viewW;
      var h = self.viewH;
      var ctx = self.ctx;
      ctx.clearRect(0, 0, w, h);

      if (!stageOpen) {
        var speedMult = (0.45 + self.tiltLevel * 0.18) * dt;
        for (var idx = 0; idx < self.particles.length; idx++) {
          var p = self.particles[idx];
          p.phase += 0.02 * speedMult;
          p.x += (p.vx + Math.sin(p.phase) * 0.35) * speedMult;
          p.y += p.vy * speedMult;
          if (p.y < -30 || p.x < -30 || p.x > w + 30) {
            self.resetAmbient(p, false);
            continue;
          }
          var drawR = p.size * 4;
          ctx.globalAlpha = p.alpha;
          ctx.drawImage(p.isTint ? self.spriteTint : self.spriteMain, p.x - drawR, p.y - drawR, drawR * 2, drawR * 2);
        }
      }

      var writeIdx = 0;
      var dampVortex = Math.pow(0.94, dt);
      var dampShard = Math.pow(0.96, dt);

      for (var bi = 0; bi < self.burstParticles.length; bi++) {
        var bp = self.burstParticles[bi];
        if (bp.mode === 'swirl') {
          bp.prevX = bp.x;
          bp.prevY = bp.y;
          bp.radius = Math.max(0, bp.radius - bp.radialSpeed * dt);
          bp.angle += bp.angularSpeed * (1 + (1 - Math.min(1, bp.radius / 500)) * 1.4) * dt;
          bp.x = bp.targetX + Math.cos(bp.angle) * bp.radius;
          bp.y = bp.targetY + Math.sin(bp.angle) * bp.radius;
          bp.alpha -= (bp.radius < 14 ? bp.decay * 3.2 : bp.decay) * dt;
          if (bp.alpha <= 0.02) continue;

          ctx.lineCap = 'round';
          ctx.strokeStyle = bp.color;
          ctx.globalAlpha = bp.alpha * 0.65;
          ctx.lineWidth = bp.size * 1.15;
          ctx.beginPath(); ctx.moveTo(bp.prevX, bp.prevY); ctx.lineTo(bp.x, bp.y); ctx.stroke();

          var swirlSprite = self.getGlowSprite(bp.color);
          var sr = bp.size * 1.4;
          ctx.globalAlpha = bp.alpha;
          ctx.drawImage(swirlSprite, bp.x - sr, bp.y - sr, sr * 2, sr * 2);
          self.burstParticles[writeIdx++] = bp;
          continue;
        }

        if (bp.mode === 'vortex') {
          bp.vx = (bp.vx + (bp.targetX - bp.x) * 0.004 * dt) * dampVortex;
          bp.vy = (bp.vy + (bp.targetY - bp.y) * 0.004 * dt) * dampVortex;
        } else if (bp.mode === 'shard') {
          bp.vx *= dampShard;
          bp.vy *= dampShard;
        } else if (bp.mode === 'fall') {
          bp.vy += 0.08 * dt;
        }

        bp.x += bp.vx * dt;
        bp.y += bp.vy * dt;
        bp.alpha -= bp.decay * dt;
        if (bp.alpha <= 0.02) continue;

        var sprite = self.getGlowSprite(bp.color);
        if (bp.mode === 'shard') {
          var glowR = bp.size * 2.1;
          ctx.globalAlpha = bp.alpha * 0.48;
          ctx.drawImage(sprite, bp.x - glowR, bp.y - glowR, glowR * 2, glowR * 2);
          ctx.fillStyle = bp.color;
          ctx.globalAlpha = bp.alpha;
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - bp.size);
          ctx.lineTo(bp.x + bp.size * 0.8, bp.y);
          ctx.lineTo(bp.x, bp.y + bp.size);
          ctx.lineTo(bp.x - bp.size * 0.8, bp.y);
          ctx.closePath();
          ctx.fill();
        } else {
          var sparkR = bp.size * 2.3;
          ctx.globalAlpha = bp.alpha * 0.85;
          ctx.drawImage(sprite, bp.x - sparkR, bp.y - sparkR, sparkR * 2, sparkR * 2);
        }
        self.burstParticles[writeIdx++] = bp;
      }
      self.burstParticles.length = writeIdx;

      var swWrite = 0;
      var swLerp = 1 - Math.pow(0.9, dt);
      for (var si = 0; si < self.shockwaves.length; si++) {
        var sw = self.shockwaves[si];
        sw.radius += (sw.targetRadius - sw.radius) * swLerp;
        sw.alpha -= 0.02 * dt;
        if (sw.alpha <= 0.02) continue;
        var r = Math.max(2, sw.radius);
        ctx.strokeStyle = sw.color;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.globalAlpha = sw.alpha * 0.28;
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.globalAlpha = sw.alpha;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        self.shockwaves[swWrite++] = sw;
      }
      self.shockwaves.length = swWrite;
      ctx.globalAlpha = 1;

      self.animId = document.hidden || self.isOverlayPausingAmbient() ? 0 : requestAnimationFrame(draw);
    };
    this.drawFrame = draw;

    this._onVisibilityChange = function () {
      if (document.hidden) {
        if (self.animId) { cancelAnimationFrame(self.animId); self.animId = 0; }
        self.lastFrameTime = 0;
      } else {
        self.resume();
      }
    };

    document.addEventListener('visibilitychange', this._onVisibilityChange);
    if (!document.hidden && !this.isOverlayPausingAmbient()) this.animId = requestAnimationFrame(draw);
  };

  ns.MistCanvasController = MistCanvasController;
})((window.SoulHarvester = window.SoulHarvester || {}));
