(function (ns) {
  'use strict';

  var WISP_MIN_DELAY_MS = 37000;
  var WISP_DELAY_SPREAD_MS = 35000; // 37s - 72s
  var WISP_MAX_DELAY_MS = WISP_MIN_DELAY_MS + WISP_DELAY_SPREAD_MS;
  var WISP_FLIGHT_MIN_MS = 8600;
  var WISP_FLIGHT_SPREAD_MS = 1800;
  var ARDENT_CENSER_INTERVAL_MS = 15000;
  var ARDENT_CENSER_LIFETIME_MS = 2000;
  var WISPS_REQUIRED = 3;
  var WISP_COOLDOWN_MS = 110 * 1000;
  var WISP_LOCAL_COOLDOWN_KEY = 'soul_harvester_wisp_cd_v1';
  var WISP_PROGRESS_KEY = 'soul_harvester_wisp_progress_v1';
  var WISP_NEXT_AT_KEY = 'soul_harvester_wisp_next_at_v1';
  var MOTE_PALETTE = ['#ffffff', '#99f6e4', '#5efce8', '#38bdf8'];
  var SPRITE_SIZE = 128;
  var _wispSprites = null;

  function clampWispCount(raw, maxReq) {
    var n = Math.floor(Number(raw) || 0);
    var req = typeof maxReq === 'number' && maxReq >= 3 ? maxReq : WISPS_REQUIRED;
    return n < 0 ? 0 : n >= req ? 0 : n;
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

  function createGlowSprite(innerColor, midColor, outerColor) {
    var c = document.createElement('canvas');
    c.width = SPRITE_SIZE;
    c.height = SPRITE_SIZE;
    var sctx = c.getContext('2d');
    if (!sctx) return null;
    var half = SPRITE_SIZE / 2;
    var grad = sctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, outerColor);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    return c;
  }

  function getWispSprites() {
    if (_wispSprites) return _wispSprites;
    if (typeof document === 'undefined') return null;
    _wispSprites = {
      ambientHalo: createGlowSprite('rgba(45, 226, 179, 0.24)', 'rgba(14, 165, 233, 0.11)', 'rgba(6, 40, 68, 0)'),
      puffMint: createGlowSprite('rgba(167, 255, 238, 0.9)', 'rgba(45, 226, 179, 0.38)', 'rgba(14, 116, 144, 0)'),
      puffBlue: createGlowSprite('rgba(56, 189, 248, 0.85)', 'rgba(29, 78, 216, 0.32)', 'rgba(14, 116, 144, 0)'),
      heartOuter: createGlowSprite('rgba(220, 255, 248, 0.85)', 'rgba(45, 226, 179, 0.45)', 'rgba(14, 165, 233, 0)'),
      heartInner: createGlowSprite('rgba(255, 255, 255, 1)', 'rgba(167, 255, 238, 0.72)', 'rgba(45, 226, 179, 0)'),
      orb1: createGlowSprite('rgba(255, 255, 255, 0.95)', 'rgba(94, 252, 232, 0.5)', 'rgba(45, 226, 179, 0)'),
      orb2: createGlowSprite('rgba(224, 242, 254, 0.9)', 'rgba(56, 189, 248, 0.48)', 'rgba(14, 165, 233, 0)'),
      motes: MOTE_PALETTE.map(function (color) {
        return createGlowSprite(color, 'rgba(45, 226, 179, 0.4)', 'rgba(14, 165, 233, 0)');
      }),
    };
    return _wispSprites;
  }

  function drawGlowSprite(ctx, sprite, x, y, radius, alpha) {
    if (!sprite || radius <= 0.5 || alpha <= 0.005) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  }

  function renderSoulWispFrame(ctx, head, puffs, motes, phase, masterAlpha, hoverBoost) {
    var sprites = getWispSprites();
    if (!sprites) return;
    var hx = head.x;
    var hy = head.y;
    var boost = hoverBoost ? 1.18 : 1;
    var pulse = 1 + Math.sin(phase * 5.2) * 0.1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Wide diffused ambient spectral mist halo (soft emerald-cyan -> deep Shadow Isles blue)
    drawGlowSprite(ctx, sprites.ambientHalo, hx, hy - 2, 54 * boost * pulse, masterAlpha);

    // 2. Continuously rising, billowing ghostly flame-puffs (creates a real living soul flame!)
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[i];
      if (p.alpha <= 0.008) continue;
      drawGlowSprite(
        ctx,
        p.isBlueTip ? sprites.puffBlue : sprites.puffMint,
        p.x,
        p.y,
        p.r * boost,
        p.alpha * masterAlpha
      );
    }

    // 3. Soft shimmering trail sparks peeling off behind the soul
    for (var m = 0; m < motes.length; m++) {
      var pt = motes[m];
      if (pt.alpha <= 0.008) continue;
      drawGlowSprite(ctx, sprites.motes[pt.colorIdx], pt.x, pt.y, pt.r * 2.6, pt.alpha * masterAlpha);
    }

    // 4. Glowing soul heart (layered soft light — zero hard edges!)
    drawGlowSprite(ctx, sprites.heartOuter, hx, hy, 24 * boost * pulse, masterAlpha);
    drawGlowSprite(ctx, sprites.heartInner, hx, hy + 1, 11.5 * boost * pulse, masterAlpha);

    // 5. Two delicate orbiting spirit motes dancing around the soul in tilted ellipses
    var orbitSpeed = hoverBoost ? 4.4 : 2.7;
    var a1 = phase * orbitSpeed;
    var ox1 = hx + Math.cos(a1) * 18 * boost;
    var oy1 = hy + Math.sin(a1) * 9 * boost - 3;
    var d1 = 0.7 + 0.3 * Math.sin(a1);
    drawGlowSprite(ctx, sprites.orb1, ox1, oy1, 6.5 * d1 * boost, masterAlpha * (0.55 + 0.45 * d1));

    var a2 = -phase * (orbitSpeed * 0.78) + 2.1;
    var ox2 = hx + Math.cos(a2) * 14 * boost;
    var oy2 = hy + Math.sin(a2) * 15 * boost - 5;
    var d2 = 0.7 + 0.3 * Math.cos(a2);
    drawGlowSprite(ctx, sprites.orb2, ox2, oy2, 5.5 * d2 * boost, masterAlpha * (0.5 + 0.45 * d2));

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
    this.staggerTimerId = null;
    this.activeWisps = [];
    this.activeCanvasEl = null;
    this.activeRafId = 0;
    this.bannerTimerId = null;
    this.claiming = false;
    this._wispOpSeq = 0;
    this._wispQueue = Promise.resolve();
    this._hadPhantomDancer = this.hasEquipped('phantom_dancer');
    this._hadArdentCenser = this.hasEquipped('ardent_censer');

    this.syncCounterUI();
    this.syncEmpoweredUI();
  }

  WispController.prototype.hasEquipped = function (itemId) {
    return Boolean(this.shop && typeof this.shop.hasEquipped === 'function' && this.shop.hasEquipped(itemId));
  };

  WispController.prototype.isRemoteMode = function () {
    return Boolean(this.shield && this.shield.getStoreMode && this.shield.getStoreMode() === 'remote');
  };

  WispController.prototype.stopCanvasLoop = function () {
    if (this.activeRafId) {
      cancelAnimationFrame(this.activeRafId);
      this.activeRafId = 0;
    }
    if (this.activeCanvasEl) {
      this.activeCanvasEl.width = 0;
      this.activeCanvasEl.height = 0;
      if (this.activeCanvasEl.parentNode) this.activeCanvasEl.parentNode.removeChild(this.activeCanvasEl);
      this.activeCanvasEl = null;
    }
  };

  WispController.prototype.formatAndTriggerEssence = function (opts) {
    var baseEss = Number(opts.base) || 0;
    var procs = [];
    var parts = [];
    if (baseEss > 0) parts.push('+' + baseEss + ' Mist Essence');
    var rewardIds = Array.isArray(ns.WISP_REWARD_ITEM_IDS)
      ? ns.WISP_REWARD_ITEM_IDS
      : ['ardent_censer', 'ludens_echo', 'frozen_heart'];
    for (var i = 0; i < rewardIds.length; i++) {
      var handler = ns.getItemHandler ? ns.getItemHandler(rewardIds[i]) : null;
      var amount = handler && handler.wispRewardKey ? Number(opts[handler.wispRewardKey]) || 0 : 0;
      if (amount > 0) {
        if (handler.wispProcId) procs.push(handler.wispProcId);
        if (typeof handler.formatWispReward === 'function') parts.push(handler.formatWispReward(amount));
      }
    }
    if (opts.zhonyaProtected) procs.push('zhonyas_hourglass');
    if (opts.zhonyaRecharged) procs.push('zhonyas_recharged');
    if (procs.length && this.shop && typeof this.shop.triggerItemProcEffects === 'function') {
      this.shop.triggerItemProcEffects(procs);
    }
    if (parts.length) return ' \u00B7 ' + parts.join(' \u00B7 ');
    var fallbackTotal = Number(opts.fallbackTotal) || 0;
    return fallbackTotal > 0 ? ' \u00B7 +' + fallbackTotal + ' Mist Essence' : '';
  };

  WispController.prototype.onShopChange = function () {
    this.syncCounterUI();
    var hasArdent = this.hasEquipped('ardent_censer');
    if (!hasArdent && this._hadArdentCenser && this.staggerTimerId) {
      clearTimeout(this.staggerTimerId);
      this.staggerTimerId = null;
    }
    this._hadArdentCenser = hasArdent;
    var hasPd = this.hasEquipped('phantom_dancer');
    if (hasPd !== this._hadPhantomDancer) {
      this._hadPhantomDancer = hasPd;
      if (hasPd) {
        var now = Date.now();
        var savedAt = this.readSavedNextSpawnAt();
        if (savedAt > now) {
          var cdRem = this.getCooldownRemainingMs();
          var remaining = savedAt - now;
          var extra = Math.max(0, remaining - cdRem);
          if (extra > 1000) {
            this.scheduleNext(cdRem + Math.round(extra * 0.75), true);
          }
        }
      }
    }
  };

  WispController.prototype.getWispsRequired = function () {
    var fh = ns.getItemHandler ? ns.getItemHandler('frozen_heart') : null;
    var bonus = fh && typeof fh.wispRequiredBonus === 'number' ? fh.wispRequiredBonus : 1;
    return this.hasEquipped('frozen_heart') ? WISPS_REQUIRED + bonus : WISPS_REQUIRED;
  };

  WispController.prototype.readInitialCount = function () {
    var req = this.getWispsRequired();
    var localStored = clampWispCount(ns.utils.storage.get(WISP_PROGRESS_KEY, '0'), req);
    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;
    if (activeProf && activeProf.stats && typeof activeProf.stats.wispCount === 'number') {
      var acctCount = clampWispCount(activeProf.stats.wispCount, req);
      var resolved = this.isRemoteMode() ? acctCount : Math.max(localStored, acctCount);
      ns.utils.storage.set(WISP_PROGRESS_KEY, String(resolved));
      return resolved;
    }
    return localStored;
  };

  WispController.prototype.setCaughtCount = function (count) {
    this.caughtCount = clampWispCount(count, this.getWispsRequired());
    ns.utils.storage.set(WISP_PROGRESS_KEY, String(this.caughtCount));
    this.syncCounterUI();
  };

  WispController.prototype.syncFromProfile = function (activeProfile) {
    if (activeProfile && activeProfile.stats && typeof activeProfile.stats.wispCount === 'number') {
      var req = this.getWispsRequired();
      var acctCount = clampWispCount(activeProfile.stats.wispCount, req);
      this.setCaughtCount(this.isRemoteMode() ? acctCount : Math.max(this.caughtCount, acctCount));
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
    var ardent = ns.getItemHandler ? ns.getItemHandler('ardent_censer') : null;
    var pd = ns.getItemHandler ? ns.getItemHandler('phantom_dancer') : null;
    var ardentBonus = ardent && ardent.wispIntervalBonusMs ? ardent.wispIntervalBonusMs : ARDENT_CENSER_INTERVAL_MS;
    var base = WISP_MIN_DELAY_MS + Math.random() * WISP_DELAY_SPREAD_MS + (this.hasEquipped('ardent_censer') ? ardentBonus : 0);
    return Math.round(this.hasEquipped('phantom_dancer') ? (pd && pd.wispDelayMult ? base * pd.wispDelayMult : base * 0.75) : base);
  };

  WispController.prototype.readSavedNextSpawnAt = function () {
    var raw = Number(ns.utils.storage.get(WISP_NEXT_AT_KEY, '0'));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  };

  WispController.prototype.saveNextSpawnAt = function (ts) {
    ns.utils.storage.set(WISP_NEXT_AT_KEY, String(Math.round(ts)));
  };

  WispController.prototype.getWispCooldownMs = function () {
    if (!this.hasEquipped('phantom_dancer')) return WISP_COOLDOWN_MS;
    var pd = ns.getItemHandler ? ns.getItemHandler('phantom_dancer') : null;
    var reduction = (pd && typeof pd.wispCooldownReductionMs === 'number')
      ? pd.wispCooldownReductionMs
      : (ns.PHANTOM_DANCER_WISP_COOLDOWN_REDUCTION_MS || 10000);
    return Math.max(1000, WISP_COOLDOWN_MS - reduction);
  };

  WispController.prototype.getCooldownRemainingMs = function () {
    var lastTs = Number(ns.utils.storage.get(WISP_LOCAL_COOLDOWN_KEY, '0')) || 0;
    if (lastTs <= 0) return 0;
    return Math.max(0, this.getWispCooldownMs() - (Date.now() - lastTs));
  };

  WispController.prototype.start = function () {
    var now = Date.now();
    var cdRem = this.getCooldownRemainingMs();
    var savedAt = this.readSavedNextSpawnAt();
    var delay;
    if (savedAt > now && savedAt - now <= WISP_MAX_DELAY_MS + ARDENT_CENSER_INTERVAL_MS + WISP_COOLDOWN_MS) {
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
      if (self.isPaused() || (self.activeWisps && self.activeWisps.length > 0) || self.staggerTimerId) {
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
    if (this.staggerTimerId) {
      clearTimeout(this.staggerTimerId);
      this.staggerTimerId = null;
    }
    if (Array.isArray(this.activeWisps)) {
      for (var i = 0; i < this.activeWisps.length; i++) {
        var btn = this.activeWisps[i] && this.activeWisps[i].btn;
        if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
      }
    }
    this.activeWisps = [];
    this.stopCanvasLoop();
  };

  WispController.prototype.removeWisp = function (wispObj) {
    if (!wispObj) return;
    if (wispObj.btn && wispObj.btn.parentNode) {
      wispObj.btn.parentNode.removeChild(wispObj.btn);
    }
    if (Array.isArray(this.activeWisps)) {
      var idx = this.activeWisps.indexOf(wispObj);
      if (idx >= 0) this.activeWisps.splice(idx, 1);
    }
    if ((!this.activeWisps || this.activeWisps.length === 0) && !this.staggerTimerId) {
      this.stopCanvasLoop();
    }
  };

  WispController.prototype.syncCounterUI = function () {
    var req = this.getWispsRequired();
    if (this.caughtCount >= req) {
      this.caughtCount = Math.max(0, req - 1);
      ns.utils.storage.set(WISP_PROGRESS_KEY, String(this.caughtCount));
    }
    if (this.counterCountEl) {
      this.counterCountEl.textContent = this.caughtCount + '/' + req;
    }
    if (this.pipsContainer) {
      var pips = this.pipsContainer.querySelectorAll('.wisp-pip');
      if (pips.length !== req && typeof document !== 'undefined') {
        var pipsHtml = '';
        for (var p = 0; p < req; p++) pipsHtml += '<span class="wisp-pip"></span>';
        this.pipsContainer.innerHTML = pipsHtml;
        pips = this.pipsContainer.querySelectorAll('.wisp-pip');
      }
      for (var i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('filled', i < this.caughtCount);
      }
    }
    if (this.counterEl) {
      this.counterEl.classList.toggle('hidden', this.caughtCount <= 0);
      this.counterEl.classList.toggle('has-progress', this.caughtCount > 0);
      this.counterEl.title =
        'Catch drifting Wisp Essences (' + this.caughtCount + '/' + req + ') for +1 Bonus Soul';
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

  WispController.prototype.buildFreeFlightPath = function (forcedEntry) {
    var vw = typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280;
    var vh = typeof window !== 'undefined' ? window.innerHeight || 720 : 720;
    var entry = typeof forcedEntry === 'number' && forcedEntry >= 0 && forcedEntry <= 3
      ? forcedEntry
      : Math.floor(Math.random() * 4);
    var p0, p3;

    if (entry < 2) {
      var fromLeft = entry === 0;
      p0 = { x: fromLeft ? -60 : vw + 60, y: vh * (0.18 + Math.random() * 0.62) };
      p3 = { x: fromLeft ? vw + 60 : -60, y: vh * (0.16 + Math.random() * 0.64) };
    } else {
      var fromTop = entry === 2;
      p0 = { x: vw * (0.18 + Math.random() * 0.64), y: fromTop ? -60 : vh + 60 };
      p3 = { x: vw * (0.18 + Math.random() * 0.64), y: fromTop ? vh + 60 : -60 };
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
      durationMs: Math.round(
        WISP_FLIGHT_MIN_MS +
        Math.random() * WISP_FLIGHT_SPREAD_MS +
        (this.shop && typeof this.shop.getUpgradeTier === 'function' ? this.shop.getUpgradeTier('wisp_magnet') * 2000 : 0) +
        (this.hasEquipped('ardent_censer') ? ARDENT_CENSER_LIFETIME_MS : 0)
      ),
    };
  };

  WispController.prototype.spawnWisp = function () {
    if (typeof document === 'undefined' || !document.body) return null;
    this.clearActiveWisp();

    if (
      this.hasEquipped('phantom_dancer') &&
      typeof this.shop.triggerItemProcEffects === 'function'
    ) {
      this.shop.triggerItemProcEffects(['phantom_dancer']);
    }

    var self = this;
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 720;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Single shared transient overlay canvas for 1–2 simultaneous drifting Wisps
    var canvas = document.createElement('canvas');
    canvas.className = 'wisp-fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = vw + 'px';
    canvas.style.height = vh + 'px';
    var ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(dpr, dpr);
    document.body.appendChild(canvas);
    this.activeCanvasEl = canvas;

    function createWispInstance(forcedEntry) {
      var path = self.buildFreeFlightPath(forcedEntry);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'drifting-wisp';
      btn.setAttribute('aria-label', 'Catch drifting Wisp Essence');
      btn.title = 'Catch Wisp Essence';

      var wispObj = {
        btn: btn,
        path: path,
        hovered: false,
        caught: false,
        startTime: performance.now ? performance.now() : Date.now(),
        prevPos: null,
        currentHead: { x: path.p0.x, y: path.p0.y },
        puffs: [],
        motes: [],
        lastPuffTs: 0,
        lastMoteTs: 0,
        lastCanvasTrailTs: 0,
      };
      btn.addEventListener('pointerenter', function () { wispObj.hovered = true; });
      btn.addEventListener('pointerleave', function () { wispObj.hovered = false; });
      btn.addEventListener('click', function () {
        if (wispObj.caught) return;
        wispObj.caught = true;
        self.handleCatch(wispObj.currentHead.x, wispObj.currentHead.y, wispObj);
      });
      document.body.appendChild(btn);
      self.activeWisps.push(wispObj);
      return wispObj;
    }

    function samplePos(path, t) {
      var base = cubicPoint(path.p0, path.p1, path.p2, path.p3, t);
      var env = Math.sin(t * Math.PI);
      var ox =
        Math.sin(t * Math.PI * 2 * path.wobbleFreq1 + path.wobblePhase) * path.wobbleAmpX * env;
      var oy =
        Math.cos(t * Math.PI * 2 * path.wobbleFreq2 + path.wobblePhase * 0.7) * path.wobbleAmpY * env;
      return { x: base.x + ox, y: base.y + oy };
    }

    function step(nowTs) {
      if (self.activeCanvasEl !== canvas) return;
      var ts = typeof nowTs === 'number' ? nowTs : Date.now();
      var isHidden = typeof document !== 'undefined' && document.hidden;
      if (ctx && !isHidden) ctx.clearRect(0, 0, vw, vh);

      for (var w = self.activeWisps.length - 1; w >= 0; w--) {
        var wisp = self.activeWisps[w];
        var elapsed = ts - wisp.startTime;
        var rawT = Math.min(1, Math.max(0, elapsed / wisp.path.durationMs));
        var easedT = Math.min(1, Math.max(0, rawT + Math.sin(rawT * Math.PI * 2) * 0.032));

        var pos = samplePos(wisp.path, easedT);
        var vx = wisp.prevPos ? pos.x - wisp.prevPos.x : 0;
        var vy = wisp.prevPos ? pos.y - wisp.prevPos.y : 0;
        wisp.prevPos = pos;
        wisp.currentHead = pos;

        var alpha = rawT < 0.09 ? rawT / 0.09 : rawT > 0.85 ? (1 - rawT) / 0.15 : 1;

        if (alpha > 0.1 && ts - wisp.lastPuffTs >= 24) {
          wisp.lastPuffTs = ts;
          var isBlueTip = Math.random() < 0.35;
          wisp.puffs.push({
            x: pos.x + (Math.random() - 0.5) * 6,
            y: pos.y + (Math.random() - 0.5) * 5,
            vx: -vx * 0.25 + (Math.random() - 0.5) * 0.45,
            vy: -vy * 0.18 - 0.65 - Math.random() * 0.7,
            r: 10 + Math.random() * 6,
            shrink: 0.968,
            wobblePhase: Math.random() * Math.PI * 2,
            alpha: isBlueTip ? 0.34 : 0.48,
            decay: 0.022 + Math.random() * 0.012,
            isBlueTip: isBlueTip,
          });
          if (wisp.puffs.length > 36) wisp.puffs.shift();
        }

        for (var p = wisp.puffs.length - 1; p >= 0; p--) {
          var pf = wisp.puffs[p];
          pf.wobblePhase += 0.16;
          pf.x += pf.vx + Math.sin(pf.wobblePhase) * 0.38;
          pf.y += pf.vy;
          pf.r *= pf.shrink;
          pf.alpha -= pf.decay;
          if (pf.alpha <= 0.01 || pf.r <= 1.2) {
            var lastPuff = wisp.puffs.pop();
            if (p < wisp.puffs.length) wisp.puffs[p] = lastPuff;
          }
        }

        if (alpha > 0.15 && ts - wisp.lastMoteTs >= 45) {
          wisp.lastMoteTs = ts;
          wisp.motes.push({
            x: pos.x + (Math.random() - 0.5) * 14,
            y: pos.y + (Math.random() - 0.5) * 14,
            vx: -vx * 0.28 + (Math.random() - 0.5) * 0.75,
            vy: -vy * 0.22 - 0.25 - Math.random() * 0.55,
            r: 1.2 + Math.random() * 1.9,
            alpha: 0.72 + Math.random() * 0.25,
            decay: 0.018 + Math.random() * 0.014,
            colorIdx: Math.floor(Math.random() * MOTE_PALETTE.length),
          });
          if (wisp.motes.length > 34) wisp.motes.shift();
        }

        for (var m = wisp.motes.length - 1; m >= 0; m--) {
          var mt = wisp.motes[m];
          mt.x += mt.vx;
          mt.y += mt.vy;
          mt.alpha -= mt.decay;
          if (mt.alpha <= 0) {
            var lastMote = wisp.motes.pop();
            if (m < wisp.motes.length) wisp.motes[m] = lastMote;
          }
        }

        if (ctx) {
          renderSoulWispFrame(ctx, pos, wisp.puffs, wisp.motes, elapsed * 0.001, alpha, wisp.hovered);
        }

        wisp.btn.style.transform =
          'translate3d(' + (pos.x - 36).toFixed(1) + 'px, ' + (pos.y - 36).toFixed(1) + 'px, 0)';

        if (
          alpha > 0.25 &&
          ts - wisp.lastCanvasTrailTs >= 90 &&
          self.mistCanvas &&
          typeof self.mistCanvas.emitWispTrail === 'function'
        ) {
          wisp.lastCanvasTrailTs = ts;
          self.mistCanvas.emitWispTrail(pos.x, pos.y, vx, vy, '#2de2b3');
        }

        if (rawT >= 1) {
          self.removeWisp(wisp);
        }
      }

      if (self.activeCanvasEl === canvas && (self.activeWisps.length > 0 || self.staggerTimerId)) {
        self.activeRafId = requestAnimationFrame(step);
      } else {
        self.activeRafId = 0;
      }
    }

    var entry1 = Math.floor(Math.random() * 4);
    var first = createWispInstance(entry1);
    if (this.hasEquipped('ardent_censer')) {
      var staggerMs = Math.round(400 + Math.random() * 500);
      this.staggerTimerId = setTimeout(function () {
        self.staggerTimerId = null;
        if (self.activeCanvasEl !== canvas) return;
        createWispInstance(entry1 ^ 1);
        if (!self.activeRafId) {
          self.activeRafId = requestAnimationFrame(step);
        }
      }, staggerMs);
    }

    this.activeRafId = requestAnimationFrame(step);
    return first.btn;
  };

  WispController.prototype.handleCatch = function (clientX, clientY, wispObj) {
    if (wispObj) {
      this.removeWisp(wispObj);
    } else {
      this.clearActiveWisp();
    }

    if (this.mistCanvas && typeof this.mistCanvas.emitWispBurst === 'function') {
      this.mistCanvas.emitWispBurst(clientX, clientY, '#2de2b3');
    }
    if (ns.audio && typeof ns.audio.playWispCatch === 'function') {
      ns.audio.playWispCatch();
    }

    var seq = ++this._wispOpSeq;
    var nextCount = this.caughtCount + 1;

    if (nextCount >= this.getWispsRequired()) {
      this.setCaughtCount(0);
      this.triggerPayoff(seq);
      return;
    }

    this.setCaughtCount(nextCount);
    if (this.counterEl && ns.utils && ns.utils.restartCssAnimation) {
      ns.utils.restartCssAnimation(this.counterEl, 'wisp-pill-pulse', 420);
    }

    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;
    if (activeProf && this.isRemoteMode() && this.store && typeof this.store.catchWisp === 'function') {
      var self = this;
      this._wispQueue = this._wispQueue
        .catch(function () {})
        .then(function () {
          return self.store.catchWisp();
        })
        .then(function (res) {
          if (seq !== self._wispOpSeq) return;
          if (res && res.stats && self.profile && typeof self.profile.handleUnlockedAchievements === 'function') {
            self.profile.handleUnlockedAchievements([], null, res.stats);
          }
        })
        .catch(function () {});
    } else if (activeProf && this.profile && typeof this.profile.handleUnlockedAchievements === 'function') {
      this.profile.handleUnlockedAchievements([], null, Object.assign({}, activeProf.stats || {}, { wispCount: nextCount }));
    }
  };

  WispController.prototype.applyOfflinePayoff = function () {
    var now = Date.now();
    var cooldownMs = this.getWispCooldownMs();
    var lastTs = Number(ns.utils.storage.get(WISP_LOCAL_COOLDOWN_KEY, '0')) || 0;
    if (lastTs > 0 && now - lastTs < cooldownMs) {
      var secs = Math.max(1, Math.ceil((cooldownMs - (now - lastTs)) / 1000));
      this.showPayoffBanner('The Mist needs ' + secs + 's before another Wisp Essence manifests.', 'warn');
      return;
    }
    ns.utils.storage.set(WISP_LOCAL_COOLDOWN_KEY, String(now));
    this.scheduleNext(cooldownMs + this.getNextDelayMs(), true);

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
      if (offlineDrop && typeof offlineDrop === 'object') {
        wispEssSuffix = this.formatAndTriggerEssence({
          base: offlineDrop.base,
          ardent: offlineDrop.ardentCenser,
          ludens: offlineDrop.ludens,
          frozenHeart: offlineDrop.frozenHeart,
        });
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

  WispController.prototype.triggerPayoff = function (opSeq) {
    var self = this;
    var seq = typeof opSeq === 'number' ? opSeq : this._wispOpSeq;
    if (ns.audio && typeof ns.audio.playWispComplete === 'function') {
      ns.audio.playWispComplete();
    }

    if (!this.isRemoteMode() || !this.store || typeof this.store.claimWisp !== 'function') {
      this.applyOfflinePayoff();
      return;
    }

    if (this.claiming) return;
    this.claiming = true;
    var activeProf = this.profile && this.profile.getProfile ? this.profile.getProfile() : null;

    this._wispQueue = this._wispQueue
      .catch(function () {})
      .then(function () {
        return self.store.claimWisp(activeProf ? activeProf.key : null);
      })
      .then(function (res) {
        self.claiming = false;
        if (!res || !res.ok) return;

        if (self.shield && typeof self.shield.setWispEmpowered === 'function') {
          self.shield.setWispEmpowered(Boolean(res.wispEmpowered));
        }
        if (res.shop && self.shop && typeof self.shop.syncFromServer === 'function') {
          self.shop.syncFromServer(res.shop);
        }
        if (res.dailyContract && self.shop && typeof self.shop.syncDailyContract === 'function') {
          self.shop.syncDailyContract(res.dailyContract);
        }
        ns.utils.storage.set(WISP_LOCAL_COOLDOWN_KEY, String(Date.now()));
        self.scheduleNext(self.getWispCooldownMs() + self.getNextDelayMs(), true);
        if (self.shield && res.bonuses && typeof self.shield.setAccountBonuses === 'function') {
          self.shield.setAccountBonuses(res.bonuses);
        }
        if (self.profile && typeof self.profile.handleUnlockedAchievements === 'function') {
          var nextStats = res.stats;
          if (seq !== self._wispOpSeq && nextStats && typeof nextStats === 'object') {
            nextStats = Object.assign({}, nextStats, { wispCount: self.caughtCount });
          }
          if ((Array.isArray(res.newlyUnlocked) && res.newlyUnlocked.length) || nextStats || res.bonuses) {
            self.profile.handleUnlockedAchievements(res.newlyUnlocked, res.bonuses, nextStats);
          }
        }

        var essSuffix = self.formatAndTriggerEssence({
          base: res.wispBaseEssence,
          ardent: res.ardentCenserEssenceGained,
          ludens: typeof res.ludensEssenceGained === 'number'
            ? res.ludensEssenceGained
            : (res.ludensEchoProc ? 2 : 0),
          frozenHeart: res.frozenHeartEssenceGained,
          zhonyaProtected: res.zhonyaProtected,
          zhonyaRecharged: res.zhonyaRecharged,
          fallbackTotal: res.essenceGained,
        });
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
          var cdMs = self.getWispCooldownMs();
          var retryMs = Math.max(1000, Number(err.retryAfterMs) || cdMs);
          ns.utils.storage.set(WISP_LOCAL_COOLDOWN_KEY, String(Date.now() - (cdMs - retryMs)));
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
