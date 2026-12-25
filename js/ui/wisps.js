(function (ns) {
  'use strict';

  var WISP_MIN_DELAY_MS = 37000;
  var WISP_DELAY_SPREAD_MS = 35000; // 37s - 72s
  var WISP_MAX_DELAY_MS = WISP_MIN_DELAY_MS + WISP_DELAY_SPREAD_MS;
  var WISP_FLIGHT_MIN_MS = 8600;
  var WISP_FLIGHT_SPREAD_MS = 1800;
  var WISPS_REQUIRED = 3;
  var WISP_COOLDOWN_MS = 110 * 1000;
  var WISP_LOCAL_COOLDOWN_KEY = 'soul_harvester_wisp_cd_v1';
  var WISP_PROGRESS_KEY = 'soul_harvester_wisp_progress_v1';
  var WISP_NEXT_AT_KEY = 'soul_harvester_wisp_next_at_v1';

  function clampWispCount(raw) {
    var n = Math.floor(Number(raw) || 0);
    return n < 0 ? 0 : n >= WISPS_REQUIRED ? 0 : n;
  }

  function cubicPoint(p0, p1, p2, p3, t) {
    var u = 1 - t;
    var tt = t * t;
    var uu = u * u;
    var uuu = uu * u;
    var ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
  }

  /* ---- Ethereal Animated Shadow Isles Soul Renderer (Pure Soft Light & Living Flame-Puffs) ---- */

  function drawSoftGlow(ctx, x, y, radius, innerColor, midColor, outerColor, alpha) {
    if (radius <= 0.5 || alpha <= 0.005) return;
    var grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, outerColor);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function renderSoulWispFrame(ctx, head, puffs, motes, phase, masterAlpha, hoverBoost) {
    var hx = head.x;
    var hy = head.y;
    var boost = hoverBoost ? 1.18 : 1;
    var pulse = 1 + Math.sin(phase * 5.2) * 0.1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Wide diffused ambient spectral mist halo (soft emerald-cyan -> deep Shadow Isles blue)
    drawSoftGlow(
      ctx,
      hx,
      hy - 2,
      54 * boost * pulse,
      'rgba(45, 226, 179, 0.24)',
      'rgba(14, 165, 233, 0.11)',
      'rgba(6, 40, 68, 0)',
      masterAlpha
    );

    // 2. Continuously rising, billowing ghostly flame-puffs (creates a real living soul flame!)
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[i];
      if (p.alpha <= 0.008) continue;
      drawSoftGlow(
        ctx,
        p.x,
        p.y,
        p.r * boost,
        p.c0,
        p.c1,
        'rgba(14, 116, 144, 0)',
        p.alpha * masterAlpha
      );
    }

    // 3. Soft shimmering trail sparks peeling off behind the soul
    for (var m = 0; m < motes.length; m++) {
      var pt = motes[m];
      if (pt.alpha <= 0.008) continue;
      drawSoftGlow(
        ctx,
        pt.x,
        pt.y,
        pt.r * 2.6,
        pt.color,
        'rgba(45, 226, 179, 0.4)',
        'rgba(14, 165, 233, 0)',
        pt.alpha * masterAlpha
      );
    }

    // 4. Glowing soul heart (layered soft light — zero hard edges!)
    drawSoftGlow(
      ctx,
      hx,
      hy,
      24 * boost * pulse,
      'rgba(220, 255, 248, 0.85)',
      'rgba(45, 226, 179, 0.45)',
      'rgba(14, 165, 233, 0)',
      masterAlpha
    );
    drawSoftGlow(
      ctx,
      hx,
      hy + 1,
      11.5 * boost * pulse,
      'rgba(255, 255, 255, 1)',
      'rgba(167, 255, 238, 0.72)',
      'rgba(45, 226, 179, 0)',
      masterAlpha
    );

    // 5. Two delicate orbiting spirit motes dancing around the soul in tilted ellipses
    var orbitSpeed = hoverBoost ? 4.4 : 2.7;
    var a1 = phase * orbitSpeed;
    var ox1 = hx + Math.cos(a1) * 18 * boost;
    var oy1 = hy + Math.sin(a1) * 9 * boost - 3;
    var d1 = 0.7 + 0.3 * Math.sin(a1);
    drawSoftGlow(
      ctx,
      ox1,
      oy1,
      6.5 * d1 * boost,
      'rgba(255, 255, 255, 0.95)',
      'rgba(94, 252, 232, 0.5)',
      'rgba(45, 226, 179, 0)',
      masterAlpha * (0.55 + 0.45 * d1)
    );

    var a2 = -phase * (orbitSpeed * 0.78) + 2.1;
    var ox2 = hx + Math.cos(a2) * 14 * boost;
    var oy2 = hy + Math.sin(a2) * 15 * boost - 5;
    var d2 = 0.7 + 0.3 * Math.cos(a2);
    drawSoftGlow(
      ctx,
      ox2,
      oy2,
      5.5 * d2 * boost,
      'rgba(224, 242, 254, 0.9)',
      'rgba(56, 189, 248, 0.48)',
      'rgba(14, 165, 233, 0)',
      masterAlpha * (0.5 + 0.45 * d2)
    );

    ctx.restore();
  }

  function WispController(opts) {
    var o = opts || {};
    this.store = o.store;
    this.shield = o.shield;
    this.profile = o.profile;
    this.vault = o.vault;
    this.shop = o.shop || null;
    this.mistCanvas = o.mistCanvas;
    this.isPaused = typeof o.isPaused === 'function' ? o.isPaused : function () { return false; };
    this.onLocalSoulAward = typeof o.onLocalSoulAward === 'function' ? o.onLocalSoulAward : function () {};
    this.onSyncLantern = typeof o.onSyncLantern === 'function' ? o.onSyncLantern : function () {};

    this.counterEl = document.getElementById('wisp-essence-pill');
    this.counterCountEl = document.getElementById('wisp-essence-count');
    this.pipsContainer = document.getElementById('wisp-essence-pips');
    this.bannerEl = document.getElementById('wisp-payoff-banner');
    this.empoweredEl = document.getElementById('wisp-empowered-badge');

    this.caughtCount = this.readInitialCount();
    this.spawnTimerId = null;
    this.activeWispEl = null;
    this.activeCanvasEl = null;
    this.activeRafId = 0;
    this.bannerTimerId = null;
    this.claiming = false;

    this.syncCounterUI();
    this.syncEmpoweredUI();
  }

  WispController.prototype.readInitialCount = function () {
    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;
    if (activeProf && activeProf.stats && typeof activeProf.stats.wispCount === 'number') {
      var acctCount = clampWispCount(activeProf.stats.wispCount);
      ns.utils.storage.set(WISP_PROGRESS_KEY, String(acctCount));
      return acctCount;
    }
    return clampWispCount(ns.utils.storage.get(WISP_PROGRESS_KEY, '0'));
  };

  WispController.prototype.setCaughtCount = function (count) {
    this.caughtCount = clampWispCount(count);
    ns.utils.storage.set(WISP_PROGRESS_KEY, String(this.caughtCount));
    this.syncCounterUI();
  };

  WispController.prototype.syncFromProfile = function (activeProfile) {
    if (activeProfile && activeProfile.stats && typeof activeProfile.stats.wispCount === 'number') {
      this.setCaughtCount(activeProfile.stats.wispCount);
    }
  };

  WispController.prototype.syncFromServerStatus = function (statusData) {
    if (statusData && typeof statusData.wispCount === 'number') {
      var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;
      if (activeProf) {
        this.setCaughtCount(statusData.wispCount);
      }
    }
    this.syncEmpoweredUI();
  };

  WispController.prototype.getNextDelayMs = function () {
    var base = WISP_MIN_DELAY_MS + Math.random() * WISP_DELAY_SPREAD_MS;
    var hasPd = this.shop && typeof this.shop.hasEquipped === 'function' && this.shop.hasEquipped('phantom_dancer');
    return Math.round(hasPd ? base * 0.8 : base);
  };

  WispController.prototype.readSavedNextSpawnAt = function () {
    var raw = Number(ns.utils.storage.get(WISP_NEXT_AT_KEY, '0'));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  };

  WispController.prototype.saveNextSpawnAt = function (ts) {
    ns.utils.storage.set(WISP_NEXT_AT_KEY, String(Math.round(ts)));
  };

  WispController.prototype.getCooldownRemainingMs = function () {
    var lastTs = Number(ns.utils.storage.get(WISP_LOCAL_COOLDOWN_KEY, '0')) || 0;
    if (lastTs <= 0) return 0;
    return Math.max(0, WISP_COOLDOWN_MS - (Date.now() - lastTs));
  };

  WispController.prototype.start = function () {
    var now = Date.now();
    var cdRem = this.getCooldownRemainingMs();
    var savedAt = this.readSavedNextSpawnAt();
    var delay;
    if (savedAt > now && savedAt - now <= WISP_MAX_DELAY_MS + WISP_COOLDOWN_MS) {
      delay = Math.max(cdRem, savedAt - now);
    } else if (cdRem > 0) {
      delay = cdRem + this.getNextDelayMs();
      this.saveNextSpawnAt(now + delay);
    } else if (savedAt > 0 && savedAt <= now && now - savedAt < 30000) {
      delay = 1800;
    } else {
      delay = this.getNextDelayMs();
      this.saveNextSpawnAt(now + delay);
    }
    this.scheduleNext(delay, false);
  };

  WispController.prototype.stop = function () {
    if (this.spawnTimerId) {
      clearTimeout(this.spawnTimerId);
      this.spawnTimerId = null;
    }
    this.clearActiveWisp();
  };

  WispController.prototype.scheduleNext = function (delayMs, persistTarget) {
    var self = this;
    if (this.spawnTimerId) clearTimeout(this.spawnTimerId);
    var wait = typeof delayMs === 'number' && delayMs >= 500 ? delayMs : this.getNextDelayMs();
    if (persistTarget !== false) {
      this.saveNextSpawnAt(Date.now() + wait);
    }
    this.spawnTimerId = setTimeout(function () {
      self.spawnTimerId = null;
      if (typeof document !== 'undefined' && document.hidden) {
        self.scheduleNext(4000, false);
        return;
      }
      if (self.isPaused() || self.activeWispEl) {
        self.scheduleNext(3500, false);
        return;
      }
      var cdRem = self.getCooldownRemainingMs();
      if (cdRem > 0) {
        self.scheduleNext(cdRem + 1000, true);
        return;
      }
      self.spawnWisp();
      self.scheduleNext(self.getNextDelayMs(), true);
    }, wait);
  };

  WispController.prototype.clearActiveWisp = function () {
    if (this.activeRafId) {
      cancelAnimationFrame(this.activeRafId);
      this.activeRafId = 0;
    }
    if (this.activeWispEl) {
      if (this.activeWispEl.parentNode) this.activeWispEl.parentNode.removeChild(this.activeWispEl);
      this.activeWispEl = null;
    }
    if (this.activeCanvasEl) {
      if (this.activeCanvasEl.parentNode) this.activeCanvasEl.parentNode.removeChild(this.activeCanvasEl);
      this.activeCanvasEl = null;
    }
  };

  WispController.prototype.syncCounterUI = function () {
    if (this.counterCountEl) {
      this.counterCountEl.textContent = this.caughtCount + '/' + WISPS_REQUIRED;
    }
    if (this.pipsContainer) {
      var pips = this.pipsContainer.querySelectorAll('.wisp-pip');
      for (var i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('filled', i < this.caughtCount);
      }
    }
    if (this.counterEl) {
      this.counterEl.classList.toggle('hidden', this.caughtCount <= 0);
      this.counterEl.classList.toggle('has-progress', this.caughtCount > 0);
      this.counterEl.title =
        'Catch drifting Wisp Essences (' + this.caughtCount + '/' + WISPS_REQUIRED + ') for +1 Bonus Soul';
    }
  };

  WispController.prototype.syncEmpoweredUI = function () {
    var active = Boolean(this.shield && typeof this.shield.isWispEmpowered === 'function' && this.shield.isWispEmpowered());
    if (this.empoweredEl) {
      this.empoweredEl.classList.toggle('hidden', !active);
    }
  };

  WispController.prototype.showPayoffBanner = function (message, tone) {
    if (!this.bannerEl) return;
    var self = this;
    if (this.bannerTimerId) {
      clearTimeout(this.bannerTimerId);
      this.bannerTimerId = null;
    }
    this.bannerEl.textContent = message;
    this.bannerEl.className = 'wisp-payoff-banner' + (tone ? ' tone-' + tone : '');
    if (ns.utils && ns.utils.restartCssAnimation) {
      ns.utils.restartCssAnimation(this.bannerEl, 'wisp-banner-pop', 420);
    }
    this.bannerTimerId = setTimeout(function () {
      self.bannerTimerId = null;
      if (self.bannerEl) self.bannerEl.classList.add('hidden');
    }, 5200);
  };

  WispController.prototype.buildFreeFlightPath = function () {
    var vw = typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280;
    var vh = typeof window !== 'undefined' ? window.innerHeight || 720 : 720;
    var entry = Math.floor(Math.random() * 4);
    var p0, p3;

    if (entry === 0) {
      p0 = { x: -60, y: vh * (0.18 + Math.random() * 0.62) };
      p3 = { x: vw + 60, y: vh * (0.16 + Math.random() * 0.64) };
    } else if (entry === 1) {
      p0 = { x: vw + 60, y: vh * (0.18 + Math.random() * 0.62) };
      p3 = { x: -60, y: vh * (0.16 + Math.random() * 0.64) };
    } else if (entry === 2) {
      p0 = { x: vw * (0.18 + Math.random() * 0.64), y: -60 };
      p3 = { x: vw * (0.18 + Math.random() * 0.64), y: vh + 60 };
    } else {
      p0 = { x: vw * (0.18 + Math.random() * 0.64), y: vh + 60 };
      p3 = { x: vw * (0.18 + Math.random() * 0.64), y: -60 };
    }

    var p1 = { x: vw * (0.18 + Math.random() * 0.64), y: vh * (0.16 + Math.random() * 0.66) };
    var p2 = { x: vw * (0.18 + Math.random() * 0.64), y: vh * (0.16 + Math.random() * 0.66) };

    return {
      p0: p0,
      p1: p1,
      p2: p2,
      p3: p3,
      wobbleAmpX: 20 + Math.random() * 26,
      wobbleAmpY: 22 + Math.random() * 32,
      wobbleFreq1: 1.5 + Math.random() * 1.3,
      wobbleFreq2: 2.4 + Math.random() * 1.6,
      wobblePhase: Math.random() * Math.PI * 2,
      durationMs: Math.round(WISP_FLIGHT_MIN_MS + Math.random() * WISP_FLIGHT_SPREAD_MS),
    };
  };

  WispController.prototype.spawnWisp = function () {
    if (typeof document === 'undefined' || !document.body) return null;
    this.clearActiveWisp();

    var self = this;
    var path = this.buildFreeFlightPath();
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 720;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Lightweight transient overlay canvas for silky fluid Aether Wisp rendering
    var canvas = document.createElement('canvas');
    canvas.className = 'wisp-fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = vw + 'px';
    canvas.style.height = vh + 'px';
    var ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(dpr, dpr);

    // Transparent accessible hit-button tracking the live wisp head
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'drifting-wisp';
    btn.setAttribute('aria-label', 'Catch drifting Wisp Essence');
    btn.title = 'Catch Wisp Essence';

    var hovered = false;
    btn.addEventListener('pointerenter', function () { hovered = true; });
    btn.addEventListener('pointerleave', function () { hovered = false; });

    var caught = false;
    var currentHead = { x: path.p0.x, y: path.p0.y };
    btn.addEventListener('click', function () {
      if (caught) return;
      caught = true;
      self.handleCatch(currentHead.x, currentHead.y);
    });

    document.body.appendChild(canvas);
    document.body.appendChild(btn);
    this.activeCanvasEl = canvas;
    this.activeWispEl = btn;

    var startTime = performance.now ? performance.now() : Date.now();
    var prevPos = null;
    var puffs = [];
    var motes = [];
    var lastPuffTs = 0;
    var lastMoteTs = 0;
    var lastCanvasTrailTs = 0;

    function samplePos(t) {
      var base = cubicPoint(path.p0, path.p1, path.p2, path.p3, t);
      var env = Math.sin(t * Math.PI);
      var ox =
        Math.sin(t * Math.PI * 2 * path.wobbleFreq1 + path.wobblePhase) * path.wobbleAmpX * env;
      var oy =
        Math.cos(t * Math.PI * 2 * path.wobbleFreq2 + path.wobblePhase * 0.7) * path.wobbleAmpY * env;
      return { x: base.x + ox, y: base.y + oy };
    }

    function step(nowTs) {
      if (self.activeWispEl !== btn) return;
      var ts = nowTs || Date.now();
      var elapsed = ts - startTime;
      var rawT = Math.min(1, Math.max(0, elapsed / path.durationMs));
      var easedT = Math.min(1, Math.max(0, rawT + Math.sin(rawT * Math.PI * 2) * 0.032));

      var pos = samplePos(easedT);
      var vx = prevPos ? pos.x - prevPos.x : 0;
      var vy = prevPos ? pos.y - prevPos.y : 0;
      prevPos = pos;
      currentHead = pos;

      var alpha = rawT < 0.09 ? rawT / 0.09 : rawT > 0.85 ? (1 - rawT) / 0.15 : 1;

      // Continuously emit soft rising flame-puffs so the soul looks genuinely burning & ghostly
      if (alpha > 0.1 && ts - lastPuffTs >= 24) {
        lastPuffTs = ts;
        var isBlueTip = Math.random() < 0.35;
        puffs.push({
          x: pos.x + (Math.random() - 0.5) * 6,
          y: pos.y + (Math.random() - 0.5) * 5,
          vx: -vx * 0.25 + (Math.random() - 0.5) * 0.45,
          vy: -vy * 0.18 - 0.65 - Math.random() * 0.7,
          r: 10 + Math.random() * 6,
          shrink: 0.968,
          wobblePhase: Math.random() * Math.PI * 2,
          alpha: isBlueTip ? 0.34 : 0.48,
          decay: 0.022 + Math.random() * 0.012,
          c0: isBlueTip ? 'rgba(56, 189, 248, 0.85)' : 'rgba(167, 255, 238, 0.9)',
          c1: isBlueTip ? 'rgba(29, 78, 216, 0.32)' : 'rgba(45, 226, 179, 0.38)',
        });
        if (puffs.length > 36) puffs.shift();
      }

      for (var p = puffs.length - 1; p >= 0; p--) {
        var pf = puffs[p];
        pf.wobblePhase += 0.16;
        pf.x += pf.vx + Math.sin(pf.wobblePhase) * 0.38;
        pf.y += pf.vy;
        pf.r *= pf.shrink;
        pf.alpha -= pf.decay;
        if (pf.alpha <= 0.01 || pf.r <= 1.2) puffs.splice(p, 1);
      }

      // Fine glowing stardust sparks drifting into the soul's wake
      if (alpha > 0.15 && ts - lastMoteTs >= 45) {
        lastMoteTs = ts;
        var palette = ['#ffffff', '#99f6e4', '#5efce8', '#38bdf8'];
        motes.push({
          x: pos.x + (Math.random() - 0.5) * 14,
          y: pos.y + (Math.random() - 0.5) * 14,
          vx: -vx * 0.28 + (Math.random() - 0.5) * 0.75,
          vy: -vy * 0.22 - 0.25 - Math.random() * 0.55,
          r: 1.2 + Math.random() * 1.9,
          alpha: 0.72 + Math.random() * 0.25,
          decay: 0.018 + Math.random() * 0.014,
          color: palette[Math.floor(Math.random() * palette.length)],
        });
        if (motes.length > 34) motes.shift();
      }

      for (var m = motes.length - 1; m >= 0; m--) {
        motes[m].x += motes[m].vx;
        motes[m].y += motes[m].vy;
        motes[m].alpha -= motes[m].decay;
        if (motes[m].alpha <= 0) motes.splice(m, 1);
      }

      if (ctx) {
        ctx.clearRect(0, 0, vw, vh);
        renderSoulWispFrame(ctx, pos, puffs, motes, elapsed * 0.001, alpha, hovered);
      }

      btn.style.transform =
        'translate3d(' + (pos.x - 36).toFixed(1) + 'px, ' + (pos.y - 36).toFixed(1) + 'px, 0)';

      if (
        alpha > 0.25 &&
        ts - lastCanvasTrailTs >= 90 &&
        self.mistCanvas &&
        typeof self.mistCanvas.emitWispTrail === 'function'
      ) {
        lastCanvasTrailTs = ts;
        self.mistCanvas.emitWispTrail(pos.x, pos.y, vx, vy, '#2de2b3');
      }

      if (rawT >= 1) {
        self.clearActiveWisp();
        return;
      }
      self.activeRafId = requestAnimationFrame(step);
    }

    this.activeRafId = requestAnimationFrame(step);
    return btn;
  };

  WispController.prototype.handleCatch = function (clientX, clientY) {
    this.clearActiveWisp();

    if (this.mistCanvas && typeof this.mistCanvas.emitWispBurst === 'function') {
      this.mistCanvas.emitWispBurst(clientX, clientY, '#2de2b3');
    }
    if (ns.audio && typeof ns.audio.playWispCatch === 'function') {
      ns.audio.playWispCatch();
    }

    var nextCount = this.caughtCount + 1;

    if (nextCount >= WISPS_REQUIRED) {
      this.setCaughtCount(0);
      this.triggerPayoff();
      return;
    }

    this.setCaughtCount(nextCount);
    if (this.counterEl && ns.utils && ns.utils.restartCssAnimation) {
      ns.utils.restartCssAnimation(this.counterEl, 'wisp-pill-pulse', 420);
    }

    // Persist 1/3 or 2/3 progress on the signed-in account across sessions/devices
    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;
    var isRemote = Boolean(this.shield && this.shield.getStoreMode && this.shield.getStoreMode() === 'remote');
    if (activeProf && isRemote && this.store && typeof this.store.catchWisp === 'function') {
      var self = this;
      this.store
        .catchWisp()
        .then(function (res) {
          if (res && res.stats && self.profile && typeof self.profile.handleUnlockedAchievements === 'function') {
            self.profile.handleUnlockedAchievements([], null, res.stats);
          }
        })
        .catch(function () {});
    }
  };

  WispController.prototype.applyOfflinePayoff = function () {
    var now = Date.now();
    var lastTs = Number(ns.utils.storage.get(WISP_LOCAL_COOLDOWN_KEY, '0')) || 0;
    if (lastTs > 0 && now - lastTs < WISP_COOLDOWN_MS) {
      var secs = Math.max(1, Math.ceil((WISP_COOLDOWN_MS - (now - lastTs)) / 1000));
      this.showPayoffBanner('The Mist needs ' + secs + 's before another Wisp Essence manifests.', 'warn');
      return;
    }
    ns.utils.storage.set(WISP_LOCAL_COOLDOWN_KEY, String(now));
    this.scheduleNext(WISP_COOLDOWN_MS + this.getNextDelayMs(), true);

    var hourly = this.shield ? this.shield.getHourlyQuotaStatus(now) : { remaining: 1 };
    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;

    if (activeProf && this.profile && typeof this.profile.handleUnlockedAchievements === 'function') {
      var prevStats = activeProf.stats || {};
      var nextWispTrials = (Number(prevStats.wispTrials) || 0) + 1;
      var nextStats = hourly.remaining <= 0
        ? Object.assign({}, prevStats, {
            lifetimeSouls: (Number(prevStats.lifetimeSouls) || 0) + 1,
            dailySouls: (Number(prevStats.dailySouls) || 0) + 1,
            wispCount: 0,
            wispTrials: nextWispTrials,
          })
        : Object.assign({}, prevStats, { wispCount: 0, wispTrials: nextWispTrials });
      var unlockIds = ['wisping'];
      if (nextWispTrials >= 10) unlockIds.push('fishing_of_the_wisping');
      this.profile.handleUnlockedAchievements(unlockIds, null, nextStats);
    }

    var wispEssSuffix = '';
    if (this.shop && typeof this.shop.applyOfflineWispDrop === 'function') {
      var offlineDrop = this.shop.applyOfflineWispDrop();
      var baseGain = offlineDrop && typeof offlineDrop === 'object' ? Number(offlineDrop.base) || 0 : 0;
      var ludensGain = offlineDrop && typeof offlineDrop === 'object' ? Number(offlineDrop.ludens) || 0 : 0;
      if (ludensGain > 0 && typeof this.shop.triggerItemProcEffects === 'function') {
        this.shop.triggerItemProcEffects(['ludens_echo']);
      }
      if (baseGain > 0 && ludensGain > 0) {
        wispEssSuffix = " \u00B7 +" + baseGain + " Mist Essence \u00B7 Luden's Echo (+" + ludensGain + ')';
      } else if (ludensGain > 0) {
        wispEssSuffix = " \u00B7 Luden's Echo (+" + ludensGain + ' Mist Essence)';
      } else if (baseGain > 0) {
        wispEssSuffix = ' \u00B7 +' + baseGain + ' Mist Essence';
      }
    }

    if (hourly.remaining <= 0) {
      this.onLocalSoulAward(1);
      if (this.store && this.store.recordLeaderboardHarvest && this.vault) {
        var self = this;
        this.store
          .recordLeaderboardHarvest({
            wardenName: activeProf ? activeProf.username : '',
            crime: '',
            amount: 1,
          })
          .then(function (d) {
            self.vault.renderLeaderboard(d);
            if ((!d || typeof d.total !== 'number') && self.store.incrementDailyCount) {
              return self.store.incrementDailyCount(1).then(function (daily) { self.vault.applyDailyPayload(daily); });
            }
          })
          .catch(function () {});
      }
      this.onSyncLantern();
      this.showPayoffBanner('+1 Soul from Wisp Essence' + wispEssSuffix, 'soul');
    } else {
      if (this.shield && typeof this.shield.setWispEmpowered === 'function') {
        this.shield.setWispEmpowered(true);
      }
      this.syncEmpoweredUI();
      this.showPayoffBanner('Wisp Empowered (+1 Bonus Soul on Next Harvest)' + wispEssSuffix, 'buff');
    }
  };

  WispController.prototype.triggerPayoff = function () {
    var self = this;
    if (ns.audio && typeof ns.audio.playWispComplete === 'function') {
      ns.audio.playWispComplete();
    }

    var isRemote = Boolean(this.shield && this.shield.getStoreMode && this.shield.getStoreMode() === 'remote');
    if (!isRemote || !this.store || typeof this.store.claimWisp !== 'function') {
      this.applyOfflinePayoff();
      return;
    }

    if (this.claiming) return;
    this.claiming = true;
    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;

    this.store
      .claimWisp(activeProf ? activeProf.key : null)
      .then(function (res) {
        self.claiming = false;
        if (!res || !res.ok) return;

        ns.utils.storage.set(WISP_LOCAL_COOLDOWN_KEY, String(Date.now()));
        self.scheduleNext(WISP_COOLDOWN_MS + self.getNextDelayMs(), true);

        if (self.shield && typeof self.shield.setWispEmpowered === 'function') {
          self.shield.setWispEmpowered(Boolean(res.wispEmpowered));
        }
        if (res.shop && self.shop && typeof self.shop.syncFromServer === 'function') {
          self.shop.syncFromServer(res.shop);
        }
        if (self.shield && res.bonuses && typeof self.shield.setAccountBonuses === 'function') {
          self.shield.setAccountBonuses(res.bonuses);
        }
        if (self.profile && typeof self.profile.handleUnlockedAchievements === 'function') {
          if ((Array.isArray(res.newlyUnlocked) && res.newlyUnlocked.length) || res.stats || res.bonuses) {
            self.profile.handleUnlockedAchievements(res.newlyUnlocked, res.bonuses, res.stats);
          }
        }

        var baseEss = typeof res.wispBaseEssence === 'number' ? res.wispBaseEssence : 0;
        var ludensEss = typeof res.ludensEssenceGained === 'number'
          ? res.ludensEssenceGained
          : (res.ludensEchoProc ? 2 : 0);
        if (ludensEss > 0 && self.shop && typeof self.shop.triggerItemProcEffects === 'function') {
          self.shop.triggerItemProcEffects(['ludens_echo']);
        }
        var essSuffix = '';
        if (baseEss > 0 && ludensEss > 0) {
          essSuffix = " \u00B7 +" + baseEss + " Mist Essence \u00B7 Luden's Echo (+" + ludensEss + ')';
        } else if (ludensEss > 0) {
          essSuffix = " \u00B7 Luden's Echo (+" + ludensEss + ' Mist Essence)';
        } else if (baseEss > 0) {
          essSuffix = ' \u00B7 +' + baseEss + ' Mist Essence';
        } else if ((Number(res.essenceGained) || 0) > 0) {
          essSuffix = ' \u00B7 +' + Number(res.essenceGained) + ' Mist Essence';
        }
        if (res.mode === 'direct_soul') {
          self.onLocalSoulAward(Number(res.bonusSouls) || 1);
          if (res.daily && self.vault) {
            self.vault.applyDailyPayload(
              self.store.normalizeDailyPayload ? self.store.normalizeDailyPayload(res.daily) : res.daily
            );
          }
          if (res.leaderboard && self.vault) {
            self.vault.renderLeaderboard(res.leaderboard);
          }
          self.syncEmpoweredUI();
          self.onSyncLantern();
          self.showPayoffBanner('+1 Soul from Wisp Essence' + essSuffix, 'soul');
        } else {
          self.syncEmpoweredUI();
          self.showPayoffBanner('Wisp Empowered (+1 Bonus Soul on Next Harvest)' + essSuffix, 'buff');
        }
      })
      .catch(function (err) {
        self.claiming = false;
        if (err && err.isDomainError && err.code === 'wisp_cooldown') {
          var retryMs = Math.max(1000, Number(err.retryAfterMs) || WISP_COOLDOWN_MS);
          ns.utils.storage.set(WISP_LOCAL_COOLDOWN_KEY, String(Date.now() - (WISP_COOLDOWN_MS - retryMs)));
          self.scheduleNext(retryMs + self.getNextDelayMs(), true);
          var secs = Math.max(1, Math.ceil(retryMs / 1000));
          self.showPayoffBanner('Wisp resonance cooling down (' + secs + 's).', 'warn');
          return;
        }
        self.applyOfflinePayoff();
      });
  };

  ns.WispController = WispController;
})((window.SoulHarvester = window.SoulHarvester || {}));
