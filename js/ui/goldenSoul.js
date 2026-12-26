(function (ns) {
  'use strict';

  var GOLDEN_SOUL_STATE_KEY = 'soul_harvester_golden_soul_schedule_v1';
  var FIRST_SPAWN_MIN_MS = 110000;
  var FIRST_SPAWN_SPAN_MS = 20000;
  var REPEAT_SPAWN_MIN_MS = 360000;
  var REPEAT_SPAWN_SPAN_MS = 120000;
  var REPEAT_SPAWN_MAX_MS = REPEAT_SPAWN_MIN_MS + REPEAT_SPAWN_SPAN_MS;
  var FLICKER_DURATION_MS = 3500;
  var FLIGHT_DURATION_MS = 10000;
  var REFORM_DURATION_MS = 820;
  var RENDER_SCALE = 0.5;

  var BUFF_META = {
    golden_frenzy: {
      title: 'GOLDEN FRENZY!',
      desc: 'Next 3 harvests grant 2\u00D7 Souls & 2\u00D7 Mist Essence.',
    },
    golden_essence_x3: {
      title: 'GILDED HARVEST!',
      desc: 'Next harvest grants 3\u00D7 Mist Essence.',
    },
    golden_champ: {
      title: "SOVEREIGN'S CALL!",
      desc: 'Next harvest guarantees a Champion Encounter.',
    },
    golden_souls_3: {
      title: 'SOUL WINDFALL!',
      desc: 'Instantly claimed +3 Souls for the Sanctum.',
    },
  };

  function getGoldSprite(isWhite) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    c.width = 36;
    c.height = 36;
    var ctx = c.getContext && c.getContext('2d');
    if (!ctx) return null;
    var g = ctx.createRadialGradient(18, 18, 0, 18, 18, 18);
    if (isWhite) {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(254,240,138,0.88)');
      g.addColorStop(0.7, 'rgba(250,204,21,0.28)');
      g.addColorStop(1, 'rgba(245,158,11,0)');
    } else {
      g.addColorStop(0, 'rgba(254,249,195,0.95)');
      g.addColorStop(0.3, 'rgba(250,204,21,0.75)');
      g.addColorStop(0.68, 'rgba(217,119,6,0.26)');
      g.addColorStop(1, 'rgba(217,119,6,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 36, 36);
    return c;
  }

  function getGsap() {
    return typeof window !== 'undefined' && window.gsap ? window.gsap : null;
  }

  var _localSoulSprites = null;

  function makeMiniSprite(stops) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var sctx = c.getContext && c.getContext('2d');
    if (!sctx) return null;
    var grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (var i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    return c;
  }

  function getLocalSoulSprites() {
    if (_localSoulSprites) return _localSoulSprites;
    _localSoulSprites = {
      halo: makeMiniSprite([
        [0, 'rgba(254, 240, 138, 0.42)'],
        [0.45, 'rgba(245, 158, 11, 0.16)'],
        [1, 'rgba(180, 83, 9, 0)'],
      ]),
      core: makeMiniSprite([
        [0, 'rgba(255, 255, 255, 1)'],
        [0.28, 'rgba(254, 240, 138, 0.82)'],
        [0.64, 'rgba(245, 158, 11, 0.22)'],
        [1, 'rgba(180, 83, 9, 0)'],
      ]),
      ember: makeMiniSprite([
        [0, 'rgba(255, 255, 255, 0.95)'],
        [0.42, 'rgba(250, 204, 21, 0.65)'],
        [1, 'rgba(245, 158, 11, 0)'],
      ]),
      amber: makeMiniSprite([
        [0, 'rgba(251, 191, 36, 0.75)'],
        [0.52, 'rgba(180, 83, 9, 0.25)'],
        [1, 'rgba(120, 53, 15, 0)'],
      ]),
    };
    return _localSoulSprites;
  }

  function GoldenSoulController(opts) {
    var o = opts || {};
    this.store = o.store || null;
    this.shop = o.shop || null;
    this.profile = o.profile || null;
    this.vault = o.vault || null;
    this.isPaused = typeof o.isPaused === 'function' ? o.isPaused : function () { return false; };
    this.onLocalSoulAward = typeof o.onLocalSoulAward === 'function' ? o.onLocalSoulAward : function () {};
    this.onSyncLantern = typeof o.onSyncLantern === 'function' ? o.onSyncLantern : function () {};

    this.lanternBtn = typeof document !== 'undefined' ? document.getElementById('lantern-wrap') : null;
    this.lanternSvg = typeof document !== 'undefined' ? document.getElementById('lantern-svg') : null;
    this.auraEl = typeof document !== 'undefined' ? document.getElementById('golden-soul-screen-aura') : null;
    this.bannerEl = typeof document !== 'undefined' ? document.getElementById('golden-soul-banner') : null;
    this.badgeEl = typeof document !== 'undefined' ? document.getElementById('golden-soul-buff-badge') : null;
    this.reapCtaBtn = typeof document !== 'undefined' ? document.getElementById('reap-submit-btn') : null;

    this.tickTimerId = null;
    this.phaseTimerId = null;
    this.destroyTimerId = null;
    this.fallTimerId = null;
    this.reformTimerId = null;
    this.joltTimerId = null;
    this.colorTimerId = null;
    this.swingRafId = null;
    this.swingTl = null;
    this.flightTl = null;
    this.hoverTween = null;
    this.soulRafId = null;
    this.btnCanvas = null;
    this.btnCtx = null;
    this.btnParticles = [];
    this.btnRafId = null;
    this.btnResizeHandler = null;
    this.savedPalette = null;
    this.bannerTimerId = null;
    this.flightRafId = null;
    this.fxRafId = null;
    this.fxCanvas = null;
    this.fxCtx = null;
    this.goldSprite = null;
    this.whiteSprite = null;
    this.flashSprite = null;
    this.bannerFadeTimerId = null;
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.activeOrbEl = null;
    this.remainingMs = this.loadInitialRemainingMs();
    this.lastTickAt = Date.now();
    this.active = false;
    this.claiming = false;
    this.isPreviewSpawn = false;
    this.forcedBuffId = null;
    this.instantBadgeTimerId = null;
  }

  function getUtcDayKey(ms) {
    var d = new Date(typeof ms === 'number' ? ms : Date.now());
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  GoldenSoulController.prototype.readSchedule = function () {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem) {
        var raw = localStorage.getItem(GOLDEN_SOUL_STATE_KEY);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_e) {}
    return null;
  };

  GoldenSoulController.prototype.saveSchedule = function (delayMs) {
    var now = Date.now();
    var delay = Math.max(15000, Math.round(Number(delayMs) || this.rollDelay(false)));
    try {
      if (typeof localStorage !== 'undefined' && localStorage.setItem) {
        localStorage.setItem(
          GOLDEN_SOUL_STATE_KEY,
          JSON.stringify({ dayUtc: getUtcDayKey(now), nextAt: now + delay })
        );
      }
    } catch (_e) {}
    return delay;
  };

  GoldenSoulController.prototype.loadInitialRemainingMs = function () {
    var now = Date.now();
    var today = getUtcDayKey(now);
    var saved = this.readSchedule();
    if (saved && saved.dayUtc === today && typeof saved.nextAt === 'number' && isFinite(saved.nextAt)) {
      if (saved.nextAt > now) {
        return Math.max(15000, Math.min(REPEAT_SPAWN_MAX_MS, Math.round(saved.nextAt - now)));
      }
      return this.saveSchedule(this.rollDelay(false));
    }
    return this.saveSchedule(this.rollDelay(true));
  };

  GoldenSoulController.prototype.rollDelay = function (isFirst) {
    if (isFirst) {
      return Math.round(FIRST_SPAWN_MIN_MS + Math.random() * FIRST_SPAWN_SPAN_MS);
    }
    return Math.round(REPEAT_SPAWN_MIN_MS + Math.random() * REPEAT_SPAWN_SPAN_MS);
  };

  GoldenSoulController.prototype.isRemoteMode = function () {
    return Boolean(
      this.profile &&
      typeof this.profile.isRemoteSession === 'function' &&
      this.profile.isRemoteSession() &&
      ns.utils &&
      ns.utils.canUseRemoteHttp &&
      ns.utils.canUseRemoteHttp()
    );
  };

  GoldenSoulController.prototype.getLanternCenter = function () {
    var vw = Math.max(320, window.innerWidth || 1024);
    var vh = Math.max(400, window.innerHeight || 768);
    if (this.lanternBtn && typeof this.lanternBtn.getBoundingClientRect === 'function') {
      var rect = this.lanternBtn.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.52,
        };
      }
    }
    return { x: vw * 0.3, y: vh * 0.35 };
  };

  GoldenSoulController.prototype.ensureFxCanvas = function () {
    if (typeof document === 'undefined' || !document.body) return null;
    if (!this.fxCanvas) {
      var c = document.createElement('canvas');
      c.className = 'golden-soul-canvas';
      c.setAttribute('aria-hidden', 'true');
      document.body.appendChild(c);
      this.fxCanvas = c;
      this.fxCtx = c.getContext ? c.getContext('2d') : null;
      this.goldSprite = getGoldSprite(false);
      this.whiteSprite = getGoldSprite(true);
      this.flashSprite = getGoldSprite(true);
    }
    var w = Math.max(320, window.innerWidth || 1024);
    var h = Math.max(400, window.innerHeight || 768);
    var bw = Math.round(w * RENDER_SCALE);
    var bh = Math.round(h * RENDER_SCALE);
    if (this.fxCanvas.width !== bw || this.fxCanvas.height !== bh) {
      this.fxCanvas.width = bw;
      this.fxCanvas.height = bh;
      this.fxCanvas._logicalW = w;
      this.fxCanvas._logicalH = h;
    }
    if (this.fxCtx && typeof this.fxCtx.setTransform === 'function') {
      this.fxCtx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    }
    return this.fxCtx;
  };

  GoldenSoulController.prototype.removeFxCanvasIfIdle = function () {
    if (this.particles.length || this.rings.length || this.flashes.length) return;
    if (this.fxRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.fxRafId);
      this.fxRafId = null;
    }
    if (this.fxCanvas && this.fxCanvas.parentNode) {
      this.fxCanvas.parentNode.removeChild(this.fxCanvas);
    }
    this.fxCanvas = null;
    this.fxCtx = null;
  };

  GoldenSoulController.prototype.emitParticles = function (x, y, count, opts) {
    var o = opts || {};
    var type = o.type || 'orb';
    var speedMin = typeof o.speedMin === 'number' ? o.speedMin : 0.6;
    var speedMax = typeof o.speedMax === 'number' ? o.speedMax : 3.2;
    var sizeMin = typeof o.sizeMin === 'number' ? o.sizeMin : 8;
    var sizeMax = typeof o.sizeMax === 'number' ? o.sizeMax : 22;
    var lifeMin = typeof o.lifeMin === 'number' ? o.lifeMin : 360;
    var lifeMax = typeof o.lifeMax === 'number' ? o.lifeMax : 820;
    var gravity = typeof o.gravity === 'number' ? o.gravity : 0.03;
    var upBias = typeof o.upBias === 'number' ? o.upBias : 0;
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = speedMin + Math.random() * (speedMax - speedMin);
      this.particles.push({
        type: type,
        x: x + (Math.random() - 0.5) * (o.spread || 8),
        y: y + (Math.random() - 0.5) * (o.spread || 8),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - upBias,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        life: lifeMin + Math.random() * (lifeMax - lifeMin),
        age: 0,
        gravity: gravity,
        drag: typeof o.drag === 'number' ? o.drag : 0.985,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.28,
        white: Boolean(o.whiteChance && Math.random() < o.whiteChance),
      });
    }
    if (this.particles.length > 120) {
      this.particles.splice(0, this.particles.length - 120);
    }
    this.startFxLoop();
  };

  GoldenSoulController.prototype.emitFlash = function (x, y, maxRadius, durationMs) {
    this.flashes.push({
      x: x,
      y: y,
      maxRadius: maxRadius || 160,
      age: 0,
      life: durationMs || 320,
    });
    this.startFxLoop();
  };

  GoldenSoulController.prototype.emitRing = function (x, y, maxRadius, durationMs) {
    this.rings.push({
      x: x,
      y: y,
      radius: 10,
      maxRadius: maxRadius || 160,
      age: 0,
      life: durationMs || 620,
    });
    this.startFxLoop();
  };

  GoldenSoulController.prototype.startFxLoop = function () {
    if (this.fxRafId || typeof requestAnimationFrame !== 'function') return;
    var ctx = this.ensureFxCanvas();
    if (!ctx) return;
    var self = this;
    var last = Date.now();
    var loop = function () {
      var now = Date.now();
      var dt = Math.min(48, Math.max(8, now - last));
      last = now;
      var c = self.fxCtx;
      if (!c || !self.fxCanvas) {
        self.fxRafId = null;
        return;
      }
      var lw = self.fxCanvas._logicalW || Math.max(320, window.innerWidth || 1024);
      var lh = self.fxCanvas._logicalH || Math.max(400, window.innerHeight || 768);
      c.clearRect(0, 0, lw, lh);

      if (self.flashSprite) {
        for (var f = self.flashes.length - 1; f >= 0; f--) {
          var fl = self.flashes[f];
          fl.age += dt;
          var ft = fl.age / fl.life;
          if (ft >= 1) {
            self.flashes.splice(f, 1);
            continue;
          }
          var fr = fl.maxRadius * (0.4 + ft * 0.6);
          c.globalAlpha = Math.max(0, (1 - ft) * 0.9);
          c.drawImage(self.flashSprite, fl.x - fr, fl.y - fr, fr * 2, fr * 2);
        }
      } else {
        self.flashes.length = 0;
      }

      for (var r = self.rings.length - 1; r >= 0; r--) {
        var ring = self.rings[r];
        ring.age += dt;
        var rt = ring.age / ring.life;
        if (rt >= 1) {
          self.rings.splice(r, 1);
          continue;
        }
        var ease = 1 - Math.pow(1 - rt, 3);
        var rad = 12 + (ring.maxRadius - 12) * ease;
        c.globalAlpha = Math.max(0, (1 - rt) * 0.88);
        c.strokeStyle = '#fde047';
        c.lineWidth = Math.max(1, 5 * (1 - rt));
        c.beginPath();
        c.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
        c.stroke();
      }

      c.lineCap = 'round';
      var scaleDt = dt / 16.67;
      for (var i = self.particles.length - 1; i >= 0; i--) {
        var p = self.particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          self.particles.splice(i, 1);
          continue;
        }
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity * scaleDt;
        p.x += p.vx * scaleDt;
        p.y += p.vy * scaleDt;
        p.angle += p.spin * scaleDt;
        var pt = p.age / p.life;
        var alpha = Math.max(0, (1 - pt) * (1 - pt * 0.28));

        if (p.type === 'spark') {
          var tail = 2.6 + p.size * 0.35;
          c.globalAlpha = alpha;
          c.lineWidth = Math.max(1.2, (1 - pt * 0.6) * 2.8);
          c.strokeStyle = p.white ? '#ffffff' : '#fde047';
          c.beginPath();
          c.moveTo(p.x - p.vx * tail, p.y - p.vy * tail);
          c.lineTo(p.x, p.y);
          c.stroke();
        } else if (p.type === 'shard') {
          var s = p.size * (0.65 + (1 - pt) * 0.35);
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.angle);
          c.globalAlpha = alpha;
          c.fillStyle = p.white ? '#fef08a' : '#1e293b';
          c.strokeStyle = p.white ? '#ffffff' : '#f59e0b';
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(0, -s);
          c.lineTo(s * 0.58, s * 0.55);
          c.lineTo(-s * 0.62, s * 0.38);
          c.closePath();
          c.fill();
          c.stroke();
          c.restore();
        } else {
          var sz = p.size * (0.55 + (1 - pt) * 0.55);
          var sprite = p.white ? self.whiteSprite : self.goldSprite;
          if (sprite) {
            c.globalAlpha = alpha;
            c.drawImage(sprite, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
          }
        }
      }
      c.globalAlpha = 1;

      if (!self.particles.length && !self.rings.length && !self.flashes.length) {
        self.fxRafId = null;
        self.removeFxCanvasIfIdle();
        return;
      }
      self.fxRafId = requestAnimationFrame(loop);
    };
    this.fxRafId = requestAnimationFrame(loop);
  };

  GoldenSoulController.prototype.start = function () {
    if (this.tickTimerId) return;
    this.lastTickAt = Date.now();
    this.syncBuffBadge();
    var self = this;
    this.tickTimerId = setInterval(function () {
      var now = Date.now();
      var dt = Math.min(2000, Math.max(0, now - self.lastTickAt));
      self.lastTickAt = now;
      if (self.active) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (self.isPaused()) return;
      self.remainingMs -= dt;
      if (self.remainingMs <= 0) {
        self.triggerSequence();
      }
    }, 500);
  };

  GoldenSoulController.prototype.stop = function () {
    if (this.tickTimerId) {
      clearInterval(this.tickTimerId);
      this.tickTimerId = null;
    }
    this.stopButtonParticles();
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove('golden-frenzy-active');
    }
    if (this.reapCtaBtn && this.reapCtaBtn.classList) {
      this.reapCtaBtn.classList.remove('is-golden-frenzy');
    }
    this.cleanupActive(false, true);
  };

  GoldenSoulController.prototype.hideAura = function () {
    if (!this.auraEl || !this.auraEl.classList) return;
    if (typeof document !== 'undefined' && document.body && document.body.classList && document.body.classList.contains('golden-frenzy-active')) {
      return;
    }
    this.auraEl.classList.remove('is-active', 'is-shatter-flash');
    var self = this;
    setTimeout(function () {
      if (
        !self.active &&
        self.auraEl &&
        self.auraEl.classList &&
        !(typeof document !== 'undefined' && document.body && document.body.classList && document.body.classList.contains('golden-frenzy-active'))
      ) {
        self.auraEl.classList.add('hidden');
      }
    }, 900);
  };

  GoldenSoulController.prototype.reformLantern = function (instant) {
    if (!this.lanternBtn || !this.lanternBtn.classList) return;
    if (this.reformTimerId) {
      clearTimeout(this.reformTimerId);
      this.reformTimerId = null;
    }
    this.lanternBtn.classList.remove('is-golden-flicker', 'is-golden-shattered', 'is-golden-broken');
    if (instant) {
      this.lanternBtn.classList.remove('is-golden-reforming');
      return;
    }
    this.lanternBtn.classList.add('is-golden-reforming');
    var self = this;
    this.reformTimerId = setTimeout(function () {
      self.reformTimerId = null;
      if (self.lanternBtn && self.lanternBtn.classList) {
        self.lanternBtn.classList.remove('is-golden-reforming');
      }
    }, REFORM_DURATION_MS);
  };

  var PALETTE_TARGETS = [
    ['core-stop-mid', 'stop-color', '#fde047', '#3a2c08'],
    ['core-stop-outer', 'stop-color', '#f59e0b', '#261b05'],
    ['edge-stop-top', 'stop-color', '#fef08a', '#3d2f0a'],
    ['edge-stop-bottom', 'stop-color', '#d97706', '#211806'],
    ['lantern-glass', 'stroke', '#fde047', '#3d2f0a'],
    ['lantern-inner-orb', 'fill', '#fefce8', '#332707'],
    ['lantern-rib-glow', 'stroke', '#fbbf24', '#332707'],
    ['lantern-crown-line', 'stroke', '#fde047', '#332707'],
    ['lantern-chain-accent', 'stroke', '#fde047', '#332707'],
    ['lantern-bottom-spike', 'stroke', '#f59e0b', '#332707'],
    ['lantern-gem', 'fill', '#fde047', '#332707'],
  ];

  GoldenSoulController.prototype.captureLanternPalette = function () {
    if (typeof document === 'undefined') return;
    var snap = {};
    for (var i = 0; i < PALETTE_TARGETS.length; i++) {
      var id = PALETTE_TARGETS[i][0];
      var attr = PALETTE_TARGETS[i][1];
      var el = document.getElementById(id);
      if (el && typeof el.getAttribute === 'function') {
        snap[id] = el.getAttribute(attr);
      }
    }
    if (this.lanternBtn && this.lanternBtn.style && typeof this.lanternBtn.style.getPropertyValue === 'function') {
      snap._accent = this.lanternBtn.style.getPropertyValue('--lantern-accent') || '#2de2b3';
    }
    this.savedPalette = snap;
  };

  GoldenSoulController.prototype.setLanternGoldPalette = function (mode) {
    if (typeof document === 'undefined') return;
    var normalized = mode === true ? 'gold' : mode === false ? 'orig' : mode;
    if (normalized === 'orig') {
      if (this.savedPalette) {
        for (var i = 0; i < PALETTE_TARGETS.length; i++) {
          var row = PALETTE_TARGETS[i];
          var elOrig = document.getElementById(row[0]);
          if (elOrig && typeof elOrig.setAttribute === 'function' && this.savedPalette[row[0]] !== undefined && this.savedPalette[row[0]] !== null) {
            elOrig.setAttribute(row[1], this.savedPalette[row[0]]);
          }
        }
        if (this.lanternBtn && this.lanternBtn.style && this.savedPalette._accent) {
          this.lanternBtn.style.setProperty('--lantern-accent', this.savedPalette._accent);
        }
      }
      return;
    }
    var isDim = normalized === 'dim';
    for (var j = 0; j < PALETTE_TARGETS.length; j++) {
      var entry = PALETTE_TARGETS[j];
      var el = document.getElementById(entry[0]);
      if (el && typeof el.setAttribute === 'function') {
        el.setAttribute(entry[1], isDim ? entry[3] : entry[2]);
      }
    }
  };

  GoldenSoulController.prototype.stopSwing = function () {
    if (this.swingTl && typeof this.swingTl.kill === 'function') {
      this.swingTl.kill();
    }
    this.swingTl = null;
    if (this.swingRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.swingRafId);
      this.swingRafId = null;
    }
    if (this.lanternSvg && this.lanternSvg.style) {
      this.lanternSvg.style.transform = '';
      this.lanternSvg.style.transformOrigin = '';
      this.lanternSvg.style.transition = '';
    }
  };

  GoldenSoulController.prototype.cleanupActive = function (reschedule, instant) {
    if (this.phaseTimerId) {
      clearTimeout(this.phaseTimerId);
      this.phaseTimerId = null;
    }
    if (this.destroyTimerId) {
      clearTimeout(this.destroyTimerId);
      this.destroyTimerId = null;
    }
    if (this.fallTimerId) {
      clearTimeout(this.fallTimerId);
      this.fallTimerId = null;
    }
    if (this.joltTimerId) {
      clearTimeout(this.joltTimerId);
      this.joltTimerId = null;
    }
    if (this.colorTimerId) {
      clearTimeout(this.colorTimerId);
      this.colorTimerId = null;
    }
    this.stopSwing();
    if (ns.audio && typeof ns.audio.stopGoldenLanternWarning === 'function') {
      ns.audio.stopGoldenLanternWarning();
    }
    this.setLanternGoldPalette('orig');
    this.savedPalette = null;
    this.onSyncLantern();
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove('golden-soul-flickering', 'golden-soul-shatter-jolt');
    }
    if (this.flightTl && typeof this.flightTl.kill === 'function') {
      this.flightTl.kill();
    }
    this.flightTl = null;
    if (this.hoverTween && typeof this.hoverTween.kill === 'function') {
      this.hoverTween.kill();
    }
    this.hoverTween = null;
    if (this.soulRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.soulRafId);
    }
    this.soulRafId = null;
    if (this.flightRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.flightRafId);
      this.flightRafId = null;
    }
    if (this.activeOrbEl && this.activeOrbEl.parentNode) {
      this.activeOrbEl.parentNode.removeChild(this.activeOrbEl);
    }
    this.activeOrbEl = null;
    this.active = false;
    this.claiming = false;
    this.reformLantern(Boolean(instant));
    this.hideAura();
    if (reschedule) {
      this.remainingMs = this.saveSchedule(this.rollDelay(false));
      this.lastTickAt = Date.now();
    }
    this.removeFxCanvasIfIdle();
  };

  GoldenSoulController.prototype.showBanner = function (buffId) {
    if (!this.bannerEl) return;
    var meta = BUFF_META[buffId] || BUFF_META.golden_souls_3;
    this.bannerEl.innerHTML =
      '<strong>' + ns.utils.escapeHtml(meta.title) + '</strong> ' +
      '<span>' + ns.utils.escapeHtml(meta.desc) + '</span>';
    this.bannerEl.classList.remove('hidden', 'is-fading-out');
    var g = getGsap();
    if (g && typeof g.fromTo === 'function') {
      g.fromTo(
        this.bannerEl,
        { y: 12, scale: 0.94, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.36, ease: 'back.out(1.7)', overwrite: 'auto' }
      );
    }
    if (this.bannerTimerId) clearTimeout(this.bannerTimerId);
    if (this.bannerFadeTimerId) clearTimeout(this.bannerFadeTimerId);
    var self = this;
    this.bannerTimerId = setTimeout(function () {
      self.bannerTimerId = null;
      if (!self.bannerEl) return;
      if (self.bannerEl.style) {
        self.bannerEl.style.opacity = '';
        self.bannerEl.style.transform = '';
      }
      self.bannerEl.classList.add('is-fading-out');
      self.bannerFadeTimerId = setTimeout(function () {
        self.bannerFadeTimerId = null;
        if (self.bannerEl) {
          self.bannerEl.classList.add('hidden');
          self.bannerEl.classList.remove('is-fading-out');
        }
      }, 460);
    }, 4800);
  };

  GoldenSoulController.prototype.startButtonParticles = function () {
    if (this.btnRafId || !this.reapCtaBtn || typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') {
      return;
    }
    var parent = this.reapCtaBtn.parentNode;
    if (!parent || typeof parent.appendChild !== 'function') return;

    var padX = 14;
    var padTop = 28;
    var padBottom = 14;
    var c = document.createElement('canvas');
    c.className = 'golden-btn-particle-canvas';
    c.setAttribute('aria-hidden', 'true');
    parent.appendChild(c);
    var ctx = c.getContext ? c.getContext('2d') : null;
    if (!ctx) {
      if (c.parentNode) c.parentNode.removeChild(c);
      return;
    }
    this.btnCanvas = c;
    this.btnCtx = ctx;
    this.btnParticles = [];

    var sprites = getLocalSoulSprites();
    var self = this;
    var lastW = -1;
    var lastH = -1;
    var lastL = -1;
    var lastT = -1;
    var lastDraw = Date.now();
    var lastMeasureAt = 0;
    var spawnAccum = 0;

    var syncBtnRect = function () {
      var btn = self.reapCtaBtn;
      if (!btn) return false;
      var bw = Math.round(btn.offsetWidth || 0);
      var bh = Math.round(btn.offsetHeight || 0);
      if (bw <= 0 || bh <= 0) return false;
      var w = bw + padX * 2;
      var h = bh + padTop + padBottom;
      var left = Math.round((btn.offsetLeft || 0) - padX);
      var top = Math.round((btn.offsetTop || 0) - padTop);
      if (w !== lastW || h !== lastH) {
        c.width = w;
        c.height = h;
        c.style.width = w + 'px';
        c.style.height = h + 'px';
        lastW = w;
        lastH = h;
      }
      if (left !== lastL || top !== lastT) {
        c.style.left = left + 'px';
        c.style.top = top + 'px';
        lastL = left;
        lastT = top;
      }
      return true;
    };

    syncBtnRect();
    lastMeasureAt = lastDraw;
    var onResize = function () {
      syncBtnRect();
      lastMeasureAt = Date.now();
    };
    this.btnResizeHandler = onResize;
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', onResize, { passive: true });
    }

    var tickBtn = function () {
      if (!self.btnCanvas || self.btnCanvas !== c) {
        self.btnRafId = null;
        return;
      }
      var now = Date.now();
      if (now - lastDraw < 32) {
        self.btnRafId = requestAnimationFrame(tickBtn);
        return;
      }
      var dt = Math.min(64, Math.max(12, now - lastDraw));
      lastDraw = now;

      if (document.hidden || self.isPaused()) {
        self.btnRafId = requestAnimationFrame(tickBtn);
        return;
      }
      if (lastW <= 0 || now - lastMeasureAt >= 600) {
        lastMeasureAt = now;
        if (!syncBtnRect()) {
          self.btnRafId = requestAnimationFrame(tickBtn);
          return;
        }
      }

      var isFrenzy = Boolean(document.body && document.body.classList && document.body.classList.contains('golden-frenzy-active'));
      var maxCount = isFrenzy ? 22 : 16;
      var spawnEvery = isFrenzy ? 55 : 85;
      var scaleDt = dt / 16.67;

      spawnAccum += dt;
      while (spawnAccum >= spawnEvery && self.btnParticles.length < maxCount) {
        spawnAccum -= spawnEvery;
        var bw = lastW - padX * 2;
        var bh = lastH - padTop - padBottom;
        var edgeMode = Math.random();
        var sx;
        var sy;
        if (edgeMode < 0.55) {
          sx = padX + Math.random() * bw;
          sy = padTop + Math.random() * (bh * 0.45);
        } else if (edgeMode < 0.85) {
          sx = padX + Math.random() * bw;
          sy = padTop + bh * 0.55 + Math.random() * (bh * 0.45);
        } else {
          sx = padX + (Math.random() < 0.5 ? Math.random() * 8 : bw - Math.random() * 8);
          sy = padTop + Math.random() * bh;
        }
        self.btnParticles.push({
          x: sx,
          y: sy,
          vx: (Math.random() - 0.5) * (isFrenzy ? 0.95 : 0.6),
          vy: -(0.55 + Math.random() * (isFrenzy ? 1.15 : 0.75)),
          size: 1.5 + Math.random() * 2.4,
          age: 0,
          life: 420 + Math.random() * 440,
          streak: Math.random() < 0.42,
          twinkle: Math.random() * Math.PI * 2,
        });
      }

      ctx.clearRect(0, 0, lastW, lastH);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (var i = self.btnParticles.length - 1; i >= 0; i--) {
        var p = self.btnParticles[i];
        p.age += dt;
        if (p.age >= p.life) {
          self.btnParticles.splice(i, 1);
          continue;
        }
        var pt = p.age / p.life;
        p.x += p.vx * scaleDt + Math.sin(now * 0.008 + p.twinkle) * 0.14;
        p.y += p.vy * scaleDt;
        var tw = 0.7 + 0.3 * Math.sin(now * 0.018 + p.twinkle);
        var alpha = Math.max(0, Math.sin(pt * Math.PI) * tw);

        if (p.streak) {
          ctx.strokeStyle = pt < 0.4 ? '#ffffff' : '#fde047';
          ctx.globalAlpha = alpha * 0.85;
          ctx.lineWidth = Math.max(0.9, (1 - pt * 0.5) * 2.0);
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 3.2, p.y - p.vy * 3.2);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else if (sprites && sprites.ember) {
          var sr = p.size * (2.6 - pt * 0.7);
          ctx.globalAlpha = alpha * 0.9;
          ctx.drawImage(sprites.ember, p.x - sr, p.y - sr, sr * 2, sr * 2);
        }
      }
      ctx.restore();
      self.btnRafId = requestAnimationFrame(tickBtn);
    };
    this.btnRafId = requestAnimationFrame(tickBtn);
  };

  GoldenSoulController.prototype.stopButtonParticles = function () {
    if (this.btnResizeHandler && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', this.btnResizeHandler);
    }
    this.btnResizeHandler = null;
    if (this.btnRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.btnRafId);
    }
    this.btnRafId = null;
    this.btnParticles = [];
    if (this.btnCanvas && this.btnCanvas.parentNode) {
      this.btnCanvas.parentNode.removeChild(this.btnCanvas);
    }
    this.btnCanvas = null;
    this.btnCtx = null;
  };

  GoldenSoulController.prototype.syncBuffBadge = function () {
    var st = this.shop && typeof this.shop.getGoldenBuffState === 'function'
      ? this.shop.getGoldenBuffState()
      : null;
    var parts = [];
    if (st) {
      if (st.frenzyCharges > 0) {
        parts.push('Golden Frenzy: 2\u00D7 Souls & Essence (' + st.frenzyCharges + ' left)');
      }
      if (st.essenceX3) {
        parts.push('Gilded Harvest: Next Reap 3\u00D7 Essence');
      }
      if (st.guaranteedChamp) {
        parts.push("Sovereign's Call: Next Reap Champion");
      }
    }
    var hasBuff = parts.length > 0;
    var isFrenzy = Boolean(st && st.frenzyCharges > 0);
    if (this.reapCtaBtn && this.reapCtaBtn.classList) {
      this.reapCtaBtn.classList.toggle('is-golden-buffed', hasBuff);
      this.reapCtaBtn.classList.toggle('is-golden-frenzy', isFrenzy);
    }
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('golden-frenzy-active', isFrenzy);
    }
    if (isFrenzy && this.auraEl && this.auraEl.classList) {
      this.auraEl.classList.remove('hidden');
      this.auraEl.classList.add('is-active');
    } else if (!this.active) {
      this.hideAura();
    }
    if (hasBuff) this.startButtonParticles();
    else this.stopButtonParticles();

    if (!this.badgeEl) return;
    if (!hasBuff) {
      this.badgeEl.classList.add('hidden');
      this.badgeEl.textContent = '';
      return;
    }
    this.badgeEl.textContent = parts.join(' \u00B7 ');
    this.badgeEl.classList.remove('hidden');
  };

  GoldenSoulController.prototype.showInstantBadge = function (text) {
    if (!this.badgeEl) return;
    this.badgeEl.textContent = text;
    this.badgeEl.classList.remove('hidden');
    if (this.instantBadgeTimerId) clearTimeout(this.instantBadgeTimerId);
    var self = this;
    this.instantBadgeTimerId = setTimeout(function () {
      self.instantBadgeTimerId = null;
      self.syncBuffBadge();
    }, 4500);
  };

  GoldenSoulController.prototype.spawnNow = function (forcedBuffId) {
    if (this.active) return false;
    this.isPreviewSpawn = true;
    this.forcedBuffId = forcedBuffId || null;
    this.triggerSequence();
    return true;
  };

  GoldenSoulController.prototype.triggerSequence = function () {
    if (this.active || typeof document === 'undefined' || !document.body) return;
    this.active = true;
    this.claiming = false;
    if (!this.isPreviewSpawn) {
      // Immediately persist next ~7 min repeat window so refreshing mid-event cannot spam Golden Souls
      this.saveSchedule(this.rollDelay(false));
    }

    if (this.auraEl && this.auraEl.classList) {
      this.auraEl.classList.remove('hidden', 'is-shatter-flash');
      void this.auraEl.offsetWidth;
      this.auraEl.classList.add('is-active');
    }
    if (document.body.classList) {
      document.body.classList.remove('golden-soul-shatter-jolt');
      document.body.classList.add('golden-soul-flickering');
    }
    if (this.lanternBtn && this.lanternBtn.classList) {
      this.lanternBtn.classList.remove('is-golden-reforming', 'is-golden-broken');
      this.lanternBtn.classList.add('is-golden-flicker');
    }
    if (ns.audio && typeof ns.audio.playGoldenLanternWarning === 'function') {
      ns.audio.playGoldenLanternWarning();
    }

    var self = this;
    var seqStart = Date.now();
    this.captureLanternPalette();

    // Pendulum swing around the top chain pivot (GSAP timeline with rAF fallback)
    if (this.lanternSvg && this.lanternSvg.style) {
      this.lanternSvg.style.transition = 'none';
      this.lanternSvg.style.transformOrigin = '50% 6%';
    }
    var gSwing = getGsap();
    if (gSwing && this.lanternSvg && typeof gSwing.timeline === 'function') {
      var tl = gSwing.timeline();
      var swingSteps = [
        { rot: 12, dur: 0.34 },
        { rot: -15, dur: 0.32 },
        { rot: 18, dur: 0.29 },
        { rot: -21, dur: 0.27 },
        { rot: 24, dur: 0.25 },
        { rot: -26, dur: 0.24 },
        { rot: 29, dur: 0.22 },
        { rot: -31, dur: 0.21 },
        { rot: 33, dur: 0.2 },
        { rot: -34, dur: 0.19 },
        { rot: 35, dur: 0.18 },
        { rot: -32, dur: 0.18 },
        { rot: 28, dur: 0.17 },
        { rot: -20, dur: 0.16 },
        { rot: 8, dur: 0.14 },
      ];
      for (var si = 0; si < swingSteps.length; si++) {
        tl.to(this.lanternSvg, {
          rotation: swingSteps[si].rot,
          duration: swingSteps[si].dur,
          ease: 'sine.inOut',
        });
      }
      this.swingTl = tl;
    } else {
      var runSwing = function () {
        if (!self.active) return;
        var elapsed = Date.now() - seqStart;
        var p = Math.min(1, elapsed / FLICKER_DURATION_MS);
        if (self.lanternSvg && self.lanternSvg.style) {
          var amp = 12 + p * 20;
          var freq = 0.0085 + p * 0.0065;
          var deg = Math.sin(elapsed * freq) * amp;
          self.lanternSvg.style.transform = 'rotate(' + deg.toFixed(2) + 'deg)';
        }
        if (p < 1 && typeof requestAnimationFrame === 'function') {
          self.swingRafId = requestAnimationFrame(runSwing);
        }
      };
      if (typeof requestAnimationFrame === 'function') {
        this.swingRafId = requestAnimationFrame(runSwing);
      }
    }

    // Erratic whole-lantern color flicker: normal <-> dim <-> blazing gold (throttled to avoid SVG thrash)
    if (this.lanternBtn && this.lanternBtn.style) {
      this.lanternBtn.style.setProperty('--lantern-accent', '#fde047');
    }
    var colorStep = 0;
    var flickerColors = function () {
      if (!self.active) return;
      var p = Math.min(1, (Date.now() - seqStart) / FLICKER_DURATION_MS);
      if (p >= 1) return;
      colorStep += 1;
      var roll = Math.random();
      var mode = colorStep % 2 === 1
        ? (roll < 0.72 + p * 0.2 ? 'gold' : 'dim')
        : (roll < 0.52 - p * 0.25 ? 'orig' : roll < 0.8 ? 'dim' : 'gold');
      self.setLanternGoldPalette(mode);
      var nextMs = Math.round(150 + Math.random() * 90);
      self.colorTimerId = setTimeout(flickerColors, nextMs);
    };
    this.setLanternGoldPalette('gold');
    this.colorTimerId = setTimeout(flickerColors, 160);

    this.phaseTimerId = setTimeout(function () {
      self.phaseTimerId = null;
      if (!self.active) return;
      if (self.colorTimerId) {
        clearTimeout(self.colorTimerId);
        self.colorTimerId = null;
      }
      self.stopSwing();
      self.setLanternGoldPalette('gold');
      var breakPt = self.getLanternCenter();
      if (self.lanternBtn && self.lanternBtn.classList) {
        self.lanternBtn.classList.remove('is-golden-flicker');
      }
      if (self.auraEl && self.auraEl.classList) {
        self.auraEl.classList.add('is-shatter-flash');
      }

      // Beat 1 (t = 0ms): Golden Soul escapes immediately & shatter audio fires on-beat
      if (ns.audio && typeof ns.audio.playGoldenLanternShatter === 'function') {
        ns.audio.playGoldenLanternShatter();
      }
      self.emitFlash(breakPt.x, breakPt.y + 10, 200, 320);
      self.emitRing(breakPt.x, breakPt.y + 10, 175, 480);
      self.emitParticles(breakPt.x, breakPt.y + 10, 10, {
        type: 'orb',
        speedMin: 1.2,
        speedMax: 4.5,
        sizeMin: 14,
        sizeMax: 30,
        lifeMin: 480,
        lifeMax: 920,
        gravity: 0.02,
        upBias: 1.0,
        spread: 24,
        whiteChance: 0.45,
      });
      self.spawnOrb(breakPt.x, breakPt.y + 10);

      // Beat 2 (t = +240ms): Lantern gets destroyed in a shower of shards & sparks
      self.destroyTimerId = setTimeout(function () {
        self.destroyTimerId = null;
        if (!self.active) return;
        if (self.lanternBtn && self.lanternBtn.classList) {
          self.lanternBtn.classList.add('is-golden-shattered');
        }
        self.emitRing(breakPt.x, breakPt.y + 18, 260, 680);
        self.emitParticles(breakPt.x, breakPt.y + 18, 10, {
          type: 'shard',
          speedMin: 2.4,
          speedMax: 8.2,
          sizeMin: 7,
          sizeMax: 13,
          lifeMin: 640,
          lifeMax: 1100,
          gravity: 0.16,
          drag: 0.988,
          upBias: 2.2,
          spread: 24,
          whiteChance: 0.42,
        });
        self.emitParticles(breakPt.x, breakPt.y + 18, 14, {
          type: 'spark',
          speedMin: 3.0,
          speedMax: 10.5,
          sizeMin: 6,
          sizeMax: 12,
          lifeMin: 320,
          lifeMax: 680,
          gravity: 0.06,
          drag: 0.955,
          upBias: 1.4,
          spread: 20,
          whiteChance: 0.55,
        });
      }, 240);

      // Beat 3 (t = +520ms): Destroyed lantern falls down to the bottom of the screen
      self.fallTimerId = setTimeout(function () {
        self.fallTimerId = null;
        if (!self.active) return;
        if (self.lanternBtn && self.lanternBtn.style && typeof self.lanternBtn.getBoundingClientRect === 'function') {
          var r = self.lanternBtn.getBoundingClientRect();
          var vh = Math.max(400, window.innerHeight || 768);
          var fallDist = Math.max(220, Math.round(vh - r.bottom + 14));
          self.lanternBtn.style.setProperty('--lantern-fall-y', fallDist + 'px');
        }
        if (document.body && document.body.classList) {
          document.body.classList.remove('golden-soul-flickering');
          document.body.classList.add('golden-soul-shatter-jolt');
          if (self.joltTimerId) clearTimeout(self.joltTimerId);
          self.joltTimerId = setTimeout(function () {
            self.joltTimerId = null;
            if (document.body && document.body.classList) {
              document.body.classList.remove('golden-soul-shatter-jolt');
            }
          }, 460);
        }
        if (self.lanternBtn && self.lanternBtn.classList) {
          self.lanternBtn.classList.add('is-golden-broken');
        }
      }, 520);
    }, FLICKER_DURATION_MS);
  };

  GoldenSoulController.prototype.spawnOrb = function (startX, startY) {
    if (typeof document === 'undefined' || !document.body) return;
    var vw = Math.max(320, window.innerWidth || 1024);
    var vh = Math.max(400, window.innerHeight || 768);

    var orb = document.createElement('button');
    orb.type = 'button';
    orb.className = 'golden-soul-orb';
    orb.setAttribute('aria-label', 'Catch the Golden Soul!');
    orb.title = 'Catch the Golden Soul for a rare Sanctum buff!';

    var localCanvas = document.createElement('canvas');
    localCanvas.className = 'golden-soul-local-canvas';
    localCanvas.width = 270;
    localCanvas.height = 270;
    localCanvas.setAttribute('aria-hidden', 'true');
    orb.appendChild(localCanvas);
    document.body.appendChild(orb);
    this.activeOrbEl = orb;

    var self = this;
    var curX = startX;
    var curY = startY;
    var half = 58;
    var getClaimCoords = function () {
      if (typeof orb.getBoundingClientRect === 'function') {
        var r = orb.getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) {
          return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
        }
      }
      return { x: curX, y: curY };
    };

    var soulFx = { hover: 1 };
    var tweenHover = function (targetVal) {
      var gH = getGsap();
      if (self.hoverTween && typeof self.hoverTween.kill === 'function') {
        self.hoverTween.kill();
      }
      if (gH && typeof gH.to === 'function') {
        self.hoverTween = gH.to(soulFx, { hover: targetVal, duration: 0.22, ease: 'power2.out' });
      } else {
        soulFx.hover = targetVal;
      }
    };
    orb.addEventListener('pointerenter', function () { tweenHover(1.25); });
    orb.addEventListener('pointerleave', function () { tweenHover(1); });
    orb.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var pt = getClaimCoords();
      self.handleClaim(pt.x, pt.y);
    });

    // Localized 270x270 realistic living Golden Soul renderer (ribbon tail + 5 whipping tendrils + stardust particles)
    var sctx = localCanvas.getContext ? localCanvas.getContext('2d') : null;
    var sprites = getLocalSoulSprites();
    if (sctx && typeof requestAnimationFrame === 'function') {
      var CX = 135;
      var CY = 135;
      var prevX = startX;
      var prevY = startY;
      var trail = [];
      for (var tri = 0; tri < 13; tri++) trail.push({ x: CX, y: CY });
      var sparks = [];
      var spawnAccum = 0;
      var lastTs = Date.now();
      var phase = Math.random() * Math.PI * 2;
      var gRef = getGsap();

      var drawLocalSoul = function () {
        if (!self.active || self.activeOrbEl !== orb) {
          self.soulRafId = null;
          sctx.clearRect(0, 0, 270, 270);
          return;
        }
        var now = Date.now();
        if (typeof document !== 'undefined' && document.hidden) {
          lastTs = now;
          self.soulRafId = requestAnimationFrame(drawLocalSoul);
          return;
        }
        var dt = Math.min(48, Math.max(8, now - lastTs));
        lastTs = now;
        var scaleDt = dt / 16.67;
        phase += dt * 0.001;

        var liveX = curX;
        var liveY = curY;
        if (gRef && typeof gRef.getProperty === 'function') {
          var gx = Number(gRef.getProperty(orb, 'x'));
          var gy = Number(gRef.getProperty(orb, 'y'));
          if (isFinite(gx) && isFinite(gy)) {
            liveX = gx + half;
            liveY = gy + half;
          }
        }
        var vx = Math.max(-16, Math.min(16, liveX - prevX));
        var vy = Math.max(-16, Math.min(16, liveY - prevY));
        prevX = liveX;
        prevY = liveY;
        var speed = Math.sqrt(vx * vx + vy * vy);
        var hover = soulFx.hover || 1;
        var pulse = 1 + Math.sin(phase * 6.4) * 0.09 + Math.sin(phase * 13.2) * 0.03;

        // Shift trail points opposite velocity for a living molten-gold comet ribbon
        for (var k = trail.length - 1; k > 0; k--) {
          trail[k].x = trail[k - 1].x - vx * 0.95 + Math.sin(phase * 7.4 + k * 0.85) * 0.62;
          trail[k].y = trail[k - 1].y - vy * 0.95 - 0.42 + Math.cos(phase * 6.2 + k * 0.72) * 0.48;
        }
        trail[0].x = CX;
        trail[0].y = CY;

        // Continuously shed golden stardust & velocity-streaked ember particles (pool capped at 28)
        spawnAccum += dt;
        var spawnEvery = speed > 1.8 ? 26 : 42;
        while (spawnAccum >= spawnEvery && sparks.length < 28) {
          spawnAccum -= spawnEvery;
          var ang = Math.random() * Math.PI * 2;
          var dist = 4 + Math.random() * 15;
          sparks.push({
            x: CX + Math.cos(ang) * dist,
            y: CY + Math.sin(ang) * dist,
            vx: -vx * (0.48 + Math.random() * 0.46) + (Math.random() - 0.5) * 1.35,
            vy: -vy * (0.48 + Math.random() * 0.46) - 0.52 + (Math.random() - 0.5) * 1.25,
            size: 1.8 + Math.random() * 3.1,
            age: 0,
            life: 360 + Math.random() * 360,
            streak: Math.random() < 0.5,
            twinkle: Math.random() * Math.PI * 2,
          });
        }

        sctx.clearRect(0, 0, 270, 270);
        sctx.save();
        sctx.globalCompositeOperation = 'lighter';

        // 1. Velocity-reactive molten-gold comet ribbon tail
        sctx.lineCap = 'round';
        sctx.lineJoin = 'round';
        for (var ti = 0; ti < trail.length - 1; ti++) {
          var tFrac = 1 - ti / (trail.length - 1);
          var p0 = trail[ti];
          var p1 = trail[ti + 1];
          sctx.strokeStyle = tFrac > 0.55 ? '#fef08a' : '#f59e0b';
          sctx.globalAlpha = tFrac * tFrac * 0.46;
          sctx.lineWidth = Math.max(1.5, tFrac * 23 * hover);
          sctx.beginPath();
          sctx.moveTo(p0.x, p0.y);
          sctx.lineTo(p1.x, p1.y);
          sctx.stroke();

          if (tFrac > 0.35) {
            sctx.strokeStyle = '#ffffff';
            sctx.globalAlpha = tFrac * 0.38;
            sctx.lineWidth = Math.max(1.1, tFrac * 8 * hover);
            sctx.beginPath();
            sctx.moveTo(p0.x, p0.y);
            sctx.lineTo(p1.x, p1.y);
            sctx.stroke();
          }
        }

        // 2. Five animated traveling sine-wave golden spirit tendrils whipping away from motion
        var tailAng = speed > 0.3 ? Math.atan2(-vy, -vx) : Math.PI * 1.5;
        var segs = 5;
        for (var wi = 0; wi < 5; wi++) {
          var normW = (wi - 2) / 2;
          var wSpeed = 5.4 + wi * 1.15;
          var wSeed = wi * 1.73;
          var spread = normW * 0.72 + Math.sin(phase * (2.6 + wi * 0.4) + wSeed) * 0.16;
          var baseAng = tailAng + spread;
          var dirX = Math.cos(baseAng);
          var dirY = Math.sin(baseAng);
          var perpX = -dirY;
          var perpY = dirX;
          var len = (36 + Math.abs(normW) * -6 + (wi % 2) * 10 + Math.sin(phase * 3.8 + wSeed) * 6 + Math.min(20, speed * 2.4)) * hover;
          var px = CX;
          var py = CY;
          for (var seg = 1; seg <= segs; seg++) {
            var sFrac = seg / segs;
            var waveAmp = (7 + sFrac * 15) * (0.8 + Math.min(0.7, speed * 0.08)) * hover;
            var sway = Math.sin(phase * wSpeed - seg * 1.45 + wSeed) * waveAmp * sFrac * sFrac;
            var nx = CX + dirX * len * sFrac + perpX * sway;
            var ny = CY + dirY * len * sFrac + perpY * sway;
            sctx.strokeStyle = sFrac < 0.38 ? '#ffffff' : (sFrac < 0.72 ? '#fef08a' : '#f59e0b');
            sctx.globalAlpha = (1 - sFrac * 0.72) * (wi === 2 ? 0.68 : 0.46);
            sctx.lineWidth = Math.max(0.8, (1 - sFrac * 0.78) * (wi === 2 ? 4.4 : 3.0) * hover);
            sctx.beginPath();
            sctx.moveTo(px, py);
            sctx.lineTo(nx, ny);
            sctx.stroke();
            px = nx;
            py = ny;
          }
        }

        // 3. Soft warm halo + molten-gold soul body + white-hot core
        if (sprites.halo) {
          sctx.globalAlpha = 0.94;
          var hr = 72 * hover * pulse;
          sctx.drawImage(sprites.halo, CX - hr, CY - hr, hr * 2, hr * 2);
        }
        if (sprites.amber) {
          sctx.globalAlpha = 0.58;
          var ar = 41 * hover * pulse;
          sctx.drawImage(sprites.amber, CX - ar, CY - ar, ar * 2, ar * 2);
        }
        if (sprites.core) {
          sctx.globalAlpha = 0.98;
          var cr = 28 * hover * pulse;
          sctx.drawImage(sprites.core, CX - cr, CY - cr, cr * 2, cr * 2);
        }

        // Delicate shimmering white-gold inner glint
        var glint = (16 + Math.sin(phase * 9) * 3.8) * hover;
        sctx.strokeStyle = '#ffffff';
        sctx.globalAlpha = 0.7;
        sctx.lineWidth = 1.6;
        sctx.beginPath();
        sctx.moveTo(CX - glint, CY);
        sctx.lineTo(CX + glint, CY);
        sctx.moveTo(CX, CY - glint);
        sctx.lineTo(CX, CY + glint);
        sctx.stroke();

        // 4. Real flowing golden stardust & ember particles
        for (var si = sparks.length - 1; si >= 0; si--) {
          var sp = sparks[si];
          sp.age += dt;
          if (sp.age >= sp.life) {
            sparks.splice(si, 1);
            continue;
          }
          var sNorm = sp.age / sp.life;
          sp.x += sp.vx * scaleDt + Math.sin(phase * 5.2 + si) * 0.24;
          sp.y += sp.vy * scaleDt;
          sp.vx *= 0.97;
          sp.vy *= 0.97;
          var tw = 0.7 + 0.3 * Math.sin(phase * 16 + sp.twinkle);
          var spAlpha = Math.max(0, (1 - sNorm) * tw);

          if (sp.streak && (sp.vx * sp.vx + sp.vy * sp.vy > 0.25)) {
            sctx.strokeStyle = sNorm < 0.35 ? '#ffffff' : '#fde047';
            sctx.globalAlpha = spAlpha * 0.88;
            sctx.lineWidth = Math.max(1, (1 - sNorm) * 2.4);
            sctx.beginPath();
            sctx.moveTo(sp.x - sp.vx * 3.1, sp.y - sp.vy * 3.1);
            sctx.lineTo(sp.x, sp.y);
            sctx.stroke();
          } else if (sprites.ember) {
            var sr = sp.size * (2.8 - sNorm * 0.8);
            sctx.globalAlpha = spAlpha * 0.94;
            sctx.drawImage(sprites.ember, sp.x - sr, sp.y - sr, sr * 2, sr * 2);
          }
        }

        sctx.restore();
        self.soulRafId = requestAnimationFrame(drawLocalSoul);
      };
      this.soulRafId = requestAnimationFrame(drawLocalSoul);
    }

    var g = getGsap();
    if (g && typeof g.timeline === 'function') {
      var clampX = function (v) { return Math.max(64, Math.min(vw - 64, v)); };
      var clampY = function (v) { return Math.max(96, Math.min(vh - 110, v)); };
      var dir = Math.random() < 0.5 ? 1 : -1;

      g.set(orb, { x: startX - half, y: startY - half, scale: 0.2, opacity: 0, force3D: true });

      var waypoints = [
        { x: clampX(startX + dir * Math.min(180, vw * 0.2)), y: clampY(startY - 70), dur: 1.05 },
        { x: clampX(vw * (0.5 + dir * 0.28)), y: clampY(vh * (0.28 + Math.random() * 0.18)), dur: 1.55 },
        { x: clampX(vw * (0.5 - dir * 0.24)), y: clampY(vh * (0.56 + Math.random() * 0.16)), dur: 1.75 },
        { x: clampX(vw * (0.5 + dir * 0.18)), y: clampY(vh * (0.24 + Math.random() * 0.18)), dur: 1.65 },
        { x: clampX(vw * (0.5 - dir * 0.2)), y: clampY(vh * (0.48 + Math.random() * 0.18)), dur: 1.55 },
        { x: clampX(vw * (0.5 + dir * 0.1)), y: clampY(vh * 0.34), dur: 1.25 },
      ];

      var tl = g.timeline({
        onComplete: function () {
          if (!self.active || self.activeOrbEl !== orb) return;
          var pt = getClaimCoords();
          self.emitParticles(pt.x, pt.y, 10, {
            speedMin: 0.5,
            speedMax: 2.2,
            sizeMin: 8,
            sizeMax: 18,
            lifeMin: 360,
            lifeMax: 680,
            gravity: -0.015,
            spread: 18,
            whiteChance: 0.3,
          });
          self.cleanupActive(true, false);
        },
      });
      tl.to(orb, { scale: 1.12, opacity: 1, duration: 0.34, ease: 'back.out(2)' }, 0);
      tl.to(orb, { scale: 1, duration: 0.28, ease: 'sine.out' }, 0.34);

      var cursor = 0;
      for (var wi = 0; wi < waypoints.length; wi++) {
        tl.to(orb, {
          x: waypoints[wi].x - half,
          y: waypoints[wi].y - half,
          duration: waypoints[wi].dur,
          ease: 'sine.inOut',
        }, cursor);
        cursor += waypoints[wi].dur;
      }
      tl.to(orb, {
        y: '-=42',
        opacity: 0,
        scale: 0.55,
        duration: 1.2,
        ease: 'power2.in',
      }, cursor);
      this.flightTl = tl;
      return;
    }

    // Fallback rAF flight loop when GSAP is not loaded
    orb.style.transform = 'translate3d(' + Math.round(startX - 42) + 'px,' + Math.round(startY - 42) + 'px,0)';
    var dirFb = Math.random() < 0.5 ? 1 : -1;
    var anchorX = Math.max(90, Math.min(vw - 90, startX + dirFb * Math.min(340, vw * 0.38)));
    var anchorY = Math.max(110, Math.min(vh - 130, vh * (0.3 + Math.random() * 0.36)));
    var startTime = Date.now();
    var phaseA = Math.random() * Math.PI * 2;
    var phaseB = Math.random() * Math.PI * 2;

    var step = function () {
      if (!self.active || self.activeOrbEl !== orb) return;
      var elapsed = Date.now() - startTime;
      var t = Math.min(1, elapsed / FLIGHT_DURATION_MS);
      var easeIn = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);
      var baseX = startX + (anchorX - startX) * easeIn;
      var baseY = startY + (anchorY - startY) * easeIn;
      var swayX = (Math.sin(elapsed * 0.0024 + phaseA) * Math.min(220, vw * 0.25) + Math.sin(elapsed * 0.0052 + phaseB) * 38) * easeIn;
      var swayY = (Math.cos(elapsed * 0.0028 + phaseB) * Math.min(140, vh * 0.17) + Math.cos(elapsed * 0.0059 + phaseA) * 26) * easeIn;
      curX = Math.max(48, Math.min(vw - 48, baseX + swayX));
      curY = Math.max(88, Math.min(vh - 102, baseY + swayY));
      orb.style.transform = 'translate3d(' + (curX - 42).toFixed(1) + 'px,' + (curY - 42).toFixed(1) + 'px,0)';

      if (t >= 0.86) {
        orb.style.opacity = String(Math.max(0, (1 - t) / 0.14).toFixed(2));
      }
      if (elapsed >= FLIGHT_DURATION_MS) {
        self.cleanupActive(true, false);
        return;
      }
      if (typeof requestAnimationFrame === 'function') {
        self.flightRafId = requestAnimationFrame(step);
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      this.flightRafId = requestAnimationFrame(step);
    } else {
      this.phaseTimerId = setTimeout(function () { self.cleanupActive(true, false); }, FLIGHT_DURATION_MS);
    }
  };

  GoldenSoulController.prototype.applyBuffLocally = function (buffId) {
    if (!this.shop || typeof this.shop.applyOfflineGoldenSoul !== 'function') return;
    var res = this.shop.applyOfflineGoldenSoul(buffId);
    if (res && res.bonusSouls > 0) {
      this.onLocalSoulAward(res.bonusSouls);
    }
  };

  GoldenSoulController.prototype.handleClaim = function (cx, cy) {
    if (!this.active || this.claiming) return;
    this.claiming = true;
    if (ns.audio && typeof ns.audio.playGoldenSoulClaim === 'function') {
      ns.audio.playGoldenSoulClaim();
    }
    this.emitFlash(cx, cy, 190, 340);
    this.emitRing(cx, cy, 180, 520);
    this.emitRing(cx, cy, 310, 860);
    this.emitParticles(cx, cy, 14, {
      type: 'spark',
      speedMin: 2.8,
      speedMax: 10.2,
      sizeMin: 6,
      sizeMax: 12,
      lifeMin: 340,
      lifeMax: 720,
      gravity: 0.04,
      drag: 0.955,
      upBias: 0.8,
      spread: 18,
      whiteChance: 0.58,
    });
    this.emitParticles(cx, cy, 10, {
      type: 'orb',
      speedMin: 1.4,
      speedMax: 5.2,
      sizeMin: 14,
      sizeMax: 30,
      lifeMin: 460,
      lifeMax: 920,
      gravity: 0.025,
      upBias: 0.6,
      spread: 20,
      whiteChance: 0.52,
    });
    var wasPreview = Boolean(this.isPreviewSpawn);
    var forcedBuff = this.forcedBuffId || null;
    this.isPreviewSpawn = false;
    this.forcedBuffId = null;
    this.cleanupActive(true, false);

    var pickPreviewBuff = function () {
      if (forcedBuff) return forcedBuff;
      var pool = ['golden_essence_x3', 'golden_champ', 'golden_frenzy'];
      return pool[Math.floor(Math.random() * pool.length)];
    };

    var self = this;
    if (this.isRemoteMode()) {
      fetch('/api/souls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim_golden_soul' }),
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
        .then(function (resp) {
          if (!resp.ok || !resp.data || !resp.data.ok) {
            if (wasPreview) {
              var previewId = pickPreviewBuff();
              self.applyBuffLocally(previewId);
              self.syncBuffBadge();
              self.showBanner(previewId);
            }
            return;
          }
          var d = resp.data;
          if (d.shop && self.shop && typeof self.shop.syncFromServer === 'function') {
            self.shop.syncFromServer(d.shop, { suppressOrbs: true });
          }
          if (d.stats && self.profile && typeof self.profile.handleUnlockedAchievements === 'function') {
            self.profile.handleUnlockedAchievements([], null, d.stats);
          }
          if (d.bonusSouls > 0) {
            self.onLocalSoulAward(d.bonusSouls);
            if (self.vault && typeof self.vault.refreshDailyCount === 'function') {
              self.vault.refreshDailyCount();
            }
          }
          self.syncBuffBadge();
          if (d.buffId === 'golden_souls_3') {
            self.showInstantBadge('+3 SOULS CLAIMED FROM THE GOLDEN SOUL');
          }
          self.showBanner(d.buffId);
        })
        .catch(function () {});
      return;
    }

    var buffId;
    if (wasPreview) {
      buffId = pickPreviewBuff();
    } else {
      var r = Math.random();
      buffId = r < 0.05 ? 'golden_frenzy' : r < 0.37 ? 'golden_essence_x3' : r < 0.69 ? 'golden_champ' : 'golden_souls_3';
    }
    this.applyBuffLocally(buffId);
    this.syncBuffBadge();
    if (buffId === 'golden_souls_3') {
      this.showInstantBadge('+3 SOULS CLAIMED FROM THE GOLDEN SOUL');
    }
    this.showBanner(buffId);
  };

  ns.GoldenSoulController = GoldenSoulController;
})((window.SoulHarvester = window.SoulHarvester || {}));
