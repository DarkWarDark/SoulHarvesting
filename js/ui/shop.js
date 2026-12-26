(function (ns) {
  'use strict';

  var GUEST_STORAGE_KEY = 'soul_harvester_shop_v1';
  var DAILY_CONTRACT_KEY = 'soul_harvester_daily_contract_v2';
  var SHOP_SEEN_KEY = 'sh_shop_seen_v1';
  var SUNFIRE_ELAPSED_KEY = 'sh_sunfire_elapsed_sec_v1';
  var HOUR_MS = 60 * 60 * 1000;
  var SUNFIRE_INTERVAL_SEC = 300;
  var SUNFIRE_MAX_PER_HOUR = 10;

  function formatMmSs(totalSec) {
    var s = Math.max(0, Math.floor(Number(totalSec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function formatDaysShort(ms) {
    var rem = Math.max(0, Number(ms) || 0);
    var d = Math.floor(rem / (24 * HOUR_MS));
    var h = Math.floor((rem % (24 * HOUR_MS)) / HOUR_MS);
    if (d > 0) return d + 'd ' + h + 'h';
    var m = Math.floor((rem % HOUR_MS) / 60000);
    return h + 'h ' + m + 'm';
  }

  function ShopController(opts) {
    this.opts = opts || {};
    this.profile = this.opts.profile || null;
    this.getAccountSoulsFn = typeof this.opts.getAccountSouls === 'function'
      ? this.opts.getAccountSouls
      : null;
    this.onChange = typeof this.opts.onChange === 'function' ? this.opts.onChange : null;

    this.navBtn = document.getElementById('open-shop-btn');
    this.navNewBadgeEl = document.getElementById('shop-nav-new');
    this.navCullBadgeEl = document.getElementById('shop-nav-cull');
    this.navEssenceEl = document.getElementById('shop-nav-essence');
    this.modal = document.getElementById('shop-modal');
    this.backdrop = document.getElementById('shop-backdrop');
    this.closeBtn = document.getElementById('shop-close');
    this.essenceValueEl = document.getElementById('shop-essence-value');
    this.statusEl = document.getElementById('shop-status-msg');
    this.guestBannerEl = document.getElementById('shop-guest-banner');
    this.signInBonusHintEl = document.getElementById('profile-signin-bonus');
    this.dailyContractEl = document.getElementById('shop-daily-contract');
    this.contractHudEl = document.getElementById('daily-contract-hud');
    this.tabItemsBtn = document.getElementById('shop-tab-items');
    this.tabUpgradesBtn = document.getElementById('shop-tab-upgrades');
    this.tabForgeBtn = document.getElementById('shop-tab-forge');
    this.panelItemsEl = document.getElementById('shop-panel-items');
    this.panelUpgradesEl = document.getElementById('shop-panel-upgrades');
    this.panelForgeEl = document.getElementById('shop-panel-forge');
    this.loadoutLabelEl = document.getElementById('shop-loadout-label');
    this.copyBuildBtn = document.getElementById('shop-copy-build-btn');
    this.loadoutBarEl = document.getElementById('shop-loadout-bar');
    this.buildSummaryEl = document.getElementById('shop-build-summary');
    this.buildPreviewEl = document.getElementById('shop-build-preview');
    this.previewBuildIds = [];
    this._copyBuildTimerId = null;
    this.filterBarEl = document.getElementById('shop-filter-bar');
    this.itemGridEl = document.getElementById('shop-item-grid');
    this.upgradesGridEl = document.getElementById('shop-upgrades-grid');
    this.secretSlotEl = document.getElementById('shop-secret-slot');
    this.altarStripEl = document.getElementById('altar-loadout-strip');

    this.state = this.loadGuestState();
    this.dailyContract = this.loadGuestContract();
    this._lastEssence = this.state.essence;
    this.activeTab = 'items';
    this.activeCategory = 'all';
    this.openState = false;
    this.busy = false;
    this.pendingSellId = null;
    this.pendingSellTimerId = null;
    this.statusTimerId = null;
    this.sunfireElapsedSec = this.loadSunfireElapsed();
    this.sunfireClaiming = false;
    this.sunfireTimerId = null;
    this.pendingAltarProcs = [];
    this.pendingProcTimerId = null;
    this._contractAnimState = null;
    this._contractAnimTimers = [];
    this._pendingContractProgress = 0;
    this._pendingContractCompletedSound = false;
    this._lastTickHourBucket = Math.floor(Date.now() / HOUR_MS);

    this.syncNewBadge();
    if (this.buildSummaryEl) this.buildSummaryEl.hidden = true;
    this.bindEvents();
    this.renderAll({ suppressOrbs: true });
    this.startSunfireTimer();
  }

  ShopController.prototype.loadSunfireElapsed = function loadSunfireElapsed() {
    try {
      var raw = localStorage.getItem(SUNFIRE_ELAPSED_KEY);
      if (!raw) return 0;
      var curBucket = Math.floor(Date.now() / HOUR_MS);
      if (raw.charAt(0) === '{') {
        var parsed = JSON.parse(raw);
        if (!parsed || parsed.hourBucket !== curBucket) return 0;
        var s = parseInt(parsed.sec, 10);
        return Number.isFinite(s) && s >= 0 ? Math.min(SUNFIRE_INTERVAL_SEC, s) : 0;
      }
      var val = parseInt(raw, 10);
      return Number.isFinite(val) && val >= 0 ? Math.min(SUNFIRE_INTERVAL_SEC, val) : 0;
    } catch (_err) {
      return 0;
    }
  };

  ShopController.prototype.saveSunfireElapsed = function saveSunfireElapsed() {
    try {
      var payload = {
        sec: Math.max(0, Math.min(SUNFIRE_INTERVAL_SEC, Math.floor(this.sunfireElapsedSec))),
        hourBucket: Math.floor(Date.now() / HOUR_MS),
      };
      localStorage.setItem(SUNFIRE_ELAPSED_KEY, JSON.stringify(payload));
    } catch (_err) {
      // ignore storage errors
    }
  };

  ShopController.prototype.getSunfireClaimsThisHour = function getSunfireClaimsThisHour(nowMs) {
    var curBucket = Math.floor((typeof nowMs === 'number' ? nowMs : Date.now()) / HOUR_MS);
    var st = (this.state && this.state.itemState) || {};
    return st.sunfireHourBucket === curBucket ? Math.max(0, Math.floor(Number(st.sunfireClaimsThisHour) || 0)) : 0;
  };

  ShopController.prototype.startSunfireTimer = function startSunfireTimer() {
    if (this.sunfireTimerId || typeof setInterval !== 'function') return;
    var self = this;
    this.sunfireTimerId = setInterval(function () {
      self.tickSunfire();
    }, 1000);
  };

  ShopController.prototype.tickSunfire = function tickSunfire() {
    var curBucket = Math.floor(Date.now() / HOUR_MS);
    if (curBucket !== this._lastTickHourBucket) {
      this._lastTickHourBucket = curBucket;
      this.sunfireElapsedSec = 0;
      this.saveSunfireElapsed();
      if (
        this.hasEquipped('sunfire_cape') ||
        this.hasEquipped('experimental_hexplate') ||
        this.hasEquipped('deaths_dance') ||
        this.hasEquipped('sundered_sky')
      ) {
        this.renderAltarStrip();
        if (this.openState) this.renderLoadoutBar();
      }
    }
    if (!this.hasEquipped('sunfire_cape')) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    var claims = this.getSunfireClaimsThisHour();
    if (claims >= SUNFIRE_MAX_PER_HOUR) {
      this.updateSunfireTimerEl();
      return;
    }
    if (this.sunfireClaiming) return;
    this.sunfireElapsedSec = Math.min(SUNFIRE_INTERVAL_SEC, this.sunfireElapsedSec + 1);
    this.saveSunfireElapsed();
    this.updateSunfireTimerEl();
    if (this.sunfireElapsedSec >= SUNFIRE_INTERVAL_SEC) {
      this.claimSunfireEssence();
    }
  };

  ShopController.prototype.updateSunfireTimerEl = function updateSunfireTimerEl() {
    if (typeof document === 'undefined') return;
    var claims = this.getSunfireClaimsThisHour();
    var el = document.getElementById('altar-sunfire-timer');
    if (el) {
      el.textContent = claims >= SUNFIRE_MAX_PER_HOUR ? '10/10' : formatMmSs(this.sunfireElapsedSec);
    }
    var tipEl = document.getElementById('altar-sunfire-tooltip');
    if (tipEl) {
      tipEl.textContent = claims >= SUNFIRE_MAX_PER_HOUR
        ? '10/10 (MAX)'
        : formatMmSs(this.sunfireElapsedSec) + '/05:00 \u00B7 ' + claims + '/' + SUNFIRE_MAX_PER_HOUR;
    }
    var chipEl = document.getElementById('shop-sunfire-build-chip');
    if (chipEl) {
      chipEl.textContent = this.getLiveItemProgressLabel('sunfire_cape');
    }
  };

  ShopController.prototype.claimSunfireEssence = async function claimSunfireEssence() {
    if (this.sunfireClaiming) return;
    var now = Date.now();
    var curBucket = Math.floor(now / HOUR_MS);
    if (this.isAuthenticated()) {
      this.sunfireClaiming = true;
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'sunfire_claim' }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && data.shop) {
          this.sunfireElapsedSec = 0;
          this.saveSunfireElapsed();
          this.syncFromServer(data.shop);
          this.triggerItemProcEffects(['sunfire_cape']);
        } else if (res.status === 429 && data.error === 'sunfire_too_early') {
          var waitSec = Math.ceil((Number(data.retryAfterMs) || 5000) / 1000);
          this.sunfireElapsedSec = Math.max(0, SUNFIRE_INTERVAL_SEC - waitSec);
          this.saveSunfireElapsed();
        } else if (res.status === 429 && data.error === 'sunfire_hourly_cap') {
          this.sunfireElapsedSec = 0;
          this.saveSunfireElapsed();
        }
      } catch (_err) {
        // leave elapsed ready to retry on next tick
      } finally {
        this.sunfireClaiming = false;
        this.updateSunfireTimerEl();
      }
      return;
    }

    var claims = this.getSunfireClaimsThisHour(now);
    if (claims >= SUNFIRE_MAX_PER_HOUR) {
      this.sunfireElapsedSec = 0;
      this.saveSunfireElapsed();
      this.updateSunfireTimerEl();
      return;
    }
    var next = ns.normalizeShopState(this.state);
    next.essence += 1;
    next.itemState.sunfireHourBucket = curBucket;
    next.itemState.sunfireClaimsThisHour = claims + 1;
    next.itemState.sunfireLastClaimAt = now;
    next.itemState.sunfireAccumMs = 0;
    this.sunfireElapsedSec = 0;
    this.saveSunfireElapsed();
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    this.triggerItemProcEffects(['sunfire_cape']);
    if (this.onChange) this.onChange(this.state);
  };

  ShopController.prototype.getAccountSouls = function getAccountSouls() {
    if (this.getAccountSoulsFn) {
      return Math.max(0, Math.floor(Number(this.getAccountSoulsFn()) || 0));
    }
    if (this.profile && typeof this.profile.getTotalHarvestedSouls === 'function') {
      return Math.max(0, Math.floor(Number(this.profile.getTotalHarvestedSouls()) || 0));
    }
    return 0;
  };

  ShopController.prototype.getMaxEquipped = function getMaxEquipped() {
    if (typeof ns.getShopMaxEquipped === 'function') {
      return ns.getShopMaxEquipped(this.getAccountSouls());
    }
    return this.getAccountSouls() >= 50 ? 4 : 3;
  };

  ShopController.prototype.getUpgradeTier = function getUpgradeTier(upgradeId) {
    if (typeof ns.getUpgradeTier === 'function') return ns.getUpgradeTier(this.state, upgradeId);
    return (this.state && this.state.upgrades && this.state.upgrades[upgradeId]) || 0;
  };

  ShopController.prototype.getActiveCosmeticBorder = function getActiveCosmeticBorder() {
    if (typeof ns.getActiveCosmeticBorder === 'function') return ns.getActiveCosmeticBorder(this.state);
    return (this.state && this.state.upgrades && this.state.upgrades.activeCosmeticBorder) || 'none';
  };

  ShopController.prototype.getUpgradeRareBonus = function getUpgradeRareBonus() {
    return typeof ns.getUpgradeRareBonus === 'function' ? ns.getUpgradeRareBonus(this.state) : 0;
  };

  ShopController.prototype.getUpgradeTwinChance = function getUpgradeTwinChance() {
    return typeof ns.getUpgradeTwinChance === 'function' ? ns.getUpgradeTwinChance(this.state) : 0;
  };

  ShopController.prototype.ensureHexplateResolved = function ensureHexplateResolved(nowMs) {
    if (!this.hasEquipped('experimental_hexplate')) return '';
    var bucket = Math.floor((typeof nowMs === 'number' ? nowMs : Date.now()) / HOUR_MS);
    var st = (this.state && this.state.itemState) || {};
    if (st.hexplateHour === bucket && st.hexplateMode) return st.hexplateMode;
    if (!this.isAuthenticated() && typeof ns.resolveHexplateState === 'function') {
      var res = ns.resolveHexplateState(st, nowMs);
      if (res && res.changed) {
        var next = ns.normalizeShopState(Object.assign({}, this.state, { itemState: res.itemState }));
        this.state = next;
        this.saveGuestState();
      }
      return (res && res.mode) || '';
    }
    return '';
  };

  ShopController.prototype.getHexplateMode = function getHexplateMode(nowMs) {
    return this.ensureHexplateResolved(nowMs);
  };

  ShopController.prototype.hasFrozenHeartBuff = function hasFrozenHeartBuff() {
    return Boolean(this.state && this.state.itemState && this.state.itemState.frozenHeartRareBuff);
  };

  ShopController.prototype.isSunderedSkyOpener = function isSunderedSkyOpener(_usedThisHour, nowMs) {
    if (!this.hasEquipped('sundered_sky')) return false;
    var bucket = Math.floor((typeof nowMs === 'number' ? nowMs : Date.now()) / HOUR_MS);
    var st = (this.state && this.state.itemState) || {};
    return st.sunderedSkyLastHour !== bucket;
  };

  ShopController.prototype.isMuramanaTransformed = function isMuramanaTransformed() {
    return Boolean(
      this.hasEquipped('muramana') &&
      ns.isMuramanaTransformed &&
      ns.isMuramanaTransformed(this.state)
    );
  };

  ShopController.prototype.getHubrisStacks = function getHubrisStacks() {
    if (!this.hasEquipped('hubris')) return 0;
    var st = (this.state && this.state.itemState) || {};
    var max = (ns.HUBRIS_MAX_STACKS || 10);
    return Math.max(0, Math.min(max, Math.floor(Number(st.hubrisStacks) || 0)));
  };

  ShopController.prototype.getHubrisCritChance = function getHubrisCritChance() {
    var stacks = this.getHubrisStacks();
    return stacks > 0 ? Number((stacks * (ns.HUBRIS_CRIT_PER_STACK || 0.005)).toFixed(6)) : 0;
  };

  ShopController.prototype.getHubrisKindredBonus = function getHubrisKindredBonus() {
    var stacks = this.getHubrisStacks();
    return stacks > 0 ? Number((stacks * (ns.HUBRIS_KINDRED_PER_STACK || 0.01)).toFixed(6)) : 0;
  };

  ShopController.prototype.resolveItemVisual = function resolveItemVisual(item) {
    if (!item || item.id !== 'muramana') return item;
    if (ns.isMuramanaTransformed && ns.isMuramanaTransformed(this.state)) {
      return Object.assign({}, item, {
        name: item.transformedName || 'Muramana',
        icon: item.transformedIcon || item.icon,
        accent: item.transformedAccent || item.accent,
      });
    }
    return item;
  };

  ShopController.prototype.getSortedItems = function getSortedItems() {
    var list = Array.isArray(ns.SHOP_ITEMS) ? ns.SHOP_ITEMS.slice() : [];
    list.sort(function (a, b) {
      if (a.cost !== b.cost) return a.cost - b.cost;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return list;
  };

  ShopController.prototype.getShopCatalogVersion = function getShopCatalogVersion() {
    var items = Array.isArray(ns.SHOP_ITEMS) ? ns.SHOP_ITEMS : [];
    var upgs = Array.isArray(ns.SHOP_UPGRADES) ? ns.SHOP_UPGRADES : [];
    var itemIds = items.map(function (it) { return it && it.id ? String(it.id) : ''; }).filter(Boolean).sort();
    var upgIds = upgs.map(function (u) { return u && u.id ? String(u.id) : ''; }).filter(Boolean).sort();
    return itemIds.join(',') + '|' + upgIds.join(',');
  };

  ShopController.prototype.hasUnusedCullPassive = function hasUnusedCullPassive() {
    var st = (this.state && this.state.itemState) || {};
    return !st.cullClaimed && !this.hasEquipped('cull');
  };

  ShopController.prototype.syncCullBadge = function syncCullBadge(newVisible) {
    if (!this.navCullBadgeEl || !this.navCullBadgeEl.classList) return;
    var isNewShowing = typeof newVisible === 'boolean'
      ? newVisible
      : Boolean(
          this.navNewBadgeEl &&
          this.navNewBadgeEl.classList &&
          typeof this.navNewBadgeEl.classList.contains === 'function' &&
          !this.navNewBadgeEl.classList.contains('hidden')
        );
    var showCull = !isNewShowing && this.hasUnusedCullPassive();
    this.navCullBadgeEl.classList.toggle('hidden', !showCull);
  };

  ShopController.prototype.syncNewBadge = function syncNewBadge() {
    var seen = false;
    var curVer = this.getShopCatalogVersion();
    try {
      seen = localStorage.getItem(SHOP_SEEN_KEY) === curVer;
    } catch (_err) {
      seen = false;
    }
    if (this.navNewBadgeEl && this.navNewBadgeEl.classList) {
      this.navNewBadgeEl.classList.toggle('hidden', seen);
    }
    if (this.navBtn && this.navBtn.classList) {
      this.navBtn.classList.toggle('has-new', !seen);
    }
    this.syncCullBadge(!seen);
  };

  ShopController.prototype.clearPendingSell = function clearPendingSell(shouldRender) {
    if (this.pendingSellTimerId) {
      clearTimeout(this.pendingSellTimerId);
      this.pendingSellTimerId = null;
    }
    var hadPending = Boolean(this.pendingSellId);
    this.pendingSellId = null;
    if (shouldRender && hadPending) {
      this.renderLoadoutBar();
    }
  };

  ShopController.prototype.handleSellTrigger = function handleSellTrigger(itemId) {
    if (!itemId) return;
    var self = this;
    if (this.pendingSellId !== itemId) {
      this.clearPendingSell(false);
      this.pendingSellId = itemId;
      var meta = ns.getShopItemMeta(itemId);
      if (meta) {
        this.setStatus('Click "Confirm?" again within 3s to sell ' + meta.name + ' for +' + Math.floor(meta.cost * 0.5) + ' Mist Essence.', false);
      }
      this.renderLoadoutBar();
      this.pendingSellTimerId = setTimeout(function () {
        self.pendingSellTimerId = null;
        self.pendingSellId = null;
        self.renderLoadoutBar();
      }, 3000);
      return;
    }
    this.clearPendingSell(false);
    this.performAction('sell', itemId);
  };

  function clampInt(val, min, max) {
    var n = Math.floor(Number(val) || 0);
    if (n < min) return min;
    return max !== undefined && n > max ? max : n;
  }

  function getItemLabelContext(shop) {
    var now = Date.now();
    return {
      shop: shop,
      st: (shop.state && shop.state.itemState) || {},
      now: now,
      curBucket: Math.floor(now / HOUR_MS),
    };
  }

  function getHexplateState(ctx) {
    var mode = ctx.st.hexplateHour === ctx.curBucket ? ctx.st.hexplateMode : '';
    var meta = mode && ns.HEXPLATE_MODE_META ? ns.HEXPLATE_MODE_META[mode] : null;
    var left = meta && meta.charges > 0 ? Math.max(0, meta.charges - clampInt(ctx.st.hexplateChargesUsed, 0)) : 0;
    return { mode: mode, meta: meta, left: left };
  }

  var ITEM_LABEL_BUILDERS = {
    cull: function (ctx) {
      if (ctx.st.cullClaimed) return (clampInt(ctx.st.cullCount, 0) % 5) + '/5';
      return clampInt(ctx.st.cullCount, 0, 15) + '/15';
    },
    essence_reaver: function (ctx) { return clampInt(ctx.st.essenceReaverCount, 0) + '/3'; },
    phantom_dancer: function (_ctx, live) { return live ? '-25% Wisp' : '-25%'; },
    ludens_echo: function (_ctx, live) { return live ? '50% +2 Ess' : '+2 Ess'; },
    the_collector: function (_ctx, live) { return live ? 'Last 2 +3 \u00B7 1% Crit' : '+3 \u00B7 1% Crit'; },
    thornmail: function () { return '+8 Ess'; },
    ardent_censer: function (_ctx, live) { return live ? '2 Wisps \u00B7 +1 Ess' : '2 Wisps'; },
    deaths_dance: function (ctx, live) {
      var stacks = ctx.st.deathsDanceHourBucket === ctx.curBucket ? clampInt(ctx.st.deathsDanceStacks, 0) : 0;
      return '+' + (stacks * 0.15).toFixed(2) + (live ? '% Rare' : '%');
    },
    frozen_heart: function (ctx, live) {
      return ctx.st.frozenHeartRareBuff ? (live ? '+1.5% Rare' : '+1.5%') : (live ? '4 Wisps +3' : '+3 Ess');
    },
    shadowflame: function (_ctx, live) { return live ? '+3% Crit \u00B7 +2 Surge' : '+3% Crit'; },
    seraphs_embrace: function (ctx) { return clampInt(ctx.st.seraphsCount, 0) + '/6'; },
    sunfire_cape: function (ctx, live) {
      var claims = ctx.shop.getSunfireClaimsThisHour(ctx.now);
      if (claims >= SUNFIRE_MAX_PER_HOUR) return '10/10';
      var t = formatMmSs(ctx.shop.sunfireElapsedSec);
      return live ? t + ' \u00B7 ' + claims + '/10' : t;
    },
    trinity_force: function (ctx) {
      return (Array.isArray(ctx.st.trinityHistory) ? ctx.st.trinityHistory.length : 0) + '/3';
    },
    experimental_hexplate: function (ctx, live) {
      var alt = getHexplateState(ctx);
      if (!alt.meta) return live ? '4 Modes' : 'Modes';
      if (alt.meta.charges > 0) {
        return live
          ? (alt.mode === 'essence_surge' ? '+3 Ess' : '+1 Soul') + ' \u00B7 ' + alt.left + '/' + alt.meta.charges
          : alt.left + '/' + alt.meta.charges;
      }
      if (live) return alt.meta.shortLabel;
      if (alt.mode === 'twin_flux') return '+4% Crit';
      if (alt.mode === 'omen_pulse') return '+3%';
      return 'Modes';
    },
    muramana: function (ctx, live) {
      var mStacks = clampInt(ctx.st.muramanaStacks, 0, 25);
      if (mStacks >= 25) {
        var parity = ctx.st.muramanaParity ? '1/2' : '0/2';
        return live ? parity + ' \u00B7 1% Rare \u00B7 1% Crit' : parity;
      }
      return mStacks + '/25';
    },
    sundered_sky: function (ctx, live) {
      var used = ctx.st.sunderedSkyLastHour === ctx.curBucket;
      return used ? (live ? '+1% Rare' : '+1%') : (live ? 'Crit Ready' : 'Crit');
    },
    infinity_edge: function () { return '+7% Crit'; },
    hubris: function (ctx, live) {
      var h = clampInt(ctx.st.hubrisStacks, 0, 10);
      if (!live) return h + '/10';
      return h + '/10 (+' + (h * 0.5).toFixed(1) + '% Crit \u00B7 +' + h + '% Kindred' + (h >= 6 ? ' \u00B7 +1 Ess' : '') + ')';
    },
    rabadons_deathcap: function (_ctx, live) { return live ? '+2 Cap \u00B7 Last +1' : '+2 Cap'; },
    zhonyas_hourglass: function (ctx, live) {
      if (ctx.st.zhonyaRechargeAt > 0 && ctx.now < ctx.st.zhonyaRechargeAt) {
        var d = formatDaysShort(ctx.st.zhonyaRechargeAt - ctx.now);
        return live ? d + ' (' + (ctx.st.zhonyaConsecutiveDays || 0) + '/3d)' : d;
      }
      return (ctx.st.zhonyaCharges || 0) + '/3d';
    },
  };

  ShopController.prototype.getAltarMiniLabel = function getAltarMiniLabel(itemId) {
    var fn = itemId && ITEM_LABEL_BUILDERS[itemId];
    return fn ? fn(getItemLabelContext(this), false) : '';
  };

  ShopController.prototype.getLiveItemProgressLabel = function getLiveItemProgressLabel(itemId) {
    var fn = itemId && ITEM_LABEL_BUILDERS[itemId];
    return fn ? fn(getItemLabelContext(this), true) : '';
  };

  ShopController.prototype.isAuthenticated = function isAuthenticated() {
    return Boolean(
      this.profile &&
      typeof this.profile.isRemoteSession === 'function' &&
      this.profile.isRemoteSession()
    );
  };

  ShopController.prototype.loadGuestState = function loadGuestState() {
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.getJson === 'function') {
      return ns.normalizeShopState(ns.utils.storage.getJson(GUEST_STORAGE_KEY, null));
    }
    try {
      var raw = localStorage.getItem(GUEST_STORAGE_KEY);
      return ns.normalizeShopState(raw ? JSON.parse(raw) : null);
    } catch (_err) {
      return ns.normalizeShopState(null);
    }
  };

  ShopController.prototype.persistGuestState = function persistGuestState() {
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.setJson === 'function') {
      ns.utils.storage.setJson(GUEST_STORAGE_KEY, this.state);
    } else {
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(this.state));
      } catch (_err) {
        // ignore storage errors
      }
    }
  };

  ShopController.prototype.saveGuestState = function saveGuestState() {
    this.persistGuestState();
    if (!this.isAuthenticated() && this.profile && typeof this.profile.setShopState === 'function') {
      this.profile.setShopState(this.state);
    }
  };

  ShopController.prototype.syncFromServer = function syncFromServer(serverShop, opts) {
    if (!serverShop || typeof serverShop !== 'object') return;
    this.state = ns.normalizeShopState(serverShop);
    if (this.profile && typeof this.profile.setShopState === 'function') {
      this.profile.setShopState(this.state);
    }
    this.persistGuestState();
    this.renderAll(opts);
    if (this.onChange) this.onChange(this.state);
  };

  ShopController.prototype.notifyUnlockedAchievements = function notifyUnlockedAchievements(ids, requireProfileObj) {
    if (!Array.isArray(ids) || !ids.length || !this.profile) return;
    if ((!requireProfileObj || this.profile.profile) && typeof this.profile.handleUnlockedAchievements === 'function') {
      this.profile.handleUnlockedAchievements(ids);
    } else if (typeof this.profile.showAchievementToast === 'function') {
      for (var i = 0; i < ids.length; i++) {
        this.profile.showAchievementToast(ids[i]);
      }
    }
  };

  function clampSunfireSecFromMs(ms) {
    return Math.min(SUNFIRE_INTERVAL_SEC, Math.max(0, Math.floor((Number(ms) || 0) / 1000)));
  }

  ShopController.prototype.getState = function getState() {
    return this.state;
  };

  ShopController.prototype.hasEquipped = function hasEquipped(itemId) {
    return ns.hasEquippedItem(this.state, itemId);
  };

  ShopController.prototype.hasOwned = function hasOwned(itemId) {
    return Boolean(
      this.state &&
      Array.isArray(this.state.ownedItems) &&
      this.state.ownedItems.indexOf(itemId) >= 0
    );
  };

  ShopController.prototype.hasGoldenChampBuff = function hasGoldenChampBuff() {
    return Boolean(this.state && this.state.itemState && this.state.itemState.goldenGuaranteedChamp);
  };

  ShopController.prototype.getGoldenBuffState = function getGoldenBuffState() {
    var st = (this.state && this.state.itemState) || {};
    return {
      frenzyCharges: Math.max(0, Math.min(3, Math.floor(Number(st.goldenFrenzyCharges) || 0))),
      essenceX3: Boolean(st.goldenEssenceX3),
      guaranteedChamp: Boolean(st.goldenGuaranteedChamp),
    };
  };

  ShopController.prototype.applyOfflineGoldenSoul = function applyOfflineGoldenSoul(buffId) {
    var next = ns.normalizeShopState(this.state);
    var bonusSouls = 0;
    next.itemState.lastGoldenSoulAt = Date.now();
    if (buffId === 'golden_frenzy' || buffId === 'golden_essence_x3' || buffId === 'golden_champ') {
      next.itemState.goldenFrenzyCharges = buffId === 'golden_frenzy' ? 3 : 0;
      next.itemState.goldenEssenceX3 = buffId === 'golden_essence_x3';
      next.itemState.goldenGuaranteedChamp = buffId === 'golden_champ';
    } else {
      bonusSouls = 3;
    }
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll({ suppressOrbs: true });
    if (this.onChange) this.onChange(this.state);
    return { buffId: buffId, bonusSouls: bonusSouls };
  };

  ShopController.prototype.isSennaUnlocked = function isSennaUnlocked() {
    return Boolean(this.state && this.state.unlockedSenna);
  };

  ShopController.prototype.getHourlyBonus = function getHourlyBonus() {
    return ns.getShopHourlyBonus(this.state);
  };

  ShopController.prototype.getDeathsDanceRareBonus = function getDeathsDanceRareBonus(nowMs) {
    return ns.getDeathsDanceRareBonus(this.state, nowMs);
  };

  ShopController.prototype.setStatus = function setStatus(msg, isError) {
    if (!this.statusEl) return;
    if (this.statusTimerId) {
      clearTimeout(this.statusTimerId);
      this.statusTimerId = null;
    }
    this.statusEl.textContent = msg || '';
    this.statusEl.classList.toggle('is-error', Boolean(isError));
    this.statusEl.hidden = !msg;
    if (msg) {
      var self = this;
      this.statusTimerId = setTimeout(function () {
        self.statusTimerId = null;
        if (!self.statusEl) return;
        self.statusEl.textContent = '';
        self.statusEl.classList.remove('is-error');
        self.statusEl.hidden = true;
      }, 3500);
    }
  };

  ShopController.prototype.setTab = function setTab(tab) {
    var next = tab === 'upgrades' ? 'upgrades' : tab === 'forge' ? 'forge' : 'items';
    this.activeTab = next;
    if (this.tabItemsBtn && this.tabItemsBtn.classList) {
      this.tabItemsBtn.classList.toggle('active', next === 'items');
      this.tabItemsBtn.setAttribute('aria-selected', String(next === 'items'));
    }
    if (this.tabUpgradesBtn && this.tabUpgradesBtn.classList) {
      this.tabUpgradesBtn.classList.toggle('active', next === 'upgrades');
      this.tabUpgradesBtn.setAttribute('aria-selected', String(next === 'upgrades'));
    }
    if (this.tabForgeBtn && this.tabForgeBtn.classList) {
      this.tabForgeBtn.classList.toggle('active', next === 'forge');
      this.tabForgeBtn.setAttribute('aria-selected', String(next === 'forge'));
    }
    if (this.panelItemsEl && this.panelItemsEl.classList) {
      this.panelItemsEl.classList.toggle('hidden', next !== 'items');
    }
    if (this.panelUpgradesEl && this.panelUpgradesEl.classList) {
      this.panelUpgradesEl.classList.toggle('hidden', next !== 'upgrades');
    }
    if (this.panelForgeEl && this.panelForgeEl.classList) {
      this.panelForgeEl.classList.toggle('hidden', next !== 'forge');
    }
    if (next === 'upgrades') this.renderUpgradesGrid();
    else if (next === 'items') this.renderItemGrid();
  };

  ShopController.prototype.bindEvents = function bindEvents() {
    var self = this;
    if (this.navBtn) {
      this.navBtn.addEventListener('click', function () {
        self.open();
      });
    }
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', function () {
        self.close();
      });
    }
    if (this.backdrop) {
      this.backdrop.addEventListener('click', function (e) {
        if (e.target === self.backdrop) self.close();
      });
    }
    if (this.tabItemsBtn) {
      this.tabItemsBtn.addEventListener('click', function () {
        self.setTab('items');
      });
    }
    if (this.tabUpgradesBtn) {
      this.tabUpgradesBtn.addEventListener('click', function () {
        self.setTab('upgrades');
      });
    }
    if (this.tabForgeBtn) {
      this.tabForgeBtn.addEventListener('click', function () {
        self.setTab('forge');
      });
    }
    if (this.filterBarEl) {
      this.filterBarEl.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-shop-filter]') : null;
        if (!btn) return;
        self.setCategoryFilter(btn.getAttribute('data-shop-filter') || 'all');
      });
    }
    if (this.loadoutBarEl) {
      var handleSlotJump = function (target) {
        var slot = target && target.closest ? target.closest('[data-equipped-id]') : null;
        if (!slot) return;
        var eqId = slot.getAttribute('data-equipped-id');
        if (eqId) self.jumpToItemCard(eqId);
      };
      this.loadoutBarEl.addEventListener('click', function (e) {
        var sellBtn = e.target && e.target.closest ? e.target.closest('[data-slot-sell]') : null;
        if (sellBtn) {
          e.stopPropagation();
          self.handleSellTrigger(sellBtn.getAttribute('data-slot-sell'));
          return;
        }
        handleSlotJump(e.target);
      });
      this.loadoutBarEl.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.target && e.target.closest && e.target.closest('[data-slot-sell]')) return;
        var slot = e.target && e.target.closest ? e.target.closest('[data-equipped-id]') : null;
        if (!slot) return;
        e.preventDefault();
        handleSlotJump(slot);
      });
    }
    if (this.itemGridEl) {
      this.itemGridEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-shop-action]') : null;
        if (!btn) return;
        var action = btn.getAttribute('data-shop-action');
        var itemId = btn.getAttribute('data-item-id');
        self.clearPendingSell(false);
        self.performAction(action, itemId);
      });
    }
    if (this.upgradesGridEl) {
      this.upgradesGridEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-shop-action]') : null;
        if (!btn) return;
        var action = btn.getAttribute('data-shop-action');
        if (action === 'upgrade') {
          self.performUpgrade(btn.getAttribute('data-upgrade-id'));
        } else if (action === 'select_cosmetic') {
          self.selectCosmeticBorder(btn.getAttribute('data-border-id'));
        }
      });
    }
    if (this.copyBuildBtn) {
      this.copyBuildBtn.addEventListener('click', function () {
        self.copyBuildLink();
      });
    }
    if (this.buildPreviewEl) {
      this.buildPreviewEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-shop-action="dismiss_build_preview"]') : null;
        if (!btn) return;
        self.clearBuildPreview();
      });
    }
    if (this.secretSlotEl) {
      this.secretSlotEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-shop-action="buy_secret"]') : null;
        if (!btn) return;
        self.clearPendingSell(false);
        self.performSecretUnlock(btn.getAttribute('data-secret-id') || 'senna_unlock');
      });
    }
    var onClaimContractClick = function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-shop-action="claim_contract"]') : null;
      if (!btn) return;
      self.claimDailyContract();
    };
    if (this.dailyContractEl) this.dailyContractEl.addEventListener('click', onClaimContractClick);
    if (this.contractHudEl) this.contractHudEl.addEventListener('click', onClaimContractClick);
    if (this.guestBannerEl) {
      this.guestBannerEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-shop-action="guest_signin"]') : null;
        if (!btn) return;
        self.close();
        if (self.profile && typeof self.profile.open === 'function') self.profile.open();
      });
    }
    if (this.altarStripEl) {
      this.altarStripEl.addEventListener('click', function () {
        self.open();
      });
      this.altarStripEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          self.open();
        }
      });
    }
    var saveSunfireOnLeave = function () {
      if (self.hasEquipped('sunfire_cape')) self.saveSunfireElapsed();
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', saveSunfireOnLeave);
      window.addEventListener('beforeunload', saveSunfireOnLeave);
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', saveSunfireOnLeave);
    }
  };

  ShopController.prototype.isOpen = function isOpen() {
    return this.openState;
  };

  ShopController.prototype.open = function open() {
    if (!this.backdrop && !this.modal) return;
    try {
      localStorage.setItem(SHOP_SEEN_KEY, this.getShopCatalogVersion());
    } catch (_err) {
      // ignore storage errors
    }
    this.syncNewBadge();
    this.clearPendingSell(false);
    this.setStatus('', false);
    this.openState = true;
    this.renderAll({ suppressOrbs: true });
    if (this.backdrop && this.backdrop.classList) this.backdrop.classList.remove('hidden');
    if (document && document.body && document.body.classList) document.body.classList.add('modal-open');
  };

  ShopController.prototype.close = function close() {
    this.clearPendingSell(false);
    this.setStatus('', false);
    this.openState = false;
    if (this.backdrop && this.backdrop.classList) this.backdrop.classList.add('hidden');
    if (document && document.body && document.body.classList) document.body.classList.remove('modal-open');
  };

  ShopController.prototype.performAction = async function performAction(action, itemId, slotIndex) {
    if (this.busy || !itemId) return;
    var item = ns.getShopItemMeta(itemId);
    if (!item) return;

    if (this.isAuthenticated()) {
      this.busy = true;
      this.setStatus('Consulting the Sanctum Armory...', false);
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: action,
            itemId: itemId,
            slotIndex: typeof slotIndex === 'number' ? slotIndex : undefined,
            sunfireElapsedSec: itemId === 'sunfire_cape' && action === 'sell' ? Math.floor(this.sunfireElapsedSec) : undefined,
          }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.setStatus(data.message || 'Shop action failed.', true);
          return;
        }
        if (data.shop) this.syncFromServer(data.shop);
        if (itemId === 'sunfire_cape' && (action === 'buy' || action === 'sell')) {
          var accumMs = (data.shop && data.shop.itemState && data.shop.itemState.sunfireAccumMs) || 0;
          this.sunfireElapsedSec = clampSunfireSecFromMs(accumMs);
          this.saveSunfireElapsed();
          this.updateSunfireTimerEl();
        }
        if (action === 'buy') {
          this.setStatus(
            data.isRelic
              ? 'Purchased ' + item.name + ' (Relic Slot active).'
              : data.autoEquipped
                ? 'Purchased & equipped ' + item.name + '.'
                : 'Purchased ' + item.name + '.',
            false
          );
          if (ns.audio && typeof ns.audio.playShopPurchase === 'function') ns.audio.playShopPurchase();
          this.triggerBuyAnimation(itemId);
          this.notifyUnlockedAchievements(data.unlockedAchievements);
        } else if (action === 'sell') {
          var srvRefund = typeof data.refund === 'number' ? data.refund : Math.floor(item.cost * 0.5);
          this.setStatus('Sold ' + item.name + ' for +' + srvRefund + ' Mist Essence.', false);
          if (ns.audio && typeof ns.audio.playShopSell === 'function') ns.audio.playShopSell();
          this.triggerEssencePulse();
        }
      } catch (_err) {
        this.setStatus('Could not reach the Sanctum Shop.', true);
      } finally {
        this.busy = false;
      }
      return;
    }

    // Guest localStorage fallback
    var next = ns.normalizeShopState(this.state);
    var maxEq = this.getMaxEquipped();
    var didBuy = false;
    var didSell = false;
    var guestUnlockedAchs = [];
    var now = Date.now();
    var curBucket = Math.floor(now / HOUR_MS);

    if (action === 'buy') {
      if (next.ownedItems.indexOf(itemId) >= 0) {
        this.setStatus('You already own ' + item.name + '.', true);
        return;
      }
      if (next.essence < item.cost) {
        this.setStatus('Need ' + item.cost + ' Mist Essence (you have ' + next.essence + ').', true);
        return;
      }
      if (item.isRelic) {
        if (itemId === 'zhonyas_hourglass') {
          if (next.itemState.zhonyaRechargeAt > 0 && now >= next.itemState.zhonyaRechargeAt) {
            next.itemState.zhonyaCharges = 3;
            next.itemState.zhonyaRechargeAt = 0;
            next.itemState.zhonyaConsecutiveDays = 0;
          } else if (next.itemState.zhonyaCharges === 0 && next.itemState.zhonyaRechargeAt === 0) {
            next.itemState.zhonyaCharges = 3;
          }
        }
        next.essence = Math.max(0, next.essence - item.cost);
        next.ownedItems.push(itemId);
        didBuy = true;
        this.setStatus('Purchased ' + item.name + ' (Relic Slot active).', false);
      } else {
        if (typeof slotIndex === 'number' && slotIndex >= maxEq) {
          this.setStatus(slotIndex === 3 ? 'Slot 4 unlocks after 50 account reaps.' : 'Slots 5\u20136 are locked \u2014 coming soon.', true);
          return;
        }
        if (next.equippedItems.length >= maxEq) {
          this.setStatus('All ' + maxEq + ' active slots are full. Sell an item first to make room.', true);
          return;
        }
        next.essence = Math.max(0, next.essence - item.cost);
        next.ownedItems.push(itemId);
        next.equippedItems.push(itemId);
        didBuy = true;
        if (next.equippedItems.length >= 3) {
          var taSeen = false;
          try {
            taSeen = localStorage.getItem('sh_ach_thrice_arsenal_v1') === '1';
          } catch (_err) { taSeen = false; }
          var hasProfileTa = Boolean(
            this.profile && this.profile.profile &&
            this.profile.profile.achievements &&
            this.profile.profile.achievements.thrice_arsenal
          );
          if (!taSeen && !hasProfileTa) {
            try { localStorage.setItem('sh_ach_thrice_arsenal_v1', '1'); } catch (_err) {}
            guestUnlockedAchs.push('thrice_arsenal');
            if (!(this.profile && this.profile.profile)) {
              next.essence += ns.getAchievementEssenceReward ? ns.getAchievementEssenceReward('thrice_arsenal') : 1;
            }
          }
        }
        if (itemId === 'deaths_dance' && next.itemState.deathsDanceHourBucket !== curBucket) {
          next.itemState.deathsDanceHourBucket = curBucket;
          next.itemState.deathsDanceStacks = 0;
        } else if (itemId === 'sunfire_cape') {
          if (next.itemState.sunfireHourBucket !== curBucket) {
            next.itemState.sunfireHourBucket = curBucket;
            next.itemState.sunfireClaimsThisHour = 0;
            next.itemState.sunfireAccumMs = 0;
            this.sunfireElapsedSec = 0;
          } else {
            this.sunfireElapsedSec = clampSunfireSecFromMs(next.itemState.sunfireAccumMs);
          }
          next.itemState.sunfireLastClaimAt = now;
          this.saveSunfireElapsed();
        } else if (itemId === 'experimental_hexplate' && ns.resolveHexplateState) {
          var alt = ns.resolveHexplateState(next.itemState, now);
          next.itemState = alt.itemState;
        }
        this.setStatus('Purchased & equipped ' + item.name + '.', false);
      }
    } else if (action === 'sell') {
      if (next.ownedItems.indexOf(itemId) < 0) {
        this.setStatus('You do not own ' + item.name + '.', true);
        return;
      }
      var refund = Math.floor(item.cost * 0.5);
      next.essence += refund;
      next.ownedItems = next.ownedItems.filter(function (id) { return id !== itemId; });
      next.equippedItems = next.equippedItems.filter(function (id) { return id !== itemId; });
      if (itemId === 'deaths_dance') {
        next.itemState.deathsDanceStacks = 0;
        next.itemState.deathsDanceHourBucket = 0;
      } else if (itemId === 'essence_reaver') {
        next.itemState.essenceReaverCount = 0;
      } else if (itemId === 'seraphs_embrace') {
        next.itemState.seraphsCount = 0;
      } else if (itemId === 'trinity_force') {
        next.itemState.trinityHistory = [];
      } else if (itemId === 'hubris') {
        next.itemState.hubrisStacks = 0;
      } else if (itemId === 'frozen_heart') {
        next.itemState.frozenHeartRareBuff = false;
      } else if (itemId === 'sunfire_cape') {
        if (next.itemState.sunfireHourBucket === curBucket) {
          next.itemState.sunfireAccumMs = Math.min(
            SUNFIRE_INTERVAL_SEC * 1000,
            Math.max(0, Math.floor(this.sunfireElapsedSec * 1000))
          );
        } else {
          next.itemState.sunfireAccumMs = 0;
          this.sunfireElapsedSec = 0;
        }
        next.itemState.sunfireLastClaimAt = 0;
        this.saveSunfireElapsed();
      }
      didSell = true;
      this.setStatus('Sold ' + item.name + ' for +' + refund + ' Mist Essence.', false);
    } else {
      return;
    }

    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    if (this.onChange) this.onChange(this.state);
    if (didBuy) {
      if (ns.audio && typeof ns.audio.playShopPurchase === 'function') ns.audio.playShopPurchase();
      this.triggerBuyAnimation(itemId);
      this.notifyUnlockedAchievements(guestUnlockedAchs, true);
    } else if (didSell) {
      if (ns.audio && typeof ns.audio.playShopSell === 'function') ns.audio.playShopSell();
      this.triggerEssencePulse();
    }
  };

  ShopController.prototype.performUpgrade = async function performUpgrade(upgradeId) {
    if (this.busy || !upgradeId) return;
    var meta = ns.getShopUpgradeMeta ? ns.getShopUpgradeMeta(upgradeId) : null;
    if (!meta) return;

    if (this.isAuthenticated()) {
      this.busy = true;
      this.setStatus('Channeling permanent Sanctum upgrade...', false);
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'upgrade', upgradeId: upgradeId }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.setStatus(data.message || 'Upgrade failed.', true);
          return;
        }
        if (data.shop) this.syncFromServer(data.shop);
        this.setStatus('Upgraded ' + meta.name + ' to Tier ' + (data.tier || this.getUpgradeTier(upgradeId)) + '!', false);
        if (ns.audio && typeof ns.audio.playShopPurchase === 'function') ns.audio.playShopPurchase();
        this.triggerEssencePulse();
      } catch (_err) {
        this.setStatus('Could not reach the Sanctum Shop.', true);
      } finally {
        this.busy = false;
      }
      return;
    }

    var next = ns.normalizeShopState(this.state);
    var curTier = Math.max(0, Math.floor(Number(next.upgrades[upgradeId]) || 0));
    if (curTier >= meta.tiers.length) {
      this.setStatus(meta.name + ' is already maxed out.', true);
      return;
    }
    var cost = meta.tiers[curTier];
    if (next.essence < cost) {
      this.setStatus('Need ' + cost + ' Mist Essence (you have ' + next.essence + ').', true);
      return;
    }
    next.essence -= cost;
    next.upgrades[upgradeId] = curTier + 1;
    if (upgradeId === 'sanctum_cosmetics' && Array.isArray(meta.borderIds)) {
      next.upgrades.activeCosmeticBorder = meta.borderIds[curTier] || 'none';
    }
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    if (this.onChange) this.onChange(this.state);
    this.setStatus('Upgraded ' + meta.name + ' to Tier ' + (curTier + 1) + '!', false);
    if (ns.audio && typeof ns.audio.playShopPurchase === 'function') ns.audio.playShopPurchase();
    this.triggerEssencePulse();
  };

  ShopController.prototype.selectCosmeticBorder = async function selectCosmeticBorder(borderId) {
    if (this.busy) return;
    var clean = String(borderId || 'none').trim();
    if (this.isAuthenticated()) {
      this.busy = true;
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'select_cosmetic', borderId: clean }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.setStatus(data.message || 'Could not select border.', true);
          return;
        }
        if (data.shop) this.syncFromServer(data.shop);
        this.setStatus('Active cosmetic border updated.', false);
      } catch (_err) {
        this.setStatus('Could not reach the Sanctum Shop.', true);
      } finally {
        this.busy = false;
      }
      return;
    }
    var next = ns.normalizeShopState(this.state);
    next.upgrades.activeCosmeticBorder = clean;
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll({ suppressOrbs: true });
    if (this.onChange) this.onChange(this.state);
    this.setStatus('Active cosmetic border updated.', false);
  };

  ShopController.prototype.finishSecretUnlockFeedback = function finishSecretUnlockFeedback(meta, unlockedAchievements) {
    this.setStatus('Unlocked ' + meta.name + ' \u2014 ' + meta.title + '! Permanent Sanctum passive & rare encounter active.', false);
    if (ns.audio && typeof ns.audio.playSennaUnlock === 'function') {
      ns.audio.playSennaUnlock();
    } else if (ns.audio && typeof ns.audio.playShopPurchase === 'function') {
      ns.audio.playShopPurchase();
    }
    this.triggerEssencePulse();
    if (this.secretSlotEl && ns.utils && ns.utils.restartCssAnimation) {
      var card = this.secretSlotEl.querySelector('.shop-secret-card');
      if (card) ns.utils.restartCssAnimation(card, 'shop-buy-pop', 460);
    }
    var achList = Array.isArray(unlockedAchievements) && unlockedAchievements.length
      ? unlockedAchievements
      : ['sentinel_redeemer'];
    this.notifyUnlockedAchievements(achList, true);
  };

  ShopController.prototype.performSecretUnlock = async function performSecretUnlock(secretId) {
    if (this.busy) return;
    var meta = ns.SENNA_SECRET_UNLOCK || {
      id: 'senna_unlock',
      name: 'Senna',
      title: 'The Redeemer',
      cost: 500,
    };
    if (secretId !== meta.id) return;

    if (this.isAuthenticated()) {
      this.busy = true;
      this.setStatus('Breaking the chains in the mist...', false);
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'buy_secret', id: secretId }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.setStatus(data.message || 'Could not unlock sentinel.', true);
          return;
        }
        if (data.shop) this.syncFromServer(data.shop);
        this.finishSecretUnlockFeedback(
          meta,
          Array.isArray(data.unlockedAchievements) ? data.unlockedAchievements : ['sentinel_redeemer']
        );
      } catch (_err) {
        this.setStatus('Could not reach the Sanctum Shop.', true);
      } finally {
        this.busy = false;
      }
      return;
    }

    var next = ns.normalizeShopState(this.state);
    if (next.unlockedSenna) {
      this.setStatus(meta.name + ' is already permanently unlocked.', true);
      return;
    }
    if (next.essence < meta.cost) {
      this.setStatus('Need ' + meta.cost + ' Mist Essence (you have ' + next.essence + ').', true);
      return;
    }
    next.essence = Math.max(0, next.essence - meta.cost);
    next.unlockedSenna = true;
    if (!(this.profile && this.profile.profile)) {
      var sennaAchEss = ns.getAchievementEssenceReward ? ns.getAchievementEssenceReward('sentinel_redeemer') : 2;
      next.essence += sennaAchEss;
    }
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    if (this.onChange) this.onChange(this.state);
    this.finishSecretUnlockFeedback(meta, ['sentinel_redeemer']);
  };

  ShopController.prototype.triggerEssencePulse = function triggerEssencePulse() {
    if (!ns.utils || !ns.utils.restartCssAnimation) return;
    if (this.essenceValueEl) ns.utils.restartCssAnimation(this.essenceValueEl, 'shop-essence-pulse', 460);
    if (this.navEssenceEl) ns.utils.restartCssAnimation(this.navEssenceEl, 'shop-essence-pulse', 460);
  };

  ShopController.prototype.triggerBuyAnimation = function triggerBuyAnimation(itemId) {
    this.triggerEssencePulse();
    if (!ns.utils || !ns.utils.restartCssAnimation) return;
    if (this.itemGridEl) {
      var card = this.itemGridEl.querySelector('[data-item-card-id="' + itemId + '"]');
      if (card) ns.utils.restartCssAnimation(card, 'shop-buy-pop', 460);
    }
    if (this.loadoutBarEl) {
      var slot = this.loadoutBarEl.querySelector('[data-equipped-id="' + itemId + '"]');
      if (slot) ns.utils.restartCssAnimation(slot, 'shop-buy-pop', 460);
    }
    if (this.altarStripEl) {
      var altarSlot = this.altarStripEl.querySelector('[data-altar-item-id="' + itemId + '"]');
      if (altarSlot) ns.utils.restartCssAnimation(altarSlot, 'shop-buy-pop', 460);
    }
  };

  ShopController.prototype.giveEssence = function giveEssence(amount) {
    var add = Math.floor(Number(amount) || 0);
    var next = ns.normalizeShopState(this.state);
    next.essence = Math.max(0, next.essence + add);
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    this.triggerEssencePulse();
    if (this.onChange) this.onChange(this.state);
    if (typeof console !== 'undefined' && console.log) {
      console.log('[Shop] Mist Essence updated:', this.state.essence, '(delta ' + (add >= 0 ? '+' : '') + add + ')');
      if (this.isAuthenticated()) {
        console.warn('[Shop] Note: You are signed into a remote session; server-side Essence is authoritative on production.');
      }
    }
    return this.state.essence;
  };

  /** Guest-mode offline reward calculator (called only when server doesn't return `shop`). */
  ShopController.prototype.applyOfflineHarvest = function applyOfflineHarvest(ctx) {
    if (this.isAuthenticated()) return { essenceGained: 0, bonusSouls: 0, itemProcs: [] };
    var info = ctx || {};
    var nowMs = typeof info.nowMs === 'number' ? info.nowMs : Date.now();
    var hourBucket = Math.floor(nowMs / HOUR_MS);
    var remainingBefore = typeof info.remainingBeforeReap === 'number' ? info.remainingBeforeReap : 99;
    var isChampion = Boolean(info.isChampion);
    var isKindred = Boolean(info.kindredDenied);
    var isKalista = Boolean(info.kalistaSaved);
    var ritualId = String(info.ritualId || 'lantern');
    var next = ns.normalizeShopState(this.state);
    var gained = 0;
    var bonusSouls = 0;
    var itemProcs = [];

    var renderOpts = { suppressOrbs: Boolean(info.suppressOrbs) };
    if (isKalista || isKindred) {
      if (ns.hasEquippedItem(next, 'thornmail')) {
        gained += 8;
        itemProcs.push('thornmail');
      }
      if (isKindred && ns.hasEquippedItem(next, 'deaths_dance')) {
        var prevK = next.itemState.deathsDanceHourBucket === hourBucket ? next.itemState.deathsDanceStacks : 0;
        next.itemState.deathsDanceHourBucket = hourBucket;
        next.itemState.deathsDanceStacks = prevK + 1;
        itemProcs.push('deaths_dance');
      }
      if (isKindred && ns.hasEquippedItem(next, 'hubris')) {
        var prevHS = clampInt(next.itemState.hubrisStacks, 0, 10);
        if (prevHS >= 10) {
          next.itemState.hubrisStacks = 5;
          itemProcs.push('hubris_drop_5');
        } else {
          next.itemState.hubrisStacks = 0;
          itemProcs.push('hubris_drop_0');
        }
      }
      if (!info.wasUnderViego) {
        if (next.itemState.frozenHeartRareBuff) {
          next.itemState.frozenHeartRareBuff = false;
          itemProcs.push('frozen_heart_rare');
        }
        if (ns.hasEquippedItem(next, 'experimental_hexplate') && ns.resolveHexplateState) {
          var intAlt = ns.resolveHexplateState(next.itemState, nowMs);
          next.itemState = intAlt.itemState;
          if (intAlt.mode === 'omen_pulse') itemProcs.push('hexplate_omen');
        }
        if (ns.hasEquippedItem(next, 'sundered_sky') && next.itemState.sunderedSkyLastHour === hourBucket) {
          itemProcs.push('sundered_sky_passive');
        }
        if (ns.hasEquippedItem(next, 'muramana') && ns.isMuramanaTransformed && ns.isMuramanaTransformed(next)) {
          itemProcs.push('muramana_encounter');
        }
      }
      next.essence += gained;
      this.state = ns.normalizeShopState(next);
      this.saveGuestState();
      this.renderAll(renderOpts);
      return { essenceGained: gained, bonusSouls: 0, itemProcs: itemProcs };
    }

    gained = 1;
    if (ns.hasEquippedItem(next, 'essence_reaver')) {
      var er = (next.itemState.essenceReaverCount || 0) + 1;
      if (er >= 3) {
        gained += 1;
        next.itemState.essenceReaverCount = 0;
        itemProcs.push('essence_reaver');
      } else {
        next.itemState.essenceReaverCount = er;
        itemProcs.push('essence_reaver_stack');
      }
    }
    if (ns.hasEquippedItem(next, 'the_collector') && remainingBefore <= 2) {
      gained += 3;
      itemProcs.push('the_collector');
    }
    if (ns.hasEquippedItem(next, 'rabadons_deathcap') && remainingBefore <= 2) {
      itemProcs.push('rabadons_deathcap');
      if (remainingBefore <= 1) {
        gained += 1;
        itemProcs.push('rabadons_deathcap_ess');
      }
    }
    var priorAttempts = typeof info.priorAttempts === 'number' ? info.priorAttempts : -1;
    var hourlyLimit = typeof info.hourlyLimit === 'number' && info.hourlyLimit > 0 ? info.hourlyLimit : 14;
    if (next.unlockedSenna && priorAttempts >= Math.floor(hourlyLimit / 2)) {
      gained += 1;
      itemProcs.push('senna_absolution');
    }
    if (ns.hasEquippedItem(next, 'thornmail') && isChampion) {
      gained += 8;
      itemProcs.push('thornmail');
    }
    if (ns.hasEquippedItem(next, 'seraphs_embrace')) {
      var se = (next.itemState.seraphsCount || 0) + 1;
      if (se >= 6) {
        bonusSouls += 1;
        next.itemState.seraphsCount = 0;
        itemProcs.push('seraphs_embrace');
      } else {
        next.itemState.seraphsCount = se;
        itemProcs.push('seraphs_stack');
      }
    }
    if (ns.hasEquippedItem(next, 'deaths_dance')) {
      var prevS = next.itemState.deathsDanceHourBucket === hourBucket ? next.itemState.deathsDanceStacks : 0;
      next.itemState.deathsDanceHourBucket = hourBucket;
      next.itemState.deathsDanceStacks = prevS + 1;
      itemProcs.push('deaths_dance');
    }
    if (ns.hasEquippedItem(next, 'muramana')) {
      var curM = clampInt(next.itemState.muramanaStacks, 0);
      if (curM < 25) {
        var nextM = curM + 1;
        next.itemState.muramanaStacks = nextM;
        if (nextM >= 25) {
          itemProcs.push('muramana_transform');
        } else {
          itemProcs.push('muramana_stack');
        }
      } else {
        if (isChampion && !info.wasUnderViego) itemProcs.push('muramana_encounter');
        if (next.itemState.muramanaParity) {
          next.itemState.muramanaParity = false;
          gained += 1;
          itemProcs.push('muramana_essence');
        } else {
          next.itemState.muramanaParity = true;
          itemProcs.push('muramana_charge');
        }
      }
    }
    if (ns.hasEquippedItem(next, 'cull')) {
      var nextCull = (next.itemState.cullCount || 0) + 1;
      next.itemState.cullCount = nextCull;
      if (!next.itemState.cullClaimed && nextCull >= 15) {
        gained += 10;
        next.itemState.cullClaimed = true;
        itemProcs.push('cull_cashout');
      } else if (nextCull % 5 === 0) {
        gained += 1;
        itemProcs.push('cull');
      } else {
        itemProcs.push('cull_stack');
      }
    }
    if (ns.hasEquippedItem(next, 'shadowflame') && ritualId === 'realm_of_death' && ns.isBlackMistSurgeActive && ns.isBlackMistSurgeActive(nowMs)) {
      gained += 2;
      itemProcs.push('shadowflame_surge');
    }
    var stdRituals = ['lantern', 'shatter', 'iron_curse', 'perma_mute'];
    if (ns.hasEquippedItem(next, 'trinity_force') && stdRituals.indexOf(ritualId) >= 0) {
      var hist = Array.isArray(next.itemState.trinityHistory) ? next.itemState.trinityHistory.slice() : [];
      if (hist.indexOf(ritualId) >= 0) {
        next.itemState.trinityHistory = [ritualId];
        itemProcs.push('trinity_stack');
      } else {
        hist.push(ritualId);
        if (hist.length >= 3) {
          gained += 4;
          next.itemState.trinityHistory = [];
          itemProcs.push('trinity_force');
        } else {
          next.itemState.trinityHistory = hist;
          itemProcs.push('trinity_stack');
        }
      }
    }
    if (ns.hasEquippedItem(next, 'experimental_hexplate') && ns.resolveHexplateState) {
      var alt = ns.resolveHexplateState(next.itemState, nowMs);
      next.itemState = alt.itemState;
      if (next.itemState.hexplateMode === 'omen_pulse') {
        if (!info.wasUnderViego && isChampion) itemProcs.push('hexplate_omen');
      } else if (next.itemState.hexplateChargesUsed < 5) {
        if (next.itemState.hexplateMode === 'essence_surge') {
          gained += 3;
          next.itemState.hexplateChargesUsed += 1;
          itemProcs.push('hexplate_essence');
        } else if (next.itemState.hexplateMode === 'soul_conduit') {
          bonusSouls += 1;
          next.itemState.hexplateChargesUsed += 1;
          itemProcs.push('hexplate_soul');
        }
      }
    }
    if (!info.wasUnderViego && next.itemState.goldenGuaranteedChamp && isChampion) {
      next.itemState.goldenGuaranteedChamp = false;
      itemProcs.push('golden_champ');
    }
    if (!info.wasUnderViego && next.itemState.frozenHeartRareBuff) {
      next.itemState.frozenHeartRareBuff = false;
      if (isChampion) itemProcs.push('frozen_heart_rare');
    }
    var hasHubrisOff = ns.hasEquippedItem(next, 'hubris');
    var hubrisStacksBeforeOff = hasHubrisOff ? clampInt(next.itemState.hubrisStacks, 0, 10) : 0;
    if (hasHubrisOff) {
      var hBonusOff = hubrisStacksBeforeOff >= 6 ? 1 : 0;
      if (isChampion) {
        hBonusOff += Math.floor(hubrisStacksBeforeOff / 2);
      }
      if (hBonusOff > 0) {
        gained += hBonusOff;
        itemProcs.push('hubris_payout');
      }
      next.itemState.hubrisStacks = Math.min(10, hubrisStacksBeforeOff + 1);
      itemProcs.push('hubris_stack');
    }
    if (next.itemState.goldenEssenceX3) {
      gained *= 3;
      next.itemState.goldenEssenceX3 = false;
      itemProcs.push('golden_essence_x3');
    }
    var doubled = false;
    if (info.sunderedSkyProc) {
      next.itemState.sunderedSkyLastHour = hourBucket;
      gained *= 2;
      doubled = true;
      itemProcs.push('sundered_sky');
    } else {
      if (!info.wasUnderViego && isChampion && ns.hasEquippedItem(next, 'sundered_sky')) {
        itemProcs.push('sundered_sky_passive');
      }
      var twinTriggered =
        info.doubleSource === 'shadowflame' ||
        info.doubleSource === 'the_collector_crit' ||
        info.doubleSource === 'hexplate_twin' ||
        info.doubleSource === 'muramana_twin' ||
        info.doubleSource === 'hubris_crit' ||
        info.doubleSource === 'twin_echo' ||
        info.doubleSource === 'twin_harvest' ||
        info.doubleSource === 'infinity_edge' ||
        info.twinHarvest ||
        info.infinityEdgeCrit;
      if (twinTriggered) {
        gained *= 2;
        doubled = true;
        if (ns.hasEquippedItem(next, 'sundered_sky')) {
          gained += 1;
          itemProcs.push('sundered_sky_crit');
        }
        itemProcs.push('twin_harvest');
        if (ns.hasEquippedItem(next, 'infinity_edge')) itemProcs.push('infinity_edge');
        if (ns.hasEquippedItem(next, 'the_collector')) itemProcs.push('the_collector_crit');
        if (ns.hasEquippedItem(next, 'shadowflame')) itemProcs.push('shadowflame');
        if (ns.hasEquippedItem(next, 'experimental_hexplate') && next.itemState.hexplateHour === hourBucket && next.itemState.hexplateMode === 'twin_flux') {
          itemProcs.push('hexplate_twin');
        }
        if (ns.hasEquippedItem(next, 'muramana') && ns.isMuramanaTransformed && ns.isMuramanaTransformed(next)) {
          itemProcs.push('muramana_twin');
        }
        if (hasHubrisOff && hubrisStacksBeforeOff > 0) {
          itemProcs.push('hubris_crit');
        }
      }
    }
    var goldenFrenzyApplied = false;
    if (next.itemState.goldenFrenzyCharges > 0) {
      gained *= 2;
      bonusSouls *= 2;
      next.itemState.goldenFrenzyCharges = Math.max(0, next.itemState.goldenFrenzyCharges - 1);
      goldenFrenzyApplied = true;
      itemProcs.push('golden_frenzy');
    }
    if (info.dailyStreakIncremented) {
      gained += 5;
      itemProcs.push('daily_streak');
    }

    this.advanceOfflineContract({
      type: 'harvest',
      ritualId: ritualId,
      crime: info.crime || '',
    });
    next.essence += gained;
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll(renderOpts);
    if (this.onChange) this.onChange(this.state);
    return { essenceGained: gained, bonusSouls: bonusSouls, doubled: doubled, goldenFrenzy: goldenFrenzyApplied, itemProcs: itemProcs };
  };

  ShopController.prototype.applyOfflineDailyStreak = function applyOfflineDailyStreak(streakRes) {
    var procs = [];
    if (this.isAuthenticated() || !streakRes || !streakRes.nextItemState) return procs;
    var next = ns.normalizeShopState(Object.assign({}, this.state, { itemState: streakRes.nextItemState }));
    this.state = next;
    this.saveGuestState();
    this.renderAll({ suppressOrbs: true });
    if (streakRes.zhonyaProtected) procs.push('zhonyas_hourglass');
    if (streakRes.zhonyaRecharged) procs.push('zhonyas_recharged');
    return procs;
  };

  ShopController.prototype.recordFiddleEncounter = async function recordFiddleEncounter() {
    if (!this.hasEquipped('thornmail')) return;
    if (this.isAuthenticated()) {
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'fiddle_encounter' }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && data.shop) {
          this.syncFromServer(data.shop);
          if ((Number(data.essenceGained) || 0) > 0) this.triggerItemProcEffects(['thornmail']);
        }
      } catch (_err) {
        // ignore network hiccups
      }
      return;
    }
    var todayKey = new Date().toISOString().slice(0, 10);
    if (this.state.itemState.lastFiddleThornmailDay === todayKey) return;
    var next = ns.normalizeShopState(this.state);
    next.essence += 8;
    next.itemState.lastFiddleThornmailDay = todayKey;
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    this.triggerItemProcEffects(['thornmail']);
  };

  ShopController.prototype.applyOfflineWispDrop = function applyOfflineWispDrop() {
    if (this.isAuthenticated()) return { total: 0, base: 0, ludens: 0, frozenHeart: 0, ardentCenser: 0 };
    var wispRollHit = Math.random() < 0.5;
    var base = wispRollHit ? 1 : 0;
    var ludens = wispRollHit && this.hasEquipped('ludens_echo') ? 2 : 0;
    var frozenHeart = this.hasEquipped('frozen_heart') ? 3 : 0;
    var ardentCenser = this.hasEquipped('ardent_censer') ? 1 : 0;
    var total = base + ludens + frozenHeart + ardentCenser;
    this.advanceOfflineContract({ type: 'wisp_trial' });
    if (total > 0 || frozenHeart > 0) {
      var next = ns.normalizeShopState(this.state);
      next.essence += total;
      if (frozenHeart > 0) next.itemState.frozenHeartRareBuff = true;
      this.state = ns.normalizeShopState(next);
      this.saveGuestState();
      this.renderAll();
    } else {
      this.renderDailyContract();
    }
    return { total: total, base: base, ludens: ludens, frozenHeart: frozenHeart, ardentCenser: ardentCenser };
  };

  var ESSENCE_AURA_SPRITES = {};
  function getEssenceAuraSprite(hue) {
    if (ESSENCE_AURA_SPRITES[hue]) return ESSENCE_AURA_SPRITES[hue];
    if (typeof document === 'undefined' || !document.createElement) return null;
    var off = document.createElement('canvas');
    off.width = 64;
    off.height = 64;
    var octx = off.getContext && off.getContext('2d');
    if (!octx) return null;
    var grad = octx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, hue);
    grad.addColorStop(0.38, 'rgba(45, 226, 179, 0.45)');
    grad.addColorStop(1, 'rgba(45, 226, 179, 0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, 64, 64);
    ESSENCE_AURA_SPRITES[hue] = off;
    return off;
  }

  ShopController.prototype.spawnEssenceOrbs = function spawnEssenceOrbs(delta, originEl) {
    if (delta <= 0 || typeof document === 'undefined' || !document.body) return;
    if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return;
    var targetEl = this.isOpen() && this.essenceValueEl
      ? this.essenceValueEl
      : (this.navEssenceEl || this.navBtn);
    if (!targetEl || typeof targetEl.getBoundingClientRect !== 'function') return;
    var rect = targetEl.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return;
    var tx = rect.left + rect.width * 0.5;
    var ty = Math.max(22, rect.top + rect.height * 0.5);

    var vw = window.innerWidth || 1024;
    var vh = window.innerHeight || 768;
    var originX = vw * 0.5;
    var originY = vh * 0.48;
    if (originEl && typeof originEl.getBoundingClientRect === 'function') {
      var oRect = originEl.getBoundingClientRect();
      if (oRect && (oRect.width > 0 || oRect.height > 0)) {
        originX = oRect.left + oRect.width * 0.5;
        originY = oRect.top + oRect.height * 0.5;
      }
    }

    var canvas = document.createElement('canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(vw * dpr));
    canvas.height = Math.max(1, Math.floor(vh * dpr));
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:10050;';
    document.body.appendChild(canvas);
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return;
    }
    ctx.scale(dpr, dpr);

    var reduced = Boolean(ns.utils && typeof ns.utils.prefersReducedMotion === 'function' && ns.utils.prefersReducedMotion());
    var count = Math.max(1, Math.min(30, Math.floor(delta)));
    var motes = [];
    for (var i = 0; i < count; i++) {
      var sx = originX + (Math.random() - 0.5) * 64;
      var sy = originY + (Math.random() - 0.5) * 18;
      var side = i % 2 === 0 ? 1 : -1;
      motes.push({
        sx: sx,
        sy: sy,
        cx: (sx + tx) * 0.5 + side * (36 + Math.random() * 88),
        cy: (sy + ty) * 0.5 - (24 + Math.random() * 62),
        tx: tx + (Math.random() - 0.5) * 5,
        ty: ty + (Math.random() - 0.5) * 4,
        delay: i * (reduced ? 30 : 48 + Math.random() * 28),
        dur: 860 + Math.random() * 280,
        len: 8.5 + Math.random() * 3.5,
        wid: 2.8 + Math.random() * 1.1,
        hue: i % 3 === 0 ? '#eefaf6' : i % 3 === 1 ? '#a7f3d0' : '#2de2b3',
        flutterAmp: reduced ? 0 : 7 + Math.random() * 9,
        flutterFreq: 2.4 + Math.random() * 1.8,
        flutterPhase: Math.random() * Math.PI * 2,
        prevX: sx,
        prevY: sy,
        arrived: false,
      });
    }

    var pulsed = false;
    var navBtnEl = this.navBtn;
    var startTs = performance.now ? performance.now() : Date.now();

    function bezier(p0, p1, p2, t) {
      var inv = 1 - t;
      return inv * inv * p0 + 2 * inv * t * p1 + t * t * p2;
    }

    function frame(now) {
      var ts = now || (performance.now ? performance.now() : Date.now());
      var elapsed = ts - startTs;
      ctx.clearRect(0, 0, vw, vh);
      var alive = false;

      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        var local = elapsed - m.delay;
        if (local < 0) { alive = true; continue; }
        var p = local / m.dur;
        if (p >= 1) {
          if (!m.arrived) {
            m.arrived = true;
            if (!pulsed) {
              pulsed = true;
              if (ns.utils && ns.utils.restartCssAnimation) {
                ns.utils.restartCssAnimation(targetEl, 'shop-essence-pulse', 460);
                if (navBtnEl && targetEl !== navBtnEl) {
                  ns.utils.restartCssAnimation(navBtnEl, 'shop-essence-pulse', 460);
                }
              }
            }
          }
          continue;
        }
        alive = true;
        var eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2.2) / 2;
        var bx = bezier(m.sx, m.cx, m.tx, eased);
        var by = bezier(m.sy, m.cy, m.ty, eased);
        var bxNext = bezier(m.sx, m.cx, m.tx, Math.min(1, eased + 0.02));
        var byNext = bezier(m.sy, m.cy, m.ty, Math.min(1, eased + 0.02));
        var dirLen = Math.hypot(bxNext - bx, byNext - by) || 1;
        var nx = -(byNext - by) / dirLen;
        var ny = (bxNext - bx) / dirLen;
        var flutter = Math.sin(p * Math.PI * 2 * m.flutterFreq + m.flutterPhase) * m.flutterAmp * (1 - p);
        var x = bx + nx * flutter;
        var y = by + ny * flutter;

        var dx = x - m.prevX;
        var dy = y - m.prevY;
        var angle = Math.hypot(dx, dy) > 0.15
          ? Math.atan2(dy, dx)
          : Math.atan2(byNext - by, bxNext - bx);
        m.prevX = x;
        m.prevY = y;

        var fade = p < 0.14 ? p / 0.14 : p > 0.86 ? (1 - p) / 0.14 : 1;
        var breath = 0.84 + 0.16 * Math.sin(elapsed * 0.015 + m.flutterPhase);
        var alpha = Math.max(0, Math.min(1, fade * breath));
        var len = m.len * (0.9 + 0.15 * (1 - p));
        var wid = m.wid;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        ctx.save();
        ctx.scale(1.9, 0.72);
        var auraR = len * 0.85;
        var auraSprite = getEssenceAuraSprite(m.hue);
        ctx.globalAlpha = alpha * 0.85;
        if (auraSprite) {
          ctx.drawImage(auraSprite, -auraR, -auraR, auraR * 2, auraR * 2);
        } else {
          var aura = ctx.createRadialGradient(0, 0, 0, 0, 0, auraR);
          aura.addColorStop(0, m.hue);
          aura.addColorStop(0.38, 'rgba(45, 226, 179, 0.45)');
          aura.addColorStop(1, 'rgba(45, 226, 179, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, auraR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        ctx.globalAlpha = alpha * 0.95;
        var shardGrad = ctx.createLinearGradient(-len * 1.15, 0, len * 0.65, 0);
        shardGrad.addColorStop(0, 'rgba(45, 226, 179, 0.18)');
        shardGrad.addColorStop(0.55, m.hue);
        shardGrad.addColorStop(1, '#eefaf6');
        ctx.fillStyle = shardGrad;
        ctx.beginPath();
        ctx.moveTo(len * 0.65, 0);
        ctx.quadraticCurveTo(len * 0.1, -wid, -len * 0.25, -wid * 0.65);
        ctx.quadraticCurveTo(-len * 0.7, -wid * 0.2, -len * 1.15, 0);
        ctx.quadraticCurveTo(-len * 0.7, wid * 0.2, -len * 0.25, wid * 0.65);
        ctx.quadraticCurveTo(len * 0.1, wid, len * 0.65, 0);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#eefaf6';
        ctx.beginPath();
        ctx.moveTo(len * 0.48, 0);
        ctx.lineTo(0, -wid * 0.36);
        ctx.lineTo(-len * 0.42, 0);
        ctx.lineTo(0, wid * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (alive && elapsed < 2600) {
        requestAnimationFrame(frame);
      } else if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    }

    requestAnimationFrame(frame);
  };

  ShopController.prototype.isItemAffordable = function isItemAffordable(item) {
    return Boolean(item && this.state.ownedItems.indexOf(item.id) < 0 && this.state.essence >= item.cost);
  };

  ShopController.prototype.jumpToItemCard = function jumpToItemCard(itemId) {
    if (!itemId || !this.itemGridEl || typeof this.itemGridEl.querySelector !== 'function') return;
    if (this.activeTab !== 'items') this.setTab('items');
    var selector = '[data-item-card-id="' + itemId + '"]';
    var card = this.itemGridEl.querySelector(selector);
    if (!card && this.activeCategory !== 'all') {
      this.setCategoryFilter('all');
      card = this.itemGridEl.querySelector(selector);
    }
    if (!card) return;
    if (typeof card.scrollIntoView === 'function') {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (ns.utils && ns.utils.restartCssAnimation) {
      ns.utils.restartCssAnimation(card, 'is-jump-flash', 1100);
    }
  };

  ShopController.prototype.setCategoryFilter = function setCategoryFilter(catId) {
    var clean = String(catId || 'all').trim().toLowerCase();
    var valid = clean === 'affordable';
    var cats = Array.isArray(ns.SHOP_CATEGORIES) ? ns.SHOP_CATEGORIES : [];
    for (var i = 0; i < cats.length; i++) {
      if (cats[i].id === clean) { valid = true; break; }
    }
    this.activeCategory = valid ? clean : 'all';
    this.renderFilterBar();
    this.renderItemGrid();
  };

  ShopController.prototype.renderFilterBar = function renderFilterBar() {
    if (!this.filterBarEl) return;
    var cats = Array.isArray(ns.SHOP_CATEGORIES) ? ns.SHOP_CATEGORIES : [];
    var items = Array.isArray(ns.SHOP_ITEMS) ? ns.SHOP_ITEMS : [];
    var html = '';
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i];
      var count = 0;
      if (cat.id === 'all') {
        count = items.length;
      } else {
        for (var j = 0; j < items.length; j++) {
          var itemCats = ns.getShopItemCategories ? ns.getShopItemCategories(items[j].id) : [];
          if (itemCats.indexOf(cat.id) >= 0) count++;
        }
      }
      var isActive = this.activeCategory === cat.id;
      html +=
        '<button type="button" role="tab" class="shop-filter-pill' + (isActive ? ' active' : '') +
        '" data-shop-filter="' + ns.utils.escapeHtml(cat.id) +
        '" aria-selected="' + String(isActive) + '">' +
        ns.utils.escapeHtml(cat.label) +
        ' <span class="shop-filter-count">' + count + '</span></button>';
    }
    var affordCount = 0;
    for (var k = 0; k < items.length; k++) {
      if (this.isItemAffordable(items[k])) affordCount++;
    }
    var isAffordActive = this.activeCategory === 'affordable';
    html +=
      '<button type="button" role="tab" class="shop-filter-pill is-affordable' + (isAffordActive ? ' active' : '') +
      '" data-shop-filter="affordable" aria-selected="' + String(isAffordActive) + '">' +
      'Affordable <span class="shop-filter-count">' + affordCount + '</span></button>';
    this.filterBarEl.innerHTML = html;
  };

  ShopController.prototype.formatSynergyTitle = function formatSynergyTitle(syn) {
    var names = [];
    var ids = syn && Array.isArray(syn.items) ? syn.items : [];
    for (var i = 0; i < ids.length; i++) {
      var meta = ns.getShopItemMeta ? ns.getShopItemMeta(ids[i]) : null;
      if (!meta) continue;
      var vis = this.resolveItemVisual(meta);
      names.push(vis.name);
    }
    return syn.name + ' (' + syn.count + ' items): ' + names.join(', ');
  };

  ShopController.prototype.renderSynergyBar = function renderSynergyBar() {
    if (!this.buildSummaryEl) return;
    var synergies = ns.getActiveBuildSynergies ? ns.getActiveBuildSynergies(this.state) : [];
    if (!synergies.length) {
      this.buildSummaryEl.innerHTML = '';
      this.buildSummaryEl.hidden = true;
      return;
    }
    var html = '';
    for (var i = 0; i < synergies.length; i++) {
      var syn = synergies[i];
      var tip = this.formatSynergyTitle(syn);
      html +=
        '<span class="shop-synergy-pill tier-' + syn.tier + '" title="' + ns.utils.escapeHtml(tip) +
        '" style="--synergy-accent:' + ns.utils.escapeHtml(syn.accent) + '">' +
        '<span aria-hidden="true">\u2726</span> ' +
        ns.utils.escapeHtml(syn.name) +
        ' <em>\u00B7 ' + syn.count + '</em></span>';
    }
    this.buildSummaryEl.innerHTML = html;
    this.buildSummaryEl.hidden = false;
  };

  function isReapOverlayOpen() {
    return typeof document !== 'undefined' && Boolean(document.querySelector && document.querySelector('#reap-overlay:not(.hidden)'));
  }

  function flashFloatingBadge(parent, className, text, durationMs) {
    if (!parent || typeof document === 'undefined' || typeof parent.appendChild !== 'function') return;
    var el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    parent.appendChild(el);
    setTimeout(function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, durationMs);
  }

  ShopController.prototype.maybeAnimateContractProgress = function maybeAnimateContractProgress(prev, next) {
    if (!prev || !next || prev.dayKey !== next.dayKey || prev.id !== next.id || next.progress <= prev.progress) return;
    this.triggerContractProgressAnimation(next.progress - prev.progress);
    if (!prev.completed && next.completed) this.triggerContractCompleteSound();
  };

  ShopController.prototype.finishContractClaimFeedback = function finishContractClaimFeedback(reward, label) {
    this.setStatus('Daily Contract claimed! +' + reward + ' Mist Essence.', false);
    this.triggerEssencePulse();
    if (ns.audio && typeof ns.audio.playContractComplete === 'function') ns.audio.playContractComplete();
  };

  ShopController.prototype.renderAll = function renderAll(opts) {
    var suppressOrbs = Boolean(opts && opts.suppressOrbs);
    var essence = this.state.essence;
    var delta = essence - (typeof this._lastEssence === 'number' ? this._lastEssence : essence);
    this._lastEssence = essence;

    if (this.navEssenceEl) this.navEssenceEl.textContent = String(essence);
    if (this.navEssenceEl && delta > 0 && !suppressOrbs) {
      if (ns.utils && ns.utils.restartCssAnimation) {
        ns.utils.restartCssAnimation(this.navEssenceEl, 'shop-essence-pulse', 460);
      }
      if (!isReapOverlayOpen()) this.spawnEssenceOrbs(delta);
      flashFloatingBadge(this.navBtn, 'shop-nav-gain', '+' + delta, 1150);
    }

    var canAffordUpgrade = false;
    var maxEq = this.getMaxEquipped();
    var pool = ns.SHOP_ITEMS || [];
    for (var i = 0; i < pool.length; i++) {
      var it = pool[i];
      if (this.state.ownedItems.indexOf(it.id) !== -1 || essence < it.cost) continue;
      if (it.isRelic || this.state.equippedItems.length < maxEq) {
        canAffordUpgrade = true;
        break;
      }
    }
    if (!this.state.unlockedSenna && essence >= ((ns.SENNA_SECRET_UNLOCK && ns.SENNA_SECRET_UNLOCK.cost) || 500)) {
      canAffordUpgrade = true;
    }
    if (!canAffordUpgrade) {
      var upgs = ns.SHOP_UPGRADES || [];
      for (var u = 0; u < upgs.length; u++) {
        var tier = this.getUpgradeTier(upgs[u].id);
        if (tier < upgs[u].tiers.length && essence >= upgs[u].tiers[tier]) {
          canAffordUpgrade = true;
          break;
        }
      }
    }
    if (this.dailyContract && this.dailyContract.completed && !this.dailyContract.claimed) {
      canAffordUpgrade = true;
    }
    var cullUnused = this.hasUnusedCullPassive();
    if (this.navEssenceEl && this.navEssenceEl.classList) {
      this.navEssenceEl.classList.toggle('can-afford', canAffordUpgrade);
    }
    if (this.navBtn && this.navBtn.classList) {
      this.navBtn.classList.toggle('can-afford', canAffordUpgrade);
      this.navBtn.classList.toggle('has-cull-nudge', cullUnused);
      this.navBtn.title = cullUnused ? 'Starter Item!' : 'Sanctum Armory';
    }
    this.syncCullBadge();

    if (this.essenceValueEl) this.essenceValueEl.textContent = String(essence);
    this.renderGuestBanner();
    this.renderDailyContract();
    if (this.isOpen()) {
      this.renderLoadoutBar();
      this.renderSynergyBar();
      this.renderBuildPreview();
      this.renderFilterBar();
      this.renderItemGrid();
      this.renderUpgradesGrid();
      this.renderSecretSlot();
    }
    this.renderAltarStrip();
  };

  ShopController.prototype.renderGuestBanner = function renderGuestBanner() {
    var authed = this.isAuthenticated();
    var essence = this.state ? Math.max(0, Math.floor(Number(this.state.essence) || 0)) : 0;

    if (this.signInBonusHintEl && !authed) {
      this.signInBonusHintEl.textContent = essence > 0 ? 'SYNC \u00B7 +5 ESS' : 'BONUS ESSENCE';
    }
    if (!this.guestBannerEl) return;
    if (authed) {
      if (!this.guestBannerEl.classList.contains('hidden')) {
        this.guestBannerEl.classList.add('hidden');
        this.guestBannerEl.innerHTML = '';
      }
      return;
    }
    if (!this.isOpen()) return;
    this.guestBannerEl.classList.remove('hidden');
    var title = essence > 0
      ? 'Local Stash: ' + essence + ' Mist Essence'
      : 'Playing as Guest';
    var sub = essence > 0
      ? 'Saved in this browser only. Sign in with Discord to sync your Armory & claim +5 Bonus Mist Essence.'
      : 'Sign in with Discord to sync your Armory across devices, unlock Daily Contracts & claim +5 Bonus Mist Essence.';
    this.guestBannerEl.innerHTML =
      '<div class="shop-guest-banner-copy">' +
      '<span class="shop-guest-banner-title">' + ns.utils.escapeHtml(title) + '</span>' +
      '<span class="shop-guest-banner-sub">' + ns.utils.escapeHtml(sub) + '</span>' +
      '</div>' +
      '<button type="button" class="shop-guest-signin-btn" data-shop-action="guest_signin">Sign in with Discord</button>';
  };

  ShopController.prototype.loadGuestContract = function loadGuestContract() {
    var raw = null;
    try {
      var txt = localStorage.getItem(DAILY_CONTRACT_KEY);
      raw = txt ? JSON.parse(txt) : null;
    } catch (_err) {
      raw = null;
    }
    if (typeof ns.ensureDailyContract !== 'function') return raw;
    var res = ns.ensureDailyContract(raw, Date.now());
    if (res.changed) this.saveGuestContract(res.contract);
    return res.contract;
  };

  ShopController.prototype.saveGuestContract = function saveGuestContract(contract) {
    try {
      localStorage.setItem(DAILY_CONTRACT_KEY, JSON.stringify(contract));
    } catch (_err) {
      // ignore storage errors
    }
  };

  ShopController.prototype.resetLocalContract = function resetLocalContract(mode) {
    if (typeof ns.ensureDailyContract !== 'function') return null;
    this.clearContractAnimTimers();
    this._contractAnimState = null;
    var fresh = ns.ensureDailyContract(null, Date.now()).contract;
    if (mode === 'ready') {
      fresh.progress = fresh.goal;
      fresh.completed = true;
      fresh.claimed = false;
    }
    this.dailyContract = fresh;
    this.saveGuestContract(fresh);
    if (this.profile && this.profile.profile) {
      this.profile.profile.dailyContract = fresh;
    }
    this.renderAll({ suppressOrbs: true });
    return fresh;
  };

  ShopController.prototype.syncDailyContract = function syncDailyContract(contract, opts) {
    if (!contract || typeof contract !== 'object') return;
    var prev = this.dailyContract;
    var next = typeof ns.ensureDailyContract === 'function'
      ? ns.ensureDailyContract(contract, Date.now()).contract
      : contract;
    this.dailyContract = next;
    this.saveGuestContract(this.dailyContract);
    if (this.profile && this.profile.profile) {
      this.profile.profile.dailyContract = this.dailyContract;
    }
    this.renderDailyContract();
    if (!(opts && opts.suppressAnim)) this.maybeAnimateContractProgress(prev, next);
  };

  ShopController.prototype.advanceOfflineContract = function advanceOfflineContract(event) {
    if (this.isAuthenticated() || typeof ns.advanceDailyContract !== 'function') return;
    var prev = this.dailyContract;
    var res = ns.advanceDailyContract(this.dailyContract, event, Date.now());
    this.dailyContract = res.contract;
    if (res.changed) {
      this.saveGuestContract(this.dailyContract);
      if (this.profile && this.profile.profile) {
        this.profile.profile.dailyContract = this.dailyContract;
      }
      this.renderDailyContract();
    }
    this.maybeAnimateContractProgress(prev, this.dailyContract);
  };

  ShopController.prototype.triggerContractCompleteSound = function triggerContractCompleteSound() {
    if (isReapOverlayOpen()) {
      this._pendingContractCompletedSound = true;
      return;
    }
    if (ns.audio && typeof ns.audio.playContractComplete === 'function') {
      ns.audio.playContractComplete();
    }
  };

  ShopController.prototype.triggerContractProgressAnimation = function triggerContractProgressAnimation(delta) {
    var amount = Math.max(1, Number(delta) || 1);
    if (isReapOverlayOpen()) {
      this._pendingContractProgress = (this._pendingContractProgress || 0) + amount;
      return;
    }
    if (!this.contractHudEl || this._contractAnimState) return;
    if (ns.utils && ns.utils.restartCssAnimation) {
      ns.utils.restartCssAnimation(this.contractHudEl, 'is-progress-pulse', 650);
    }
    flashFloatingBadge(this.contractHudEl, 'contract-hud-delta', '+' + amount, 950);
  };

  ShopController.prototype.claimDailyContract = async function claimDailyContract() {
    if (this.busy) return;
    var c = this.dailyContract;
    if (!c || !c.completed || c.claimed) return;

    if (this.isAuthenticated()) {
      this.busy = true;
      this.setStatus('Claiming Daily Contract reward...', false);
      try {
        var res = await fetch('/api/shop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'claim_contract' }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.setStatus(data.message || 'Could not claim contract.', true);
          return;
        }
        var r = Number(data.reward) || c.reward;
        var onlineOriginEl = this.isOpen() && this.dailyContractEl
          ? this.dailyContractEl
          : (this.contractHudEl || this.dailyContractEl);
        this.spawnEssenceOrbs(r, onlineOriginEl);
        this.playContractCompleteAnimation(c.label);
        if (data.dailyContract) this.syncDailyContract(data.dailyContract);
        if (data.shop) this.syncFromServer(data.shop, { suppressOrbs: true });
        this.finishContractClaimFeedback(r, c.label);
      } catch (_err) {
        this.setStatus('Could not reach the Sanctum Shop.', true);
      } finally {
        this.busy = false;
      }
      return;
    }

    var ensured = typeof ns.ensureDailyContract === 'function'
      ? ns.ensureDailyContract(this.dailyContract, Date.now()).contract
      : c;
    if (!ensured.completed || ensured.claimed) {
      this.renderDailyContract();
      return;
    }
    var reward = Math.max(5, Math.min(10, Math.floor(Number(ensured.reward) || 5)));
    ensured.claimed = true;
    this.dailyContract = ensured;
    this.saveGuestContract(ensured);
    if (this.profile && this.profile.profile) {
      this.profile.profile.dailyContract = ensured;
    }
    var next = ns.normalizeShopState(this.state);
    next.essence += reward;
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    var offlineOriginEl = this.isOpen() && this.dailyContractEl
      ? this.dailyContractEl
      : (this.contractHudEl || this.dailyContractEl);
    this.spawnEssenceOrbs(reward, offlineOriginEl);
    this.playContractCompleteAnimation(ensured.label);
    this.renderAll({ suppressOrbs: true });
    this.finishContractClaimFeedback(reward, ensured.label);
    if (this.onChange) this.onChange(this.state);
  };

  ShopController.prototype.clearContractAnimTimers = function clearContractAnimTimers() {
    if (!Array.isArray(this._contractAnimTimers)) return;
    for (var i = 0; i < this._contractAnimTimers.length; i++) {
      clearTimeout(this._contractAnimTimers[i]);
    }
    this._contractAnimTimers = [];
  };

  ShopController.prototype.playContractCompleteAnimation = function playContractCompleteAnimation(labelText) {
    if (!this.contractHudEl) return;
    var self = this;
    this.clearContractAnimTimers();
    this._contractAnimState = 'striking';
    var damageSvg =
      '<svg class="contract-hud-damage-svg" viewBox="0 0 256 96" preserveAspectRatio="none" aria-hidden="true">' +
      '  <path d="M18 68 L62 52 L98 58 L142 36 L196 42 L238 18" />' +
      '  <path d="M98 58 L112 82 L124 94" />' +
      '  <path d="M142 36 L132 14 L126 2" />' +
      '  <path d="M196 42 L214 66 L236 74" />' +
      '</svg>';
    this.contractHudEl.classList.remove('hidden', 'is-ready', 'is-dismissing', 'is-progress-pulse');
    this.contractHudEl.classList.add('is-striking', 'is-slashed', 'is-damaged');
    this.contractHudEl.innerHTML =
      '<span class="contract-hud-slash-flash" aria-hidden="true"></span>' +
      damageSvg +
      '<div class="contract-hud-head">' +
      '  <span class="contract-hud-eyebrow">Daily Contract</span>' +
      '  <span class="contract-hud-reward">Done \u2713</span>' +
      '</div>' +
      '<div class="contract-hud-body">' +
      '  <span class="contract-hud-label">' + ns.utils.escapeHtml(labelText || '') + '</span>' +
      '</div>';

    var t1 = setTimeout(function () {
      if (!self.contractHudEl) return;
      self._contractAnimState = 'resetting';
      self.contractHudEl.classList.remove('is-striking', 'is-slashed');
      self.contractHudEl.innerHTML =
        damageSvg +
        '<div class="contract-hud-head">' +
        '  <span class="contract-hud-eyebrow">Daily Contract</span>' +
        '  <span class="contract-hud-reward">\u2713</span>' +
        '</div>' +
        '<div class="contract-hud-body">' +
        '  <span class="contract-hud-reset-note">Resetting tomorrow</span>' +
        '</div>';
    }, 1050);

    var t2 = setTimeout(function () {
      if (!self.contractHudEl) return;
      self.contractHudEl.classList.add('is-dismissing');
    }, 2750);

    var t3 = setTimeout(function () {
      self._contractAnimState = null;
      if (!self.contractHudEl) return;
      self.contractHudEl.classList.remove('is-striking', 'is-slashed', 'is-damaged', 'is-dismissing', 'is-ready');
      self.contractHudEl.classList.add('hidden');
      self.contractHudEl.innerHTML = '';
    }, 3250);

    this._contractAnimTimers.push(t1, t2, t3);
  };

  ShopController.prototype.renderDailyContract = function renderDailyContract() {
    if (typeof ns.ensureDailyContract === 'function') {
      var ensured = ns.ensureDailyContract(this.dailyContract, Date.now());
      this.dailyContract = ensured.contract;
      if (ensured.changed && !this.isAuthenticated()) {
        this.saveGuestContract(this.dailyContract);
      }
    }
    var c = this.dailyContract;
    var ready = Boolean(c && c.completed && !c.claimed);
    var claimed = Boolean(c && c.claimed);

    if (this.dailyContractEl && this.isOpen()) {
      if (!c) {
        this.dailyContractEl.innerHTML = '';
        this.dailyContractEl.hidden = true;
      } else {
        this.dailyContractEl.hidden = false;
        this.dailyContractEl.classList.toggle('is-ready', ready);
        this.dailyContractEl.classList.toggle('is-claimed', claimed);
        if (claimed) {
          this.dailyContractEl.innerHTML =
            '<span class="shop-contract-text">Daily Contract Complete \u2713 \u00B7 Resetting tomorrow</span>';
        } else if (ready) {
          this.dailyContractEl.innerHTML =
            '<span class="shop-contract-text"><strong>Daily Contract:</strong> ' +
            ns.utils.escapeHtml(c.label) + ' (' + c.goal + '/' + c.goal + ')</span>' +
            '<button type="button" class="shop-contract-claim-btn" data-shop-action="claim_contract">Claim +' +
            c.reward + ' Ess</button>';
        } else {
          this.dailyContractEl.innerHTML =
            '<span class="shop-contract-text"><strong>Daily Contract:</strong> ' +
            ns.utils.escapeHtml(c.label) + ' (' + c.progress + '/' + c.goal + ')</span>' +
            '<span class="shop-contract-reward">Reward: +' + c.reward + ' Ess</span>';
        }
      }
    }

    if (this.contractHudEl && !this._contractAnimState) {
      if (!c || claimed) {
        this.contractHudEl.classList.add('hidden');
        this.contractHudEl.classList.remove('is-ready', 'is-striking', 'is-dismissing');
        this.contractHudEl.innerHTML = '';
        return;
      }
      this.contractHudEl.classList.remove('hidden', 'is-striking', 'is-dismissing');
      this.contractHudEl.classList.toggle('is-ready', ready);
      if (ready) {
        this.contractHudEl.innerHTML =
          '<div class="contract-hud-head">' +
          '  <span class="contract-hud-eyebrow">Daily Contract</span>' +
          '  <span class="contract-hud-reward">+' + c.reward + ' Ess</span>' +
          '</div>' +
          '<div class="contract-hud-body">' +
          '  <span class="contract-hud-label">' + ns.utils.escapeHtml(c.label) + '</span>' +
          '  <button type="button" class="contract-hud-claim-btn" data-shop-action="claim_contract">Claim +' + c.reward + ' Ess</button>' +
          '</div>';
      } else {
        this.contractHudEl.innerHTML =
          '<div class="contract-hud-head">' +
          '  <span class="contract-hud-eyebrow">Daily Contract</span>' +
          '  <span class="contract-hud-reward">+' + c.reward + ' Ess</span>' +
          '</div>' +
          '<div class="contract-hud-body">' +
          '  <span class="contract-hud-label">' + ns.utils.escapeHtml(c.label) + '</span>' +
          '  <span class="contract-hud-progress">' + c.progress + '/' + c.goal + '</span>' +
          '</div>';
      }
    }
  };

  ShopController.prototype.renderSecretSlot = function renderSecretSlot() {
    if (!this.secretSlotEl) return;
    var meta = ns.SENNA_SECRET_UNLOCK || {
      id: 'senna_unlock',
      name: 'Senna',
      title: 'The Redeemer',
      cost: 500,
      image: './img/champions/senna-cutout.png',
      hint: 'A white-gold sentinel waits in the mist \u2014 500 Mist Essence',
    };
    var unlocked = this.isSennaUnlocked();
    var canAfford = this.state.essence >= meta.cost;

    if (unlocked) {
      this.secretSlotEl.innerHTML =
        '<article class="shop-secret-card is-unlocked">' +
        '  <div class="shop-secret-art-wrap" aria-hidden="true">' +
        '    <img src="' + ns.utils.escapeHtml(meta.image) + '" alt="Senna, The Redeemer" class="shop-secret-art" loading="lazy" />' +
        '  </div>' +
        '  <div class="shop-secret-body">' +
        '    <div class="shop-secret-head">' +
        '      <div>' +
        '        <strong class="shop-secret-name">' + ns.utils.escapeHtml(meta.name) + ' &mdash; ' + ns.utils.escapeHtml(meta.title) + '</strong>' +
        '        <span class="shop-secret-sub">Secret Sentinel Champion &middot; Cannot be sold</span>' +
        '      </div>' +
        '      <span class="shop-secret-pill">PERMANENT &middot; NO SLOT</span>' +
        '    </div>' +
        '    <div class="shop-secret-perks">' +
        '      <span><strong>Absolution Passive:</strong> +1 Mist Essence / reap during the 2nd half of your hourly quota.</span>' +
        '      <span><strong>Stage 2 Encounter:</strong> Appears in normal harvests for <strong>+1 Bonus Soul</strong> &amp; Absolution card stamp.</span>' +
        '    </div>' +
        '  </div>' +
        '</article>';
      return;
    }

    this.secretSlotEl.innerHTML =
      '<article class="shop-secret-card is-locked">' +
      '  <div class="shop-secret-art-wrap" aria-hidden="true">' +
      '    <img src="' + ns.utils.escapeHtml(meta.image) + '" alt="" class="shop-secret-art" loading="lazy" />' +
      '    <svg class="shop-secret-chains" viewBox="0 0 120 120" preserveAspectRatio="none">' +
      '      <line x1="-6" y1="10" x2="126" y2="110" class="shop-secret-chain-core"/>' +
      '      <line x1="-6" y1="10" x2="126" y2="110" class="shop-secret-chain-links"/>' +
      '      <line x1="126" y1="10" x2="-6" y2="110" class="shop-secret-chain-core"/>' +
      '      <line x1="126" y1="10" x2="-6" y2="110" class="shop-secret-chain-links"/>' +
      '    </svg>' +
      '  </div>' +
      '  <div class="shop-secret-body">' +
      '    <div class="shop-secret-head">' +
      '      <div>' +
      '        <strong class="shop-secret-name">???</strong>' +
      '        <span class="shop-secret-hint">' + ns.utils.escapeHtml(meta.hint) + '</span>' +
      '      </div>' +
      '      <span class="shop-secret-cost">' + meta.cost + ' Essence</span>' +
      '    </div>' +
      '    <div class="shop-secret-foot">' +
      '      <span class="shop-secret-note">Permanent account unlock &middot; Does not use an item slot</span>' +
      '      <button type="button" class="shop-secret-btn" data-shop-action="buy_secret" data-secret-id="' +
      ns.utils.escapeHtml(meta.id) + '"' + (canAfford ? '' : ' disabled') + '>Unlock &middot; ' + meta.cost + '</button>' +
      '    </div>' +
      '  </div>' +
      '</article>';
  };

  function formatItemDescriptionHtml(rawDesc) {
    var safe = ns.utils && ns.utils.escapeHtml
      ? ns.utils.escapeHtml(String(rawDesc || ''))
      : String(rawDesc || '');
    var kwRegex = /(\+\d+(?:\.\d+)?%\s*(?:Crit(?:\s*chance)?|Rare(?:\s*chance)?|Kindred)|\b(?:Twin Harvest|Crit(?:\s*chance)?)\b|\b(?:Rare(?:\s*chance)?)\b|\b(?:Kindred|Champions?|champion)\b|\b(?:\d+\s+)?Wisps?(?:\s+trials?|\s+flight)?\b|\bTrials?\b|\+\d+\s*(?:Mist Essence|Ess|Bonus Souls?|Souls?|Hourly Reap Limit)|\b(?:Mist Essence|Bonus Souls?|Souls?|Relic slot|daily streak|Hourly Reap Limit)\b)/gi;
    return safe.replace(kwRegex, function (match) {
      var low = match.toLowerCase();
      var cls = 'kw-utility';
      if (low.indexOf('crit') >= 0 || low.indexOf('twin harvest') >= 0) cls = 'kw-crit';
      else if (low.indexOf('rare') >= 0) cls = 'kw-rare';
      else if (low.indexOf('kindred') >= 0 || low.indexOf('champion') >= 0) cls = 'kw-danger';
      else if (low.indexOf('wisp') >= 0 || low.indexOf('trial') >= 0) cls = 'kw-wisp';
      else if (low.indexOf('essence') >= 0 || low.indexOf('ess') >= 0) cls = 'kw-essence';
      return '<span class="' + cls + '">' + match + '</span>';
    });
  }

  function renderItemImg(item) {
    if (item && item.icon) {
      return (
        '<img class="shop-item-img" src="' + ns.utils.escapeHtml(item.icon) +
        '" alt="' + ns.utils.escapeHtml(item.name) + '" loading="lazy" decoding="async" />'
      );
    }
    if (item && item.iconSvg) {
      return '<span class="shop-item-svg">' + item.iconSvg + '</span>';
    }
    return '';
  }

  ShopController.prototype.getBuildShareUrl = function getBuildShareUrl() {
    var equipped = (this.state && Array.isArray(this.state.equippedItems))
      ? this.state.equippedItems.slice(0, 5)
      : [];
    if (!equipped.length) return '';
    var base = 'https://soulharvester.org/';
    if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
      base = window.location.origin + (window.location.pathname || '/');
    }
    return base + '?open=shop&build=' + encodeURIComponent(equipped.join(','));
  };

  ShopController.prototype.copyBuildLink = function copyBuildLink() {
    var url = this.getBuildShareUrl();
    if (!url) {
      this.setStatus('Equip at least 1 item to copy your build link.', true);
      return false;
    }
    var self = this;
    var onSuccess = function (method) {
      var isShare = method === 'share';
      if (self.copyBuildBtn) {
        self.copyBuildBtn.textContent = isShare ? 'Build Shared!' : 'Build Copied!';
        self.copyBuildBtn.classList.add('is-copied');
        if (self._copyBuildTimerId) clearTimeout(self._copyBuildTimerId);
        self._copyBuildTimerId = setTimeout(function () {
          self._copyBuildTimerId = null;
          if (self.copyBuildBtn) {
            self.copyBuildBtn.textContent = 'Copy Build';
            self.copyBuildBtn.classList.remove('is-copied');
          }
        }, 2000);
      }
      self.setStatus(isShare ? 'Shareable Armory build shared!' : 'Shareable Armory build link copied!', false);
    };
    if (typeof ns.shareOrCopyLink === 'function') {
      ns.shareOrCopyLink({
        title: 'Soul Harvester Armory Build',
        text: 'Check out my Shadow Isles Armory build:',
        url: url,
      }).then(function (res) {
        if (res && res.cancelled) return;
        if (res && res.ok) onSuccess(res.method);
        else self.setStatus('Copy this build link: ' + url, false);
      });
    } else if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(url).then(function () { onSuccess('copy'); }).catch(function () {
        self.setStatus('Copy this build link: ' + url, false);
      });
    } else {
      self.setStatus('Copy this build link: ' + url, false);
    }
    return true;
  };

  ShopController.prototype.applyBuildPreview = function applyBuildPreview(rawIds) {
    var list = Array.isArray(rawIds) ? rawIds : [];
    var seen = {};
    var valid = [];
    for (var i = 0; i < list.length && valid.length < 5; i++) {
      var id = String(list[i] || '').trim().toLowerCase();
      if (!id || seen[id]) continue;
      if (ns.getShopItemMeta && ns.getShopItemMeta(id)) {
        seen[id] = true;
        valid.push(id);
      }
    }
    this.previewBuildIds = valid;
    if (this.isOpen()) {
      this.renderBuildPreview();
      this.renderItemGrid();
    }
    return valid;
  };

  ShopController.prototype.clearBuildPreview = function clearBuildPreview() {
    this.previewBuildIds = [];
    if (this.buildPreviewEl) {
      this.buildPreviewEl.classList.add('hidden');
      this.buildPreviewEl.innerHTML = '';
    }
    if (this.isOpen()) this.renderItemGrid();
  };

  ShopController.prototype.renderBuildPreview = function renderBuildPreview() {
    if (!this.buildPreviewEl) return;
    var ids = Array.isArray(this.previewBuildIds) ? this.previewBuildIds : [];
    if (!ids.length) {
      this.buildPreviewEl.classList.add('hidden');
      this.buildPreviewEl.innerHTML = '';
      return;
    }
    var names = [];
    var totalCost = 0;
    var ownedCount = 0;
    for (var i = 0; i < ids.length; i++) {
      var meta = ns.getShopItemMeta ? ns.getShopItemMeta(ids[i]) : null;
      if (!meta) continue;
      names.push(meta.name);
      totalCost += Number(meta.cost) || 0;
      if (this.hasOwned(meta.id)) ownedCount++;
    }
    if (!names.length) {
      this.buildPreviewEl.classList.add('hidden');
      this.buildPreviewEl.innerHTML = '';
      return;
    }
    this.buildPreviewEl.classList.remove('hidden');
    this.buildPreviewEl.innerHTML =
      '<div class="shop-build-preview-meta">' +
      '<span class="shop-build-preview-title">Shared Build Preview &middot; ' + ownedCount + '/' + names.length + ' Owned &middot; ' + totalCost + ' Ess Total</span>' +
      '<span>' + ns.utils.escapeHtml(names.join(' + ')) + '</span>' +
      '</div>' +
      '<button type="button" class="shop-build-preview-dismiss" data-shop-action="dismiss_build_preview">Dismiss</button>';
  };

  ShopController.prototype.renderLoadoutBar = function renderLoadoutBar() {
    if (!this.loadoutBarEl) return;
    var maxEq = this.getMaxEquipped();
    var souls = this.getAccountSouls();
    if (this.loadoutLabelEl) {
      this.loadoutLabelEl.textContent = maxEq >= 4
        ? 'Active Loadout (4 Slots Unlocked \u00B7 5\u20136 Coming Soon \u00B7 1 Relic Slot)'
        : 'Active Loadout (3 Slots Unlocked \u00B7 Slot 4 at 50 Reaps \u00B7 1 Relic Slot)';
    }

    var html = '';
    for (var i = 0; i < 6; i++) {
      if (i < maxEq) {
        var eqId = this.state.equippedItems[i];
        var item = eqId ? ns.getShopItemMeta(eqId) : null;
        if (item) {
          var visItem = this.resolveItemVisual(item);
          var prog = this.getLiveItemProgressLabel(item.id);
          var progId = item.id === 'sunfire_cape' ? ' id="shop-sunfire-build-chip"' : '';
          var slotRefund = Math.floor(visItem.cost * 0.5);
          var isSlotConfirming = this.pendingSellId === visItem.id;
          html +=
            '<div class="shop-slot is-filled" role="button" tabindex="0" data-equipped-id="' + ns.utils.escapeHtml(visItem.id) + '" ' +
            'style="--item-accent:' + ns.utils.escapeHtml(visItem.accent) + '" title="' + ns.utils.escapeHtml('Click to jump to ' + visItem.name + ' below') + '">' +
            '<button type="button" class="shop-item-btn is-sell shop-slot-sell-btn' + (isSlotConfirming ? ' is-confirming' : '') +
            '" data-slot-sell="' + ns.utils.escapeHtml(visItem.id) +
            '" aria-label="Sell ' + ns.utils.escapeHtml(visItem.name) +
            '" title="' + ns.utils.escapeHtml(isSlotConfirming ? 'Click again to confirm selling' : 'Sell for 50% refund to free this slot') + '">' +
            (isSlotConfirming ? 'Confirm? +' + slotRefund : 'Sell +' + slotRefund) + '</button>' +
            '<span class="shop-slot-icon">' + renderItemImg(visItem) + '</span>' +
            '<span class="shop-slot-name">' + ns.utils.escapeHtml(visItem.name) + '</span>' +
            (prog ? '<span' + progId + ' class="shop-slot-prog">' + ns.utils.escapeHtml(prog) + '</span>' : '') +
            '</div>';
        } else {
          html +=
            '<div class="shop-slot is-empty">' +
            '<span class="shop-slot-index">Slot ' + (i + 1) + '</span>' +
            '<span class="shop-slot-empty-lbl">Empty</span>' +
            '</div>';
        }
      } else if (i === 3) {
        html +=
          '<div class="shop-slot is-locked is-slot4-locked" title="Unlock Slot 4 permanently after 50 lifetime account reaps">' +
          '<span class="shop-slot-lock-icon" aria-hidden="true">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' +
          '</span>' +
          '<span class="shop-slot-soon">50 REAPS</span>' +
          '<span class="shop-slot-prog">' + Math.min(50, souls) + '/50</span>' +
          '</div>';
      } else {
        html +=
          '<div class="shop-slot is-locked" title="Future Sanctum expansion \u2014 save your Mist Essence">' +
          '<span class="shop-slot-lock-icon" aria-hidden="true">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' +
          '</span>' +
          '<span class="shop-slot-soon">COMING SOON</span>' +
          '</div>';
      }
    }

    // Dedicated Relic Slot (Zhonya's Hourglass)
    var hasZhonya = this.hasEquipped('zhonyas_hourglass');
    var zItem = ns.getShopItemMeta('zhonyas_hourglass');
    if (hasZhonya && zItem) {
      var zProg = this.getLiveItemProgressLabel('zhonyas_hourglass');
      var zRefund = Math.floor(zItem.cost * 0.5);
      var isZConfirming = this.pendingSellId === 'zhonyas_hourglass';
      html +=
        '<div class="shop-slot is-filled is-relic" role="button" tabindex="0" data-equipped-id="zhonyas_hourglass" ' +
        'style="--item-accent:' + ns.utils.escapeHtml(zItem.accent) + '" title="' + ns.utils.escapeHtml('Click to jump to ' + zItem.name + ' below') + '">' +
        '<button type="button" class="shop-item-btn is-sell shop-slot-sell-btn' + (isZConfirming ? ' is-confirming' : '') +
        '" data-slot-sell="zhonyas_hourglass" aria-label="Sell ' + ns.utils.escapeHtml(zItem.name) +
        '" title="' + ns.utils.escapeHtml(isZConfirming ? 'Click again to confirm selling' : 'Sell for 50% refund to free this slot') + '">' +
        (isZConfirming ? 'Confirm? +' + zRefund : 'Sell +' + zRefund) + '</button>' +
        '<span class="shop-slot-icon">' + renderItemImg(zItem) + '</span>' +
        '<span class="shop-slot-name">Relic Slot</span>' +
        '<span class="shop-slot-prog">' + ns.utils.escapeHtml(zProg) + '</span>' +
        '</div>';
    } else {
      html +=
        '<div class="shop-slot is-relic-empty" title="Dedicated Relic Slot (does not use an active slot)">' +
        '<span class="shop-slot-index">Relic Slot</span>' +
        '</div>';
    }

    this.loadoutBarEl.innerHTML = html;
  };

  ShopController.prototype.renderItemGrid = function renderItemGrid() {
    if (!this.itemGridEl) return;
    var items = this.getSortedItems();
    var self = this;
    if (this.activeCategory === 'affordable') {
      items = items.filter(function (it) {
        return self.isItemAffordable(it);
      });
    } else if (this.activeCategory && this.activeCategory !== 'all' && ns.getShopItemCategories) {
      var activeCat = this.activeCategory;
      items = items.filter(function (it) {
        return ns.getShopItemCategories(it.id).indexOf(activeCat) >= 0;
      });
    }
    if (!items.length) {
      this.itemGridEl.innerHTML =
        '<div class="shop-grid-empty">No unowned items affordable right now &mdash; keep reaping to earn more Mist Essence.</div>';
      return;
    }
    var maxEq = this.getMaxEquipped();
    var st = (this.state && this.state.itemState) || {};
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var owned = this.state.ownedItems.indexOf(item.id) >= 0;
      var equipped = item.isRelic ? owned : this.state.equippedItems.indexOf(item.id) >= 0;
      var canAfford = this.state.essence >= item.cost;
      var slotsFull = !item.isRelic && this.state.equippedItems.length >= maxEq;

      var actionHtml = '';
      if (owned || equipped) {
        actionHtml = '<span class="shop-item-owned-pill">Owned</span>';
      } else {
        actionHtml =
          '<button type="button" class="shop-item-btn is-buy" data-shop-action="buy" data-item-id="' +
          ns.utils.escapeHtml(item.id) + '"' + (canAfford && !slotsFull ? '' : ' disabled') + '>' +
          (slotsFull ? 'Slots Full' : 'Buy \u00B7 ' + item.cost) + '</button>';
      }

      var tagHtml = '';
      var visCard = this.resolveItemVisual(item);
      var cullHighlight = false;
      var isRecommended = Boolean(item.recommended && !owned);
      if (item.id === 'cull' && st.cullClaimed) {
        tagHtml = '<span class="shop-item-tag is-retired">CASHOUT DONE</span>';
      } else if (item.id === 'cull' && !st.cullClaimed && !owned) {
        tagHtml = '<span class="shop-item-tag is-cull-starter">STARTER</span>';
        cullHighlight = true;
      } else if (item.id === 'muramana' && (Number(st.muramanaStacks) || 0) > 0) {
        var mCardStacks = clampInt(st.muramanaStacks, 0, 25);
        if (mCardStacks >= 25) {
          if (!owned) {
            tagHtml = '<span class="shop-item-tag is-muramana-max">TRANSFORMED</span>';
          }
        } else {
          tagHtml = '<span class="shop-item-tag is-muramana">' + mCardStacks + '/25</span>';
        }
      }
      if (!tagHtml && isRecommended) {
        tagHtml = '<span class="shop-item-tag is-recommended">RECOMMENDED</span>';
      }

      html +=
        '<article class="shop-item-card' + (equipped ? ' is-equipped' : owned ? ' is-owned' : '') +
        (item.isRelic ? ' is-relic-card' : '') +
        (cullHighlight ? ' is-cull-highlight' : '') +
        (isRecommended ? ' is-recommended' : '') +
        (Array.isArray(this.previewBuildIds) && this.previewBuildIds.indexOf(item.id) >= 0 ? ' is-build-highlight' : '') +
        '" data-item-card-id="' + ns.utils.escapeHtml(visCard.id) +
        '" style="--item-accent:' + ns.utils.escapeHtml(visCard.accent) + '">' +
        '<div class="shop-item-head">' +
        '<div class="shop-item-icon">' + renderItemImg(visCard) + '</div>' +
        '<div class="shop-item-meta">' +
        '<div class="shop-item-name-row"><strong class="shop-item-name">' + ns.utils.escapeHtml(visCard.name) + '</strong>' + tagHtml + '</div>' +
        '<span class="shop-item-stat">' + ns.utils.escapeHtml(visCard.shortStat) + '</span>' +
        '</div>' +
        '</div>' +
        '<p class="shop-item-desc">' + formatItemDescriptionHtml(visCard.description) + '</p>' +
        '<div class="shop-item-foot">' +
        '<span class="shop-item-cost">' + item.cost + ' Essence</span>' +
        actionHtml +
        '</div>' +
        '</article>';
    }
    this.itemGridEl.innerHTML = html;
  };

  ShopController.prototype.renderUpgradesGrid = function renderUpgradesGrid() {
    if (!this.upgradesGridEl) return;
    var upgrades = ns.SHOP_UPGRADES || [];
    var essence = this.state.essence;
    var activeBorder = this.getActiveCosmeticBorder();
    var html = '';

    for (var i = 0; i < upgrades.length; i++) {
      var upg = upgrades[i];
      var maxTier = upg.tiers.length;
      var curTier = Math.min(maxTier, this.getUpgradeTier(upg.id));
      var maxed = curTier >= maxTier;
      var nextCost = maxed ? 0 : upg.tiers[curTier];
      var canAfford = !maxed && essence >= nextCost;

      var pipsHtml = '';
      for (var t = 0; t < maxTier; t++) {
        pipsHtml += '<span class="upgrade-pip' + (t < curTier ? ' is-filled' : '') + '"></span>';
      }

      var cosmeticPicker = '';
      if (upg.id === 'sanctum_cosmetics' && curTier > 0 && Array.isArray(upg.borderIds)) {
        cosmeticPicker += '<div class="cosmetic-picker-row">';
        cosmeticPicker +=
          '<button type="button" class="cosmetic-chip' + (activeBorder === 'none' ? ' is-active' : '') +
          '" data-shop-action="select_cosmetic" data-border-id="none">Default</button>';
        for (var b = 0; b < curTier; b++) {
          var bid = upg.borderIds[b];
          var blbl = (upg.tierLabels && upg.tierLabels[b]) || bid;
          cosmeticPicker +=
            '<button type="button" class="cosmetic-chip border-' + ns.utils.escapeHtml(bid) +
            (activeBorder === bid ? ' is-active' : '') +
            '" data-shop-action="select_cosmetic" data-border-id="' + ns.utils.escapeHtml(bid) + '">' +
            ns.utils.escapeHtml(blbl) + '</button>';
        }
        cosmeticPicker += '</div>';
      }

      var btnHtml = maxed
        ? '<button type="button" class="shop-item-btn is-maxed" disabled>MAXED</button>'
        : '<button type="button" class="shop-item-btn is-buy" data-shop-action="upgrade" data-upgrade-id="' +
          ns.utils.escapeHtml(upg.id) + '"' + (canAfford ? '' : ' disabled') + '>Upgrade</button>';

      html +=
        '<article class="shop-upgrade-card' + (maxed ? ' is-maxed' : curTier > 0 ? ' is-active' : '') +
        '" style="--item-accent:' + ns.utils.escapeHtml(upg.accent) + '">' +
        '<div class="shop-upgrade-head">' +
        '<strong class="shop-item-name">' + ns.utils.escapeHtml(upg.name) + '</strong>' +
        '<div class="shop-upgrade-right">' +
        '<span class="shop-upgrade-stat">' + ns.utils.escapeHtml(upg.shortStat) + '</span>' +
        '<div class="upgrade-tier-pips" aria-label="Tier ' + curTier + ' of ' + maxTier + '">' + pipsHtml + '</div>' +
        '</div>' +
        '</div>' +
        '<p class="shop-item-desc">' + formatItemDescriptionHtml(upg.description) + '</p>' +
        cosmeticPicker +
        '<div class="shop-item-foot">' +
        '<span class="shop-item-cost">' + (maxed ? '' : nextCost + ' Essence') + '</span>' +
        btnHtml +
        '</div>' +
        '</article>';
    }

    this.upgradesGridEl.innerHTML = html;
  };

  var ALTAR_PROC_LABELS = {
    cull: '+1 Ess',
    cull_cashout: '+10 Ess!',
    cull_stack: 'Cull',
    essence_reaver: '+1 Ess',
    essence_reaver_stack: 'ER',
    phantom_dancer: '-25% Wisp',
    ludens_echo: '+2 Ess',
    the_collector: '+3 Ess',
    the_collector_crit: 'Crit!',
    thornmail: '+8 Ess',
    ardent_censer: '+1 Ess',
    deaths_dance: '+0.15% Rare',
    frozen_heart: '+3 Ess',
    frozen_heart_wisp: '+3 Ess',
    frozen_heart_rare: '+1.5% Rare',
    shadowflame: 'Crit!',
    shadowflame_surge: '+2 Ess',
    seraphs_embrace: '+1 Soul',
    seraphs_stack: 'Seraph',
    sunfire_cape: '+1 Ess',
    trinity_force: '+4 Ess',
    trinity_stack: 'Trinity',
    hexplate_essence: '+3 Ess',
    hexplate_soul: '+1 Soul',
    hexplate_twin: 'Crit!',
    hexplate_omen: '+3% Rare',
    sundered_sky: 'Crit Opener!',
    sundered_sky_passive: '+1% Rare',
    sundered_sky_crit: '+1 Ess (Crit)',
    infinity_edge: 'Crit!',
    rabadons_deathcap: '+2 Cap',
    rabadons_deathcap_ess: '+1 Ess',
    zhonyas_hourglass: 'Saved!',
    zhonyas_recharged: 'Recharged!',
    muramana: '+1 Ess',
    muramana_stack: 'Manamune',
    muramana_transform: 'MURAMANA!',
    muramana_charge: '1/2',
    muramana_essence: '+1 Ess',
    muramana_twin: 'Crit!',
    muramana_encounter: '+1% Rare!',
    hubris_stack: 'Hubris',
    hubris_payout: '+Ess',
    hubris_crit: 'Crit!',
    hubris_drop_5: '10\u21925!',
    hubris_drop_0: '0/10 \u2620',
  };

  var ALTAR_PROC_SLOT_MAP = {
    cull_cashout: 'cull',
    cull_stack: 'cull',
    essence_reaver_stack: 'essence_reaver',
    the_collector_crit: 'the_collector',
    frozen_heart_wisp: 'frozen_heart',
    frozen_heart_rare: 'frozen_heart',
    shadowflame_surge: 'shadowflame',
    seraphs_stack: 'seraphs_embrace',
    trinity_stack: 'trinity_force',
    hexplate_essence: 'experimental_hexplate',
    hexplate_soul: 'experimental_hexplate',
    hexplate_twin: 'experimental_hexplate',
    hexplate_omen: 'experimental_hexplate',
    sundered_sky_passive: 'sundered_sky',
    sundered_sky_crit: 'sundered_sky',
    zhonyas_recharged: 'zhonyas_hourglass',
    rabadons_deathcap_ess: 'rabadons_deathcap',
    muramana_stack: 'muramana',
    muramana_transform: 'muramana',
    muramana_charge: 'muramana',
    muramana_essence: 'muramana',
    muramana_twin: 'muramana',
    muramana_encounter: 'muramana',
    hubris_stack: 'hubris',
    hubris_payout: 'hubris',
    hubris_crit: 'hubris',
    hubris_drop_5: 'hubris',
    hubris_drop_0: 'hubris',
  };

  var STACK_PROC_IDS = {
    cull_stack: true,
    essence_reaver_stack: true,
    seraphs_stack: true,
    trinity_stack: true,
    sundered_sky_passive: true,
    muramana_stack: true,
    muramana_charge: true,
  };

  ns.ALTAR_PROC_LABELS = ALTAR_PROC_LABELS;

  ShopController.prototype.resolveAltarProc = function resolveAltarProc(procId) {
    if (!procId || !ALTAR_PROC_LABELS[procId]) return null;
    var st = (this.state && this.state.itemState) || {};
    var slotId = ALTAR_PROC_SLOT_MAP[procId] || procId;
    var text = ALTAR_PROC_LABELS[procId];
    if (procId === 'cull_stack') {
      text = st.cullClaimed ? ((clampInt(st.cullCount, 0) % 5) + '/5') : (clampInt(st.cullCount, 0, 15) + '/15');
    } else if (procId === 'essence_reaver_stack') {
      text = clampInt(st.essenceReaverCount, 0) + '/3';
    } else if (procId === 'seraphs_stack') {
      text = clampInt(st.seraphsCount, 0) + '/6';
    } else if (procId === 'trinity_stack') {
      text = (Array.isArray(st.trinityHistory) ? st.trinityHistory.length : 0) + '/3';
    } else if (procId === 'muramana_stack') {
      text = clampInt(st.muramanaStacks, 0, 25) + '/25';
    } else if (procId === 'hubris_stack') {
      text = clampInt(st.hubrisStacks, 0, 10) + '/10';
    } else if (procId === 'hubris_payout') {
      var hpStacks = clampInt((Number(st.hubrisStacks) || 0) - 1, 0, 10);
      var hp = hpStacks >= 6 ? 1 : 0;
      text = '+' + Math.max(1, hp) + ' Ess';
    }
    return {
      procId: procId,
      slotId: slotId,
      text: text,
      isStack: Boolean(STACK_PROC_IDS[procId]),
      isTransform: procId === 'muramana_transform',
      isHubrisGain: procId === 'hubris_stack',
      isHubrisDrop: procId === 'hubris_drop_0' || procId === 'hubris_drop_5',
    };
  };

  ShopController.prototype.playSingleAltarProc = function playSingleAltarProc(info) {
    if (!this.altarStripEl || !info || !info.slotId || !info.text) return false;
    var slot = this.altarStripEl.querySelector('[data-altar-item-id="' + info.slotId + '"]');
    if (!slot) return false;
    var animClass = info.isStack ? 'altar-item-proc-stack' : 'altar-item-proc';
    var animDur = info.isStack ? 460 : 620;
    var floatClass = 'altar-proc-float' + (info.isStack ? ' is-stack' : '');
    var floatDur = info.isStack ? 1150 : 1420;
    if (info.isTransform) {
      if (ns.audio && typeof ns.audio.playMuramanaTransform === 'function') {
        ns.audio.playMuramanaTransform();
      }
      var imgEl = slot.querySelector ? slot.querySelector('img') : null;
      var mMeta = ns.getShopItemMeta ? ns.getShopItemMeta('muramana') : null;
      if (imgEl && mMeta && mMeta.icon && mMeta.transformedIcon) {
        imgEl.src = mMeta.icon;
        setTimeout(function () { imgEl.src = mMeta.transformedIcon; }, 340);
      }
      animClass = 'altar-muramana-transform';
      animDur = 1400;
      floatClass = 'altar-proc-float is-transform';
      floatDur = 1850;
    } else if (info.isHubrisDrop) {
      animClass = 'altar-hubris-drop';
      animDur = 880;
      floatClass = 'altar-proc-float is-hubris-drop';
      floatDur = 1250;
    } else if (info.isHubrisGain) {
      animClass = 'altar-hubris-stack';
      animDur = 620;
      floatClass = 'altar-proc-float is-hubris-gain';
      floatDur = 1150;
    }
    if (ns.utils && ns.utils.restartCssAnimation) {
      ns.utils.restartCssAnimation(slot, animClass, animDur);
    }
    flashFloatingBadge(slot, floatClass, info.text, floatDur);
    return true;
  };

  ShopController.prototype.triggerItemProcEffects = function triggerItemProcEffects(itemProcs, opts) {
    if (!this.altarStripEl || !Array.isArray(itemProcs) || !itemProcs.length) return;
    var options = opts || {};
    var overlayOpen = !options.immediate && isReapOverlayOpen();
    if (options.deferUntilReturn || overlayOpen) {
      if (!Array.isArray(this.pendingAltarProcs)) this.pendingAltarProcs = [];
      for (var q = 0; q < itemProcs.length; q++) {
        if (itemProcs[q]) this.pendingAltarProcs.push(itemProcs[q]);
      }
      return;
    }

    var seen = {};
    var slotOrder = [];
    var bySlot = {};
    var expanded = itemProcs.slice();
    var hasAnyTwinProc = false;
    var twinProcIds = {
      twin_harvest: true,
      twin_echo: true,
      infinity_edge: true,
      the_collector_crit: true,
      shadowflame: true,
      hexplate_twin: true,
      muramana_twin: true,
      hubris_crit: true,
    };
    for (var t = 0; t < expanded.length; t++) {
      if (twinProcIds[expanded[t]]) { hasAnyTwinProc = true; break; }
    }
    if (hasAnyTwinProc) {
      if (this.hasEquipped('infinity_edge')) expanded.push('infinity_edge');
      if (this.hasEquipped('the_collector')) expanded.push('the_collector_crit');
      if (this.hasEquipped('shadowflame')) expanded.push('shadowflame');
      if (this.hasEquipped('experimental_hexplate') && this.getHexplateMode() === 'twin_flux') expanded.push('hexplate_twin');
      if (this.isMuramanaTransformed()) expanded.push('muramana_twin');
      if (this.hasEquipped('hubris') && this.getHubrisStacks() > 0) expanded.push('hubris_crit');
    }
    for (var i = 0; i < expanded.length; i++) {
      var id = expanded[i];
      if (!id || seen[id]) continue;
      seen[id] = true;
      var info = this.resolveAltarProc(id);
      if (!info) continue;
      if (!bySlot[info.slotId]) {
        bySlot[info.slotId] = [];
        slotOrder.push(info.slotId);
      }
      bySlot[info.slotId].push(info);
    }

    var self = this;
    for (var sIdx = 0; sIdx < slotOrder.length; sIdx++) {
      var list = bySlot[slotOrder[sIdx]];
      for (var pIdx = 0; pIdx < list.length; pIdx++) {
        var delay = sIdx * 95 + pIdx * 420;
        var procInfo = list[pIdx];
        if (delay === 0) {
          this.playSingleAltarProc(procInfo);
        } else {
          (function (p, d) {
            setTimeout(function () {
              self.playSingleAltarProc(p);
            }, d);
          })(procInfo, delay);
        }
      }
    }
  };

  ShopController.prototype.flushPendingProcEffects = function flushPendingProcEffects() {
    var pendingContractDelta = this._pendingContractProgress || 0;
    this._pendingContractProgress = 0;
    var pendingCompletedSound = Boolean(this._pendingContractCompletedSound);
    this._pendingContractCompletedSound = false;
    var hasProcs = Array.isArray(this.pendingAltarProcs) && this.pendingAltarProcs.length > 0;
    if (!hasProcs && pendingContractDelta <= 0 && !pendingCompletedSound) return;
    var batch = hasProcs ? this.pendingAltarProcs.slice() : [];
    this.pendingAltarProcs = [];
    if (this.pendingProcTimerId) clearTimeout(this.pendingProcTimerId);
    var self = this;
    this.pendingProcTimerId = setTimeout(function () {
      self.pendingProcTimerId = null;
      if (batch.length) self.triggerItemProcEffects(batch, { immediate: true });
      if (pendingContractDelta > 0) self.triggerContractProgressAnimation(pendingContractDelta);
      if (pendingCompletedSound && ns.audio && typeof ns.audio.playContractComplete === 'function') {
        ns.audio.playContractComplete();
      }
    }, 120);
  };

  ShopController.prototype.renderAltarSlotCol = function renderAltarSlotCol(item, isRelic) {
    var vis = this.resolveItemVisual(item);
    var miniLbl = this.getAltarMiniLabel(item.id);
    var isSunfire = item.id === 'sunfire_cape';
    var sfClaims = isSunfire ? this.getSunfireClaimsThisHour() : 0;
    var stripProg = isSunfire
      ? (sfClaims >= SUNFIRE_MAX_PER_HOUR
        ? '10/10 (MAX)'
        : formatMmSs(this.sunfireElapsedSec) + '/05:00 \u00B7 ' + sfClaims + '/' + SUNFIRE_MAX_PER_HOUR)
      : this.getLiveItemProgressLabel(item.id);
    var progHtml = stripProg
      ? '<em' + (isSunfire ? ' id="altar-sunfire-tooltip"' : '') + '>' + ns.utils.escapeHtml(stripProg) + '</em>'
      : '';
    var descHtml = vis.description
      ? '<span class="altar-tooltip-desc">' + formatItemDescriptionHtml(vis.description) + '</span>'
      : '';
    var titleText = ns.utils.escapeHtml(vis.name) + (isRelic ? ' (Relic)' : '');
    return (
      '<span class="altar-slot-col" style="--item-accent:' + ns.utils.escapeHtml(vis.accent) + '">' +
      '<span class="altar-loadout-slot is-filled' + (isRelic ? ' is-relic' : '') + '" data-altar-item-id="' +
      ns.utils.escapeHtml(vis.id) + '">' +
      '<span class="altar-slot-frame">' + renderItemImg(vis) + '</span>' +
      '<span class="altar-slot-tooltip" role="tooltip">' +
      '<strong>' + titleText + '</strong>' +
      progHtml +
      descHtml +
      '</span>' +
      '</span>' +
      '<span' + (isSunfire ? ' id="altar-sunfire-timer"' : '') + ' class="altar-slot-mini">' +
      ns.utils.escapeHtml(miniLbl) +
      '</span>' +
      '</span>'
    );
  };

  ShopController.prototype.renderAltarStrip = function renderAltarStrip() {
    if (!this.altarStripEl) return;
    var maxEq = this.getMaxEquipped();
    var html = '<div class="altar-loadout-slots">';
    for (var i = 0; i < maxEq; i++) {
      var eqId = this.state.equippedItems[i];
      var item = eqId ? ns.getShopItemMeta(eqId) : null;
      if (item) {
        html += this.renderAltarSlotCol(item, false);
      } else {
        html +=
          '<span class="altar-loadout-slot is-empty" title="Empty loadout slot \u2014 click to open Shop">+</span>';
      }
    }
    if (this.hasEquipped('zhonyas_hourglass')) {
      var zItem = ns.getShopItemMeta('zhonyas_hourglass');
      if (zItem) html += this.renderAltarSlotCol(zItem, true);
    }
    html += '</div>';

    this.altarStripEl.innerHTML = html;
  };

  ns.ShopController = ShopController;
})((window.SoulHarvester = window.SoulHarvester || {}));
