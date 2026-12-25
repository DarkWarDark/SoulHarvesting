(function (ns) {
  'use strict';

  var GUEST_STORAGE_KEY = 'soul_harvester_shop_v1';
  var SHOP_SEEN_KEY = 'sh_shop_seen_v1';
  var HOUR_MS = 60 * 60 * 1000;

  function ShopController(opts) {
    this.opts = opts || {};
    this.profile = this.opts.profile || null;
    this.onChange = typeof this.opts.onChange === 'function' ? this.opts.onChange : null;

    this.navBtn = document.getElementById('open-shop-btn');
    this.navNewBadgeEl = document.getElementById('shop-nav-new');
    this.navEssenceEl = document.getElementById('shop-nav-essence');
    this.modal = document.getElementById('shop-modal');
    this.backdrop = document.getElementById('shop-backdrop');
    this.closeBtn = document.getElementById('shop-close');
    this.essenceValueEl = document.getElementById('shop-essence-value');
    this.statusEl = document.getElementById('shop-status-msg');
    this.loadoutBarEl = document.getElementById('shop-loadout-bar');
    this.buildSummaryEl = document.getElementById('shop-build-summary');
    this.itemGridEl = document.getElementById('shop-item-grid');
    this.secretSlotEl = document.getElementById('shop-secret-slot');
    this.altarStripEl = document.getElementById('altar-loadout-strip');

    this.state = this.loadGuestState();
    this._lastEssence = this.state.essence;
    this.openState = false;
    this.busy = false;
    this.pendingSellId = null;
    this.pendingSellTimerId = null;
    this.syncNewBadge();
    this.bindEvents();
    this.renderAll();
  }

  ShopController.prototype.syncNewBadge = function syncNewBadge() {
    if (!this.navNewBadgeEl || !this.navNewBadgeEl.classList) return;
    var seen = false;
    try {
      seen = localStorage.getItem(SHOP_SEEN_KEY) === '1';
    } catch (_err) {
      seen = false;
    }
    this.navNewBadgeEl.classList.toggle('hidden', seen);
  };

  ShopController.prototype.clearPendingSell = function clearPendingSell(shouldRender) {
    if (this.pendingSellTimerId) {
      clearTimeout(this.pendingSellTimerId);
      this.pendingSellTimerId = null;
    }
    var hadPending = Boolean(this.pendingSellId);
    this.pendingSellId = null;
    if (shouldRender && hadPending) this.renderItemGrid();
  };

  ShopController.prototype.getLiveItemProgressLabel = function getLiveItemProgressLabel(itemId) {
    var st = (this.state && this.state.itemState) || {};
    if (itemId === 'essence_reaver') {
      return Math.max(0, Math.floor(Number(st.essenceReaverCount) || 0)) + '/3 reaps';
    }
    if (itemId === 'seraphs_embrace') {
      return Math.max(0, Math.floor(Number(st.seraphsCount) || 0)) + '/7 reaps';
    }
    if (itemId === 'deaths_dance') {
      var curBucket = Math.floor(Date.now() / HOUR_MS);
      var stacks = st.deathsDanceHourBucket === curBucket
        ? Math.max(0, Math.floor(Number(st.deathsDanceStacks) || 0))
        : 0;
      return stacks + (stacks === 1 ? ' stack' : ' stacks') + ' \u00B7 +' + (stacks * 0.1).toFixed(1) + '%';
    }
    return '';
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

  ShopController.prototype.saveGuestState = function saveGuestState() {
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.setJson === 'function') {
      ns.utils.storage.setJson(GUEST_STORAGE_KEY, this.state);
    } else {
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(this.state));
      } catch (_err) {
        // ignore storage errors
      }
    }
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
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.setJson === 'function') {
      ns.utils.storage.setJson(GUEST_STORAGE_KEY, this.state);
    } else {
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(this.state));
      } catch (_err) {
        // ignore storage errors
      }
    }
    this.renderAll(opts);
    if (this.onChange) this.onChange(this.state);
  };

  ShopController.prototype.getState = function getState() {
    return this.state;
  };

  ShopController.prototype.hasEquipped = function hasEquipped(itemId) {
    return ns.hasEquippedItem(this.state, itemId);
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
    this.statusEl.textContent = msg || '';
    this.statusEl.classList.toggle('is-error', Boolean(isError));
    this.statusEl.hidden = !msg;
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
    if (this.itemGridEl) {
      this.itemGridEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-shop-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-shop-action');
        var itemId = btn.getAttribute('data-item-id');
        if (action === 'sell') {
          if (self.pendingSellId !== itemId) {
            self.clearPendingSell(false);
            self.pendingSellId = itemId;
            var meta = ns.getShopItemMeta(itemId);
            if (meta) {
              self.setStatus('Click "Confirm?" again within 3s to sell ' + meta.name + ' for +' + Math.floor(meta.cost * 0.5) + ' Mist Essence.', false);
            }
            self.renderItemGrid();
            self.pendingSellTimerId = setTimeout(function () {
              self.pendingSellTimerId = null;
              self.pendingSellId = null;
              self.renderItemGrid();
            }, 3000);
            return;
          }
          self.clearPendingSell(false);
        } else {
          self.clearPendingSell(false);
        }
        self.performAction(action, itemId);
      });
    }
    if (this.secretSlotEl) {
      this.secretSlotEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-shop-action="buy_secret"]');
        if (!btn) return;
        self.clearPendingSell(false);
        self.performSecretUnlock(btn.getAttribute('data-secret-id') || 'senna_unlock');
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
  };

  ShopController.prototype.isOpen = function isOpen() {
    return this.openState;
  };

  ShopController.prototype.open = function open() {
    if (!this.backdrop && !this.modal) return;
    try {
      localStorage.setItem(SHOP_SEEN_KEY, '1');
    } catch (_err) {
      // ignore storage errors
    }
    this.syncNewBadge();
    this.clearPendingSell(false);
    this.setStatus('', false);
    this.renderAll();
    this.openState = true;
    if (this.backdrop && this.backdrop.classList) this.backdrop.classList.remove('hidden');
    if (document && document.body && document.body.classList) document.body.classList.add('modal-open');
  };

  ShopController.prototype.close = function close() {
    this.clearPendingSell(false);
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
          }),
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.setStatus(data.message || 'Shop action failed.', true);
          return;
        }
        if (data.shop) this.syncFromServer(data.shop);
        if (action === 'buy') {
          this.setStatus(
            data.autoEquipped
              ? 'Purchased & equipped ' + item.name + '.'
              : 'Purchased ' + item.name + '.',
            false
          );
          if (ns.audio && typeof ns.audio.playShopPurchase === 'function') ns.audio.playShopPurchase();
          this.triggerBuyAnimation(itemId);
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
    var didBuy = false;
    var didSell = false;
    if (action === 'buy') {
      if (next.ownedItems.indexOf(itemId) >= 0) {
        this.setStatus('You already own ' + item.name + '.', true);
        return;
      }
      if (typeof slotIndex === 'number' && slotIndex >= ns.SHOP_MAX_EQUIPPED) {
        this.setStatus('Slots 4\u20136 are locked \u2014 coming soon.', true);
        return;
      }
      if (next.equippedItems.length >= ns.SHOP_MAX_EQUIPPED) {
        this.setStatus('All 3 active slots are full. Sell an item first to make room.', true);
        return;
      }
      if (next.essence < item.cost) {
        this.setStatus('Need ' + item.cost + ' Mist Essence (you have ' + next.essence + ').', true);
        return;
      }
      next.essence = Math.max(0, next.essence - item.cost);
      next.ownedItems.push(itemId);
      next.equippedItems.push(itemId);
      didBuy = true;
      if (itemId === 'deaths_dance') {
        var buyBucket = Math.floor(Date.now() / HOUR_MS);
        if (next.itemState.deathsDanceHourBucket !== buyBucket) {
          next.itemState.deathsDanceHourBucket = buyBucket;
          next.itemState.deathsDanceStacks = 0;
        }
      }
      this.setStatus('Purchased & equipped ' + item.name + '.', false);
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
    } else if (didSell) {
      if (ns.audio && typeof ns.audio.playShopSell === 'function') ns.audio.playShopSell();
      this.triggerEssencePulse();
    }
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
    if (this.profile) {
      if (this.profile.profile && typeof this.profile.handleUnlockedAchievements === 'function') {
        this.profile.handleUnlockedAchievements(achList);
      } else if (typeof this.profile.showAchievementToast === 'function') {
        for (var i = 0; i < achList.length; i++) {
          this.profile.showAchievementToast(achList[i]);
        }
      }
    }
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
      var filled = this.altarStripEl.querySelectorAll('.altar-loadout-slot.is-filled');
      if (filled && filled.length) {
        ns.utils.restartCssAnimation(filled[filled.length - 1], 'shop-buy-pop', 460);
      }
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
    var next = ns.normalizeShopState(this.state);
    var gained = 0;
    var bonusSouls = 0;
    var itemProcs = [];

    var renderOpts = { suppressOrbs: Boolean(info.suppressOrbs) };
    if (isKalista) {
      if (ns.hasEquippedItem(next, 'thornmail')) {
        gained += 5;
        itemProcs.push('thornmail');
      }
      next.essence += gained;
      this.state = ns.normalizeShopState(next);
      this.saveGuestState();
      this.renderAll(renderOpts);
      return { essenceGained: gained, bonusSouls: 0, itemProcs: itemProcs };
    }

    if (isKindred) {
      if (ns.hasEquippedItem(next, 'thornmail')) {
        gained += 5;
        itemProcs.push('thornmail');
      }
      if (ns.hasEquippedItem(next, 'deaths_dance')) {
        var prevK = next.itemState.deathsDanceHourBucket === hourBucket ? next.itemState.deathsDanceStacks : 0;
        next.itemState.deathsDanceHourBucket = hourBucket;
        next.itemState.deathsDanceStacks = prevK + 1;
        itemProcs.push('deaths_dance');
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
      }
    }
    if (ns.hasEquippedItem(next, 'the_collector') && remainingBefore <= 2) {
      gained += 3;
      itemProcs.push('the_collector');
    }
    var priorAttempts = typeof info.priorAttempts === 'number' ? info.priorAttempts : -1;
    var hourlyLimit = typeof info.hourlyLimit === 'number' && info.hourlyLimit > 0 ? info.hourlyLimit : 14;
    if (next.unlockedSenna && priorAttempts >= Math.floor(hourlyLimit / 2)) {
      gained += 1;
      itemProcs.push('senna_absolution');
    }
    if (ns.hasEquippedItem(next, 'thornmail') && isChampion) {
      gained += 5;
      itemProcs.push('thornmail');
    }
    if (ns.hasEquippedItem(next, 'seraphs_embrace')) {
      var se = (next.itemState.seraphsCount || 0) + 1;
      if (se >= 7) {
        bonusSouls += 1;
        next.itemState.seraphsCount = 0;
        itemProcs.push('seraphs_embrace');
      } else {
        next.itemState.seraphsCount = se;
      }
    }
    if (ns.hasEquippedItem(next, 'deaths_dance')) {
      var prevS = next.itemState.deathsDanceHourBucket === hourBucket ? next.itemState.deathsDanceStacks : 0;
      next.itemState.deathsDanceHourBucket = hourBucket;
      next.itemState.deathsDanceStacks = prevS + 1;
      itemProcs.push('deaths_dance');
    }
    if (info.twinHarvest) {
      gained *= 2;
      itemProcs.push('twin_harvest');
    } else if (info.infinityEdgeCrit) {
      gained *= 2;
      itemProcs.push('infinity_edge');
    }
    if (info.dailyStreakIncremented) {
      gained += 5;
      itemProcs.push('daily_streak');
    }

    next.essence += gained;
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll(renderOpts);
    if (this.onChange) this.onChange(this.state);
    return { essenceGained: gained, bonusSouls: bonusSouls, itemProcs: itemProcs };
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
    next.essence += 5;
    next.itemState.lastFiddleThornmailDay = todayKey;
    this.state = ns.normalizeShopState(next);
    this.saveGuestState();
    this.renderAll();
    this.triggerItemProcEffects(['thornmail']);
  };

  ShopController.prototype.applyOfflineWispDrop = function applyOfflineWispDrop() {
    if (this.isAuthenticated()) return { total: 0, base: 0, ludens: 0 };
    var base = Math.random() < 0.5 ? 1 : 0;
    var ludens = this.hasEquipped('ludens_echo') && Math.random() < 0.4 ? 2 : 0;
    var total = base + ludens;
    if (total > 0) {
      var next = ns.normalizeShopState(this.state);
      next.essence += total;
      this.state = ns.normalizeShopState(next);
      this.saveGuestState();
      this.renderAll();
    }
    return { total: total, base: base, ludens: ludens };
  };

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

        // Elongated spectral aura (non-round)
        ctx.save();
        ctx.scale(1.9, 0.72);
        var aura = ctx.createRadialGradient(0, 0, 0, 0, 0, len * 0.85);
        aura.addColorStop(0, m.hue);
        aura.addColorStop(0.38, 'rgba(45, 226, 179, 0.45)');
        aura.addColorStop(1, 'rgba(45, 226, 179, 0)');
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sleek pointed spectral shard / wisp silhouette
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

        // Thin bright diamond core sliver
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

  ShopController.prototype.renderAll = function renderAll(opts) {
    var suppressOrbs = Boolean(opts && opts.suppressOrbs);
    var essence = this.state.essence;
    var delta = essence - (typeof this._lastEssence === 'number' ? this._lastEssence : essence);
    this._lastEssence = essence;

    if (this.navEssenceEl) this.navEssenceEl.textContent = String(essence);
    if (this.navEssenceEl && delta > 0) {
      if (ns.utils && ns.utils.restartCssAnimation) {
        ns.utils.restartCssAnimation(this.navEssenceEl, 'shop-essence-pulse', 460);
      }
      var reapOpen = typeof document !== 'undefined' && Boolean(document.querySelector('#reap-overlay:not(.hidden)'));
      if (!suppressOrbs && !reapOpen) this.spawnEssenceOrbs(delta);
      if (this.navBtn && typeof document !== 'undefined') {
        var gainEl = document.createElement('span');
        gainEl.className = 'shop-nav-gain';
        gainEl.textContent = '+' + delta;
        this.navBtn.appendChild(gainEl);
        (function (el) {
          setTimeout(function () {
            if (el && el.parentNode) el.parentNode.removeChild(el);
          }, 1150);
        })(gainEl);
      }
    }

    var canAffordUpgrade = false;
    if (this.state.equippedItems.length < ns.SHOP_MAX_EQUIPPED) {
      var pool = ns.SHOP_ITEMS || [];
      for (var i = 0; i < pool.length; i++) {
        if (this.state.ownedItems.indexOf(pool[i].id) === -1 && essence >= pool[i].cost) {
          canAffordUpgrade = true;
          break;
        }
      }
    }
    if (!this.state.unlockedSenna && essence >= ((ns.SENNA_SECRET_UNLOCK && ns.SENNA_SECRET_UNLOCK.cost) || 500)) {
      canAffordUpgrade = true;
    }
    if (this.navEssenceEl && this.navEssenceEl.classList) {
      this.navEssenceEl.classList.toggle('can-afford', canAffordUpgrade);
    }
    if (this.navBtn && this.navBtn.classList) {
      this.navBtn.classList.toggle('can-afford', canAffordUpgrade);
    }

    if (this.essenceValueEl) this.essenceValueEl.textContent = String(essence);
    this.renderLoadoutBar();
    this.renderBuildSummary();
    this.renderItemGrid();
    this.renderSecretSlot();
    this.renderAltarStrip();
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

  ShopController.prototype.renderBuildSummary = function renderBuildSummary() {
    if (!this.buildSummaryEl) return;
    var eq = this.state.equippedItems || [];
    if (!eq.length) {
      this.buildSummaryEl.innerHTML = '';
      this.buildSummaryEl.hidden = true;
      return;
    }
    var html = '';
    for (var i = 0; i < eq.length; i++) {
      var item = ns.getShopItemMeta(eq[i]);
      if (!item) continue;
      var label = item.shortStat;
      if (item.id === 'deaths_dance') {
        var curBucket = Math.floor(Date.now() / HOUR_MS);
        var stacks = this.state.itemState && this.state.itemState.deathsDanceHourBucket === curBucket
          ? Math.max(0, Math.floor(Number(this.state.itemState.deathsDanceStacks) || 0))
          : 0;
        label = '+' + (stacks * 0.1).toFixed(1) + '% Rare (' + stacks + 'h)';
      } else if (item.id === 'essence_reaver') {
        label = '+1 Ess (' + ((this.state.itemState && this.state.itemState.essenceReaverCount) || 0) + '/3)';
      } else if (item.id === 'seraphs_embrace') {
        label = '+1 Soul (' + ((this.state.itemState && this.state.itemState.seraphsCount) || 0) + '/7)';
      }
      html +=
        '<span class="shop-build-chip" style="--item-accent:' + ns.utils.escapeHtml(item.accent) + '">' +
        ns.utils.escapeHtml(label) +
        '</span>';
    }
    this.buildSummaryEl.innerHTML = html;
    this.buildSummaryEl.hidden = false;
  };

  function renderItemImg(item) {
    return (
      '<img class="shop-item-img" src="' + ns.utils.escapeHtml(item.icon) +
      '" alt="' + ns.utils.escapeHtml(item.name) + '" loading="lazy" />'
    );
  }

  ShopController.prototype.renderLoadoutBar = function renderLoadoutBar() {
    if (!this.loadoutBarEl) return;
    var html = '';
    for (var i = 0; i < 6; i++) {
      if (i < ns.SHOP_MAX_EQUIPPED) {
        var eqId = this.state.equippedItems[i];
        var item = eqId ? ns.getShopItemMeta(eqId) : null;
        if (item) {
          html +=
            '<div class="shop-slot is-filled" data-equipped-id="' + ns.utils.escapeHtml(item.id) + '" ' +
            'style="--item-accent:' + ns.utils.escapeHtml(item.accent) + '" title="' + ns.utils.escapeHtml(item.name) + ' \u2014 Sell from the shop below to free this slot">' +
            '<span class="shop-slot-icon">' + renderItemImg(item) + '</span>' +
            '<span class="shop-slot-name">' + ns.utils.escapeHtml(item.name) + '</span>' +
            '</div>';
        } else {
          html +=
            '<div class="shop-slot is-empty">' +
            '<span class="shop-slot-index">Slot ' + (i + 1) + '</span>' +
            '<span class="shop-slot-empty-lbl">Empty</span>' +
            '</div>';
        }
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
    this.loadoutBarEl.innerHTML = html;
  };

  ShopController.prototype.renderItemGrid = function renderItemGrid() {
    if (!this.itemGridEl) return;
    var items = ns.SHOP_ITEMS || [];
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var owned = this.state.ownedItems.indexOf(item.id) >= 0;
      var equipped = this.state.equippedItems.indexOf(item.id) >= 0;
      var canAfford = this.state.essence >= item.cost;
      var slotsFull = this.state.equippedItems.length >= ns.SHOP_MAX_EQUIPPED;

      var sellRefund = Math.floor(item.cost * 0.5);
      var isConfirmingSell = this.pendingSellId === item.id;
      var actionHtml = '';
      if (owned || equipped) {
        actionHtml =
          '<button type="button" class="shop-item-btn is-sell' + (isConfirmingSell ? ' is-confirming' : '') +
          '" data-shop-action="sell" data-item-id="' +
          ns.utils.escapeHtml(item.id) + '" title="' +
          (isConfirmingSell ? 'Click again to confirm selling' : 'Sell for 50% refund to free a slot') + '">' +
          (isConfirmingSell ? 'Confirm? +' + sellRefund : 'Sell +' + sellRefund) + '</button>';
      } else {
        actionHtml =
          '<button type="button" class="shop-item-btn is-buy" data-shop-action="buy" data-item-id="' +
          ns.utils.escapeHtml(item.id) + '"' + (canAfford && !slotsFull ? '' : ' disabled') + '>' +
          (slotsFull ? 'Slots Full' : 'Buy \u00B7 ' + item.cost) + '</button>';
      }

      html +=
        '<article class="shop-item-card' + (equipped ? ' is-equipped' : owned ? ' is-owned' : '') +
        '" data-item-card-id="' + ns.utils.escapeHtml(item.id) +
        '" style="--item-accent:' + ns.utils.escapeHtml(item.accent) + '">' +
        '<div class="shop-item-head">' +
        '<div class="shop-item-icon">' + renderItemImg(item) + '</div>' +
        '<div class="shop-item-meta">' +
        '<strong class="shop-item-name">' + ns.utils.escapeHtml(item.name) + '</strong>' +
        '<span class="shop-item-stat">' + ns.utils.escapeHtml(item.shortStat) + '</span>' +
        '</div>' +
        '</div>' +
        '<p class="shop-item-desc">' + ns.utils.escapeHtml(item.description) + '</p>' +
        '<div class="shop-item-foot">' +
        '<span class="shop-item-cost">' + (owned ? 'OWNED' : item.cost + ' Essence') + '</span>' +
        actionHtml +
        '</div>' +
        '</article>';
    }
    this.itemGridEl.innerHTML = html;
  };

  var ALTAR_PROC_LABELS = {
    essence_reaver: '+1 Ess',
    the_collector: '+3 Ess',
    thornmail: '+5 Ess',
    infinity_edge: '2x!',
    seraphs_embrace: '+1 Soul',
    deaths_dance: '+0.1%',
    ludens_echo: '+2 Ess',
    senna_absolution: '+1 Ess',
  };

  ShopController.prototype.triggerItemProcEffects = function triggerItemProcEffects(itemProcs) {
    if (!this.altarStripEl || !Array.isArray(itemProcs) || !itemProcs.length) return;
    var seen = {};
    for (var i = 0; i < itemProcs.length; i++) {
      var id = itemProcs[i];
      if (!id || seen[id]) continue;
      seen[id] = true;
      var text = ALTAR_PROC_LABELS[id];
      if (!text) continue;
      var slot = this.altarStripEl.querySelector('[data-altar-item-id="' + id + '"]');
      if (!slot) continue;
      if (ns.utils && ns.utils.restartCssAnimation) {
        ns.utils.restartCssAnimation(slot, 'altar-item-proc', 620);
      }
      var floater = document.createElement('span');
      floater.className = 'altar-proc-float';
      floater.textContent = text;
      slot.appendChild(floater);
      (function (el) {
        setTimeout(function () {
          if (el && el.parentNode) el.parentNode.removeChild(el);
        }, 1380);
      })(floater);
    }
  };

  ShopController.prototype.renderAltarStrip = function renderAltarStrip() {
    if (!this.altarStripEl) return;
    var html = '';
    for (var i = 0; i < ns.SHOP_MAX_EQUIPPED; i++) {
      var eqId = this.state.equippedItems[i];
      var item = eqId ? ns.getShopItemMeta(eqId) : null;
      if (item) {
        var stripProg = this.getLiveItemProgressLabel(item.id);
        var progHtml = stripProg ? '<em>' + ns.utils.escapeHtml(stripProg) + '</em>' : '';
        html +=
          '<span class="altar-loadout-slot is-filled" data-altar-item-id="' +
          ns.utils.escapeHtml(item.id) + '" style="--item-accent:' +
          ns.utils.escapeHtml(item.accent) + '">' +
          '<span class="altar-slot-frame">' + renderItemImg(item) + '</span>' +
          '<span class="altar-slot-tooltip" role="tooltip">' +
          '<strong>' + ns.utils.escapeHtml(item.name) + '</strong>' +
          '<span>' + ns.utils.escapeHtml(item.shortStat) + '</span>' +
          progHtml +
          '</span>' +
          '</span>';
      } else {
        html +=
          '<span class="altar-loadout-slot is-empty" title="Empty loadout slot \u2014 click to open Shop">+</span>';
      }
    }
    this.altarStripEl.innerHTML = html;
  };

  ns.ShopController = ShopController;
})((window.SoulHarvester = window.SoulHarvester || {}));
