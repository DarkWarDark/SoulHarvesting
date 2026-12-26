(function (ns) {
  'use strict';

  // O(1) index of all items from ns.SHOP_ITEMS (loaded from js/core/data.js).
  var itemById = Object.create(null);
  var items = Array.isArray(ns.SHOP_ITEMS) ? ns.SHOP_ITEMS : [];
  for (var i = 0; i < items.length; i++) {
    if (items[i] && items[i].id) itemById[items[i].id] = items[i];
  }
  ns.SHOP_ITEM_BY_ID = itemById;

  // Replace linear scan in data.js with O(1) map lookup.
  ns.getShopItemMeta = function getShopItemMeta(id) {
    return (id && itemById[id]) || null;
  };

  // Single registry of item-specific metadata & hook parameters keyed by item ID.
  ns.ITEM_HANDLERS = {
    cull: { id: 'cull', hooks: ['reap'] },
    essence_reaver: { id: 'essence_reaver', hooks: ['reap'] },
    phantom_dancer: {
      id: 'phantom_dancer',
      hooks: ['wisp'],
      wispDelayMult: 0.75,
      wispCooldownReductionMs: 10000,
      procOnWispSpawn: true,
    },
    ludens_echo: {
      id: 'ludens_echo',
      hooks: ['wisp'],
      wispRewardKey: 'ludens',
      wispProcId: 'ludens_echo',
      formatWispReward: function (amount) { return "Luden's Echo (+" + amount + ')'; },
    },
    the_collector: { id: 'the_collector', hooks: ['reap'] },
    thornmail: { id: 'thornmail', hooks: ['encounter'] },
    ardent_censer: {
      id: 'ardent_censer',
      hooks: ['wisp'],
      wispIntervalBonusMs: ns.ARDENT_CENSER_INTERVAL_MS || 15000,
      wispFlightBonusMs: ns.ARDENT_CENSER_LIFETIME_MS || 2000,
      spawnsExtraWisp: true,
      wispRewardKey: 'ardent',
      wispProcId: 'ardent_censer',
      formatWispReward: function (amount) { return 'Ardent Censer (+' + amount + ')'; },
    },
    deaths_dance: { id: 'deaths_dance', hooks: ['reap', 'rare'] },
    frozen_heart: {
      id: 'frozen_heart',
      hooks: ['wisp', 'rare'],
      wispRequiredBonus: 1,
      wispRewardKey: 'frozenHeart',
      wispProcId: 'frozen_heart_wisp',
      formatWispReward: function (amount) { return 'Frozen Heart (+' + amount + ' & +1.5% Rare next)'; },
    },
    shadowflame: { id: 'shadowflame', hooks: ['reap', 'crit', 'surge'] },
    seraphs_embrace: { id: 'seraphs_embrace', hooks: ['reap'] },
    sunfire_cape: { id: 'sunfire_cape', hooks: ['passive'] },
    trinity_force: { id: 'trinity_force', hooks: ['reap', 'combo'] },
    experimental_hexplate: { id: 'experimental_hexplate', hooks: ['reap', 'crit', 'rare'] },
    muramana: { id: 'muramana', hooks: ['reap', 'crit', 'rare'] },
    sundered_sky: { id: 'sundered_sky', hooks: ['reap', 'crit', 'rare'] },
    infinity_edge: { id: 'infinity_edge', hooks: ['crit'] },
    rabadons_deathcap: { id: 'rabadons_deathcap', hooks: ['quota'] },
    hubris: { id: 'hubris', hooks: ['reap', 'crit', 'encounter'] },
    zhonyas_hourglass: { id: 'zhonyas_hourglass', hooks: ['streak', 'relic'] },
  };

  ns.WISP_REWARD_ITEM_IDS = ['ardent_censer', 'ludens_echo', 'frozen_heart'];

  ns.getItemHandler = function getItemHandler(id) {
    return (id && ns.ITEM_HANDLERS[id]) || null;
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
