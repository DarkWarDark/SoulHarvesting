(function (ns) {
  'use strict';

  var MAX_AMBIENT = 55;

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
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this.tiltLevel = 5;
    this.accent = '#2de2b3';
    this.accentTint = '#5efce8';
    this.accentFade = 'rgba(45, 226, 179, 0)';
    this.particles = [];
    this.burstParticles = [];
    this.shockwaves = [];
    this.animId = 0;

    if (this.canvas && this.ctx) {
      this.init();
    }
  }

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
      for (i = 0; i < 160; i++) {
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
          color: i % 4 === 0 ? '#ecfeff' : i % 2 === 0 ? '#00e5c3' : '#2dd4bf',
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
        color: '#00e5c3',
      });
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 14,
        targetRadius: Math.max(this.width, this.height) * 0.34,
        alpha: 0.8,
        color: '#ccfbf1',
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

    for (var i = 0; i < MAX_AMBIENT; i++) {
      this.particles.push(this.spawnAmbient(true));
    }

    var draw = function () {
      var w = self.canvas.width;
      var h = self.canvas.height;
      var ctx = self.ctx;
      ctx.clearRect(0, 0, w, h);

      var speedMult = 0.45 + self.tiltLevel * 0.18;

      for (var idx = 0; idx < self.particles.length; idx++) {
        var p = self.particles[idx];
        p.phase += 0.02 * speedMult;
        p.x += (p.vx + Math.sin(p.phase) * 0.35) * speedMult;
        p.y += p.vy * speedMult;

        if (p.y < -30 || p.x < -30 || p.x > w + 30) {
          self.particles[idx] = self.spawnAmbient(false);
          continue;
        }

        var glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 4);
        glow.addColorStop(0, p.color);
        glow.addColorStop(1, self.accentFade);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      self.burstParticles = self.burstParticles.filter(function (bp) {
        if (bp.mode === 'swirl') {
          bp.prevX = bp.x;
          bp.prevY = bp.y;
          bp.radius = Math.max(0, bp.radius - bp.radialSpeed);
          bp.angle += bp.angularSpeed * (1 + (1 - Math.min(1, bp.radius / 500)) * 1.4);
          bp.x = bp.targetX + Math.cos(bp.angle) * bp.radius;
          bp.y = bp.targetY + Math.sin(bp.angle) * bp.radius;
          if (bp.radius < 14) {
            bp.alpha -= bp.decay * 3.2;
          } else {
            bp.alpha -= bp.decay;
          }
          if (bp.alpha <= 0.02) return false;

          ctx.save();
          ctx.globalAlpha = bp.alpha;
          ctx.strokeStyle = bp.color;
          ctx.lineWidth = bp.size * 0.9;
          ctx.lineCap = 'round';
          ctx.shadowColor = bp.color;
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(bp.prevX, bp.prevY);
          ctx.lineTo(bp.x, bp.y);
          ctx.stroke();

          ctx.fillStyle = bp.color;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return true;
        }

        if (bp.mode === 'vortex') {
          var dx = bp.targetX - bp.x;
          var dy = bp.targetY - bp.y;
          bp.vx += dx * 0.004;
          bp.vy += dy * 0.004;
          bp.vx *= 0.94;
          bp.vy *= 0.94;
        } else if (bp.mode === 'shard') {
          bp.vx *= 0.96;
          bp.vy *= 0.96;
        } else if (bp.mode === 'fall') {
          bp.vy += 0.08;
        }

        bp.x += bp.vx;
        bp.y += bp.vy;
        bp.alpha -= bp.decay;
        if (bp.alpha <= 0.02) return false;

        ctx.save();
        ctx.globalAlpha = bp.alpha;
        ctx.fillStyle = bp.color;
        ctx.shadowColor = bp.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        if (bp.mode === 'shard') {
          ctx.moveTo(bp.x, bp.y - bp.size);
          ctx.lineTo(bp.x + bp.size * 0.8, bp.y);
          ctx.lineTo(bp.x, bp.y + bp.size);
          ctx.lineTo(bp.x - bp.size * 0.8, bp.y);
          ctx.closePath();
        } else {
          ctx.arc(bp.x, bp.y, bp.size, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
        return true;
      });

      self.shockwaves = self.shockwaves.filter(function (sw) {
        sw.radius += (sw.targetRadius - sw.radius) * 0.1;
        sw.alpha -= 0.02;
        if (sw.alpha <= 0.02) return false;

        ctx.save();
        ctx.globalAlpha = sw.alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, Math.max(2, sw.radius), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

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
      } else if (!self.animId) {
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
