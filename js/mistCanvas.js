(function (ns) {
  'use strict';

  var MAX_AMBIENT_DESKTOP = 44;
  var MAX_AMBIENT_LOW = 26;
  var MAX_AMBIENT_REDUCED = 14;
  var SPRITE_SIZE = 64;

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function getAmbientBudget() {
    if (prefersReducedMotion()) return MAX_AMBIENT_REDUCED;
    var cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8;
    var narrow = typeof window !== 'undefined' && window.innerWidth < 768;
    return cores <= 4 || narrow ? MAX_AMBIENT_LOW : MAX_AMBIENT_DESKTOP;
  }

  function buildGlowSprite(color, fadeColor) {
    var off = document.createElement('canvas');
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    var octx = off.getContext('2d');
    var half = SPRITE_SIZE * 0.5;
    var grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, color);
    grad.addColorStop(1, fadeColor);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    return off;
  }

  function parseHexRgb(hex) {
    var clean = String(hex || '#2de2b3').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return { r: 45, g: 226, b: 179 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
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
    this.particles = [];
    this.burstParticles = [];
    this.shockwaves = [];
    this.animId = 0;
    this.lastFrameTime = 0;
    this.reducedMotion = prefersReducedMotion();

    if (this.canvas && this.ctx) {
      this.rebuildSprites();
      this.init();
    }
  }

  MistCanvasController.prototype.rebuildSprites = function () {
    this.spriteMain = buildGlowSprite(this.accent, this.accentFade);
    this.spriteTint = buildGlowSprite(this.accentTint, this.accentFade);
  };

  MistCanvasController.prototype.setTiltLevel = function (level) {
    this.tiltLevel = level;
  };

  MistCanvasController.prototype.setAccent = function (accent) {
    var rgb = parseHexRgb(accent);
    var rTint = Math.min(255, Math.round(rgb.r + (255 - rgb.r) * 0.42));
    var gTint = Math.min(255, Math.round(rgb.g + (255 - rgb.g) * 0.42));
    var bTint = Math.min(255, Math.round(rgb.b + (255 - rgb.b) * 0.42));

    this.accent = accent || '#2de2b3';
    this.accentTint = 'rgb(' + rTint + ', ' + gTint + ', ' + bTint + ')';
    this.accentFade = 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', 0)';
    this.rebuildSprites();

    for (var i = 0; i < this.particles.length; i++) {
      this.particles[i].color = this.particles[i].isTint ? this.accentTint : this.accent;
    }
  };

  MistCanvasController.prototype.spawnAmbient = function (randomY) {
    var w = this.canvas.width;
    var h = this.canvas.height;
    var isTint = Math.random() <= 0.3;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 20,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.35 + Math.random() * 0.85),
      size: 1.5 + Math.random() * 3.5,
      alpha: 0.15 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      isTint: isTint,
      color: isTint ? this.accentTint : this.accent,
    };
  };

  MistCanvasController.prototype.triggerBurst = function (ritualId) {
    if (!this.canvas) return;
    var w = this.canvas.width;
    var h = this.canvas.height;
    var cx = w * 0.5;
    var cy = h * 0.5;
    var i;

    if (ritualId === 'lantern') {
      for (i = 0; i < 48; i++) {
        var angleL = (Math.PI * 2 * i) / 48 + Math.random() * 0.3;
        var dist = 160 + Math.random() * 280;
        this.burstParticles.push({
          x: cx + Math.cos(angleL) * dist,
          y: cy + Math.sin(angleL) * dist,
          vx: -Math.cos(angleL) * (2.5 + Math.random() * 2.5),
          vy: -Math.sin(angleL) * (2.5 + Math.random() * 2.5),
          size: 2 + Math.random() * 4,
          alpha: 0.95,
          decay: 0.015 + Math.random() * 0.01,
          color: i % 3 === 0 ? '#8efce4' : '#2de2b3',
          mode: 'vortex',
          targetX: cx,
          targetY: cy,
        });
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 260,
        targetRadius: 18,
        alpha: 0.7,
        color: '#2de2b3',
      });
    } else if (ritualId === 'shatter') {
      for (i = 0; i < 64; i++) {
        var angleS = Math.random() * Math.PI * 2;
        var speedS = 3 + Math.random() * 9;
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angleS) * speedS,
          vy: Math.sin(angleS) * speedS,
          size: 2.5 + Math.random() * 5,
          alpha: 1,
          decay: 0.016 + Math.random() * 0.014,
          color: i % 3 === 0 ? '#fca5a5' : '#ef4444',
          mode: 'shard',
        });
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 16,
        targetRadius: 340,
        alpha: 0.85,
        color: '#ef4444',
      });
    } else if (ritualId === 'iron_curse') {
      for (i = 0; i < 52; i++) {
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
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 20,
        targetRadius: 280,
        alpha: 0.75,
        color: '#c86d3b',
      });
    } else if (ritualId === 'realm_of_death') {
      for (i = 0; i < 60; i++) {
        var angleR = (Math.PI * 2 * i) / 60 + Math.random() * 0.25;
        var distR = 140 + Math.random() * 260;
        this.burstParticles.push({
          x: cx + Math.cos(angleR) * distR,
          y: cy + Math.sin(angleR) * distR,
          vx: -Math.cos(angleR) * (2.2 + Math.random() * 2.8),
          vy: -Math.sin(angleR) * (2.2 + Math.random() * 2.8),
          size: 2.5 + Math.random() * 4.5,
          alpha: 0.98,
          decay: 0.013 + Math.random() * 0.01,
          color: i % 3 === 0 ? '#c4d4cd' : i % 2 === 0 ? '#769487' : '#596661',
          mode: 'vortex',
          targetX: cx,
          targetY: cy,
        });
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 300,
        targetRadius: 24,
        alpha: 0.9,
        color: '#769487',
      });
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 18,
        targetRadius: 320,
        alpha: 0.72,
        color: '#c084fc',
      });
    } else if (ritualId === 'kalista_save') {
      // Swirling mist particles spiraling inward from the left & right edges into the center
      var maxR = Math.hypot(cx, cy) * 1.08;
      var swirlCount = this.reducedMotion ? 44 : 110;
      for (i = 0; i < swirlCount; i++) {
        var fromLeft = i % 2 === 0;
        var baseAngle = fromLeft ? Math.PI : 0;
        var angleSpread = (Math.random() - 0.5) * 1.15;
        var startAngle = baseAngle + angleSpread;
        var startRadius = maxR * (0.62 + Math.random() * 0.42);
        var px = cx + Math.cos(startAngle) * startRadius;
        var py = cy + Math.sin(startAngle) * startRadius;
        this.burstParticles.push({
          x: px,
          y: py,
          prevX: px,
          prevY: py,
          vx: 0,
          vy: 0,
          radius: startRadius,
          angle: startAngle,
          radialSpeed: 5.5 + Math.random() * 6.5,
          angularSpeed: (0.032 + Math.random() * 0.038) * (fromLeft ? 1 : 1),
          size: 3.5 + Math.random() * 6.5,
          alpha: 0.98,
          decay: 0.0085 + Math.random() * 0.006,
          color: i % 4 === 0 ? '#ecfeff' : i % 2 === 0 ? '#17c3d1' : '#0891b2',
          mode: 'swirl',
          targetX: cx,
          targetY: cy,
        });
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 26,
        targetRadius: Math.max(this.width, this.height) * 0.52,
        alpha: 0.92,
        color: '#17c3d1',
      });
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 14,
        targetRadius: Math.max(this.width, this.height) * 0.34,
        alpha: 0.8,
        color: '#a5f3fc',
      });
    } else if (ritualId === 'karthus_requiem') {
      // Vertical Requiem sky-beam descent + deep necrotic detonation burst
      var beamCount = this.reducedMotion ? 46 : 115;
      for (i = 0; i < beamCount; i++) {
        var isPillar = i < beamCount * 0.55;
        if (isPillar) {
          var spreadX = (Math.random() - 0.5) * Math.min(220, this.width * 0.28);
          var startY = -20 - Math.random() * (this.height * 0.45);
          this.burstParticles.push({
            x: cx + spreadX,
            y: startY,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 9 + Math.random() * 14,
            size: 2.8 + Math.random() * 5.2,
            alpha: 0.96,
            decay: 0.011 + Math.random() * 0.008,
            color: i % 4 === 0 ? '#bbf7d0' : i % 2 === 0 ? '#16804a' : '#0b4a2b',
            mode: 'spark',
          });
        } else {
          var radAngle = Math.random() * Math.PI * 2;
          var radSpeed = 3.2 + Math.random() * 11.5;
          this.burstParticles.push({
            x: cx + (Math.random() - 0.5) * 32,
            y: cy + (Math.random() - 0.5) * 32,
            vx: Math.cos(radAngle) * radSpeed,
            vy: Math.sin(radAngle) * radSpeed,
            size: 2.6 + Math.random() * 4.8,
            alpha: 0.95,
            decay: 0.013 + Math.random() * 0.01,
            color: i % 3 === 0 ? '#dcfce7' : i % 2 === 0 ? '#16804a' : '#062e1a',
            mode: 'spark',
          });
        }
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 22,
        targetRadius: Math.max(this.width, this.height) * 0.56,
        alpha: 0.95,
        color: '#16804a',
      });
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 10,
        targetRadius: Math.max(w, h) * 0.36,
        alpha: 0.8,
        color: '#86efac',
      });
    } else if (ritualId === 'viego_domination') {
      // Phase 1 (0.0s - 1.85s): Staggered dark Black Mist waves rushing in from ALL sides & corners into center
      var selfCanvas = this;
      var spawnViegoMistWave = function (waveIndex) {
        if (!selfCanvas.canvas) return;
        var ww = selfCanvas.canvas.width;
        var hh = selfCanvas.canvas.height;
        var ccx = ww * 0.5;
        var ccy = hh * 0.5;
        var perWave = selfCanvas.reducedMotion ? 12 : 28;
        for (var k = 0; k < perWave; k++) {
          var dir = (k + waveIndex) % 8; // 8 directions around screen perimeter
          var sx, sy;
          if (dir === 0) { sx = -30 - Math.random() * 60; sy = Math.random() * hh; }
          else if (dir === 1) { sx = ww + 30 + Math.random() * 60; sy = Math.random() * hh; }
          else if (dir === 2) { sx = Math.random() * ww; sy = -30 - Math.random() * 60; }
          else if (dir === 3) { sx = Math.random() * ww; sy = hh + 30 + Math.random() * 60; }
          else if (dir === 4) { sx = -20; sy = -20; }
          else if (dir === 5) { sx = ww + 20; sy = -20; }
          else if (dir === 6) { sx = -20; sy = hh + 20; }
          else { sx = ww + 20; sy = hh + 20; }

          var dxV = ccx - sx;
          var dyV = ccy - sy;
          var distV = Math.max(1, Math.hypot(dxV, dyV));
          var speedV = (distV / 52) * (0.8 + Math.random() * 0.48);
          selfCanvas.burstParticles.push({
            x: sx,
            y: sy,
            vx: (dxV / distV) * speedV,
            vy: (dyV / distV) * speedV,
            size: 3.2 + Math.random() * 5.4,
            alpha: 0.92,
            decay: 0.015 + Math.random() * 0.008,
            color: k % 6 === 0 ? '#3aa88b' : k % 3 === 0 ? '#0d6b54' : k % 2 === 0 ? '#04241e' : '#030d10',
            mode: 'vortex',
            targetX: ccx,
            targetY: ccy,
          });
        }
      };

      spawnViegoMistWave(0);
      setTimeout(function () { spawnViegoMistWave(1); }, 360);
      setTimeout(function () { spawnViegoMistWave(2); }, 740);
      setTimeout(function () { spawnViegoMistWave(3); }, 1120);
    } else if (ritualId === 'viego_explosion') {
      // Phase 2 (1.85s): Asymmetric jagged Ruination Explosion — directional jets & smoky blast plumes (smooth 60fps)
      var jetCount = 12;
      var jetAngles = [];
      for (var j = 0; j < jetCount; j++) {
        jetAngles.push((Math.PI * 2 * j) / jetCount + (Math.random() - 0.5) * 0.32);
      }
      var blastCount = this.reducedMotion ? 36 : 92;
      for (i = 0; i < blastCount; i++) {
        var jetAngle = jetAngles[i % jetCount];
        var isCoreCloud = i % 4 === 0;
        var spread = isCoreCloud ? (Math.random() - 0.5) * 0.85 : (Math.random() - 0.5) * 0.22;
        var bAngle = jetAngle + spread;
        var jetBoost = (i % 3 === 0 ? 1.4 : i % 2 === 0 ? 1.05 : 0.72);
        var bSpeed = isCoreCloud
          ? (2.2 + Math.random() * 6.4)
          : (5.4 + Math.random() * 14) * jetBoost;
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * 30,
          y: cy + (Math.random() - 0.5) * 30,
          vx: Math.cos(bAngle) * bSpeed,
          vy: Math.sin(bAngle) * bSpeed,
          size: isCoreCloud ? (5.5 + Math.random() * 8) : (2.4 + Math.random() * 5.2),
          alpha: isCoreCloud ? 0.76 : 0.98,
          decay: isCoreCloud ? (0.017 + Math.random() * 0.01) : (0.015 + Math.random() * 0.012),
          color: i % 7 === 0 ? '#7ef0d0' : i % 3 === 0 ? '#117a60' : i % 2 === 0 ? '#052922' : '#030d10',
          mode: isCoreCloud ? 'spark' : 'shard',
        });
      }
    } else if (ritualId === 'viego_echo') {
      // Double-soul Ruined Echo dark viridian-obsidian pulse
      var echoCount = this.reducedMotion ? 22 : 56;
      for (i = 0; i < echoCount; i++) {
        var eAngle = (Math.PI * 2 * i) / echoCount + Math.random() * 0.25;
        var eSpeed = 2.8 + Math.random() * 7.8;
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * 28,
          y: cy + (Math.random() - 0.5) * 28,
          vx: Math.cos(eAngle) * eSpeed,
          vy: Math.sin(eAngle) * eSpeed,
          size: 2.2 + Math.random() * 4.4,
          alpha: 0.95,
          decay: 0.014 + Math.random() * 0.01,
          color: i % 3 === 0 ? '#3aa88b' : i % 2 === 0 ? '#0d6b54' : '#04161a',
          mode: 'shard',
        });
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 18,
        targetRadius: Math.max(w, h) * 0.44,
        alpha: 0.84,
        color: '#0d6b54',
      });
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 10,
        targetRadius: Math.max(w, h) * 0.3,
        alpha: 0.76,
        color: '#3aa88b',
      });
    } else {
      for (i = 0; i < 42; i++) {
        var angleM = (Math.PI * 2 * i) / 42;
        var speedM = 1.6 + Math.random() * 3.8;
        this.burstParticles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angleM) * speedM,
          vy: Math.sin(angleM) * speedM,
          size: 2 + Math.random() * 3.5,
          alpha: 0.9,
          decay: 0.02,
          color: i % 2 === 0 ? '#38bdf8' : '#7dd3fc',
          mode: 'shard',
        });
      }
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 220,
        targetRadius: 8,
        alpha: 0.85,
        color: '#38bdf8',
      });
    }
  };

  MistCanvasController.prototype.init = function () {
    var self = this;
    var resize = function () {
      self.canvas.width = window.innerWidth;
      self.canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    var targetCount = getAmbientBudget();
    for (var i = 0; i < targetCount; i++) {
      this.particles.push(this.spawnAmbient(true));
    }

    var draw = function (now) {
      var dt = 1;
      if (self.lastFrameTime > 0 && typeof now === 'number') {
        dt = Math.min(2.5, Math.max(0.25, (now - self.lastFrameTime) / 16.6667));
      }
      self.lastFrameTime = typeof now === 'number' ? now : performance.now();

      var w = self.canvas.width;
      var h = self.canvas.height;
      var ctx = self.ctx;
      ctx.clearRect(0, 0, w, h);

      var speedMult = (0.45 + self.tiltLevel * 0.18) * dt;
      var spriteMain = self.spriteMain;
      var spriteTint = self.spriteTint;

      // 1. Ambient mist particles (zero per-frame gradient allocations — uses cached 64x64 sprites)
      for (var idx = 0; idx < self.particles.length; idx++) {
        var p = self.particles[idx];
        p.phase += 0.02 * speedMult;
        p.x += (p.vx + Math.sin(p.phase) * 0.35) * speedMult;
        p.y += p.vy * speedMult;

        if (p.y < -30 || p.x < -30 || p.x > w + 30) {
          self.particles[idx] = self.spawnAmbient(false);
          continue;
        }

        var drawR = p.size * 4;
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(p.isTint ? spriteTint : spriteMain, p.x - drawR, p.y - drawR, drawR * 2, drawR * 2);
      }

      // 2. Burst particles (in-place compaction, delta-time normalized, zero shadowBlur)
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

          // Fast two-pass glow (soft outer mist trail + crisp core, zero shadowBlur cost)
          ctx.lineCap = 'round';
          ctx.strokeStyle = bp.color;
          ctx.globalAlpha = bp.alpha * 0.28;
          ctx.lineWidth = bp.size * 2.2;
          ctx.beginPath();
          ctx.moveTo(bp.prevX, bp.prevY);
          ctx.lineTo(bp.x, bp.y);
          ctx.stroke();

          ctx.globalAlpha = bp.alpha;
          ctx.lineWidth = bp.size * 0.85;
          ctx.beginPath();
          ctx.moveTo(bp.prevX, bp.prevY);
          ctx.lineTo(bp.x, bp.y);
          ctx.stroke();

          ctx.fillStyle = bp.color;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.size * 0.6, 0, Math.PI * 2);
          ctx.fill();

          self.burstParticles[writeIdx++] = bp;
          continue;
        }

        if (bp.mode === 'vortex') {
          var dx = bp.targetX - bp.x;
          var dy = bp.targetY - bp.y;
          bp.vx = (bp.vx + dx * 0.004 * dt) * dampVortex;
          bp.vy = (bp.vy + dy * 0.004 * dt) * dampVortex;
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

        ctx.fillStyle = bp.color;
        if (bp.mode === 'shard') {
          ctx.globalAlpha = bp.alpha * 0.3;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.size * 1.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = bp.alpha;
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - bp.size);
          ctx.lineTo(bp.x + bp.size * 0.8, bp.y);
          ctx.lineTo(bp.x, bp.y + bp.size);
          ctx.lineTo(bp.x - bp.size * 0.8, bp.y);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.globalAlpha = bp.alpha * 0.28;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.size * 2.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = bp.alpha;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.size, 0, Math.PI * 2);
          ctx.fill();
        }

        self.burstParticles[writeIdx++] = bp;
      }
      self.burstParticles.length = writeIdx;

      // 3. Shockwaves (in-place compaction, delta-time normalized, zero shadowBlur)
      var swWrite = 0;
      var swLerp = 1 - Math.pow(0.9, dt);
      for (var si = 0; si < self.shockwaves.length; si++) {
        var sw = self.shockwaves[si];
        sw.radius += (sw.targetRadius - sw.radius) * swLerp;
        sw.alpha -= 0.02 * dt;
        if (sw.alpha <= 0.02) continue;

        var r = Math.max(2, sw.radius);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = sw.alpha * 0.28;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = sw.alpha;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();

        self.shockwaves[swWrite++] = sw;
      }
      self.shockwaves.length = swWrite;
      ctx.globalAlpha = 1;

      if (!document.hidden) {
        self.animId = requestAnimationFrame(draw);
      } else {
        self.animId = null;
      }
    };

    this.onVisibilityChange = function () {
      if (document.hidden) {
        if (self.animId) {
          cancelAnimationFrame(self.animId);
          self.animId = null;
        }
        self.lastFrameTime = 0;
      } else if (!self.animId) {
        self.lastFrameTime = 0;
        self.animId = requestAnimationFrame(draw);
      }
    };

    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (!document.hidden) {
      this.animId = requestAnimationFrame(draw);
    }
  };

  ns.MistCanvasController = MistCanvasController;
})((window.SoulHarvester = window.SoulHarvester || {}));
