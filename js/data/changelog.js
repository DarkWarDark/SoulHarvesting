(function (ns) {
  'use strict';

  ns.CURRENT_PATCH_VERSION = '2.4.0';

  ns.PATCH_NOTES = [
    {
      version: '2.4.0',
      date: '2026-12-25',
      title: 'The Sanctum Armory & Mist Essence',
      highlights: [
        'New Mist Essence currency: earn +1 Mist Essence on every valid soul harvest without touching your Soul count or Daily Board scores.',
        '9-Item League-Style Shop: buy and equip Essence Reaver, The Collector, Luden\u2019s Echo (40%), Thornmail (random champion encounters only), Phantom Dancer, Infinity Edge, Rabadon\u2019s Deathcap, Death\u2019s Dance (+0.1%/reap), and Seraph\u2019s Embrace.',
        '3 Active Slots + Coming Soon Slots 4\u20136: purchased items auto-equip into the next open slot; sell any item for a 50% refund (2-click confirm) to free a slot.',
        'Live stack & cycle counters on equipped items plus detailed Mist Essence bonus breakdowns on every post-reap card.',
        'Achievements rebalance: trimmed minor Bronze/Silver bonuses and granted +0.1% rare champion encounter chance to each Mythic achievement (+0.3% total).',
      ],
    },
    {
      version: '2.3.0',
      date: '2026-12-24',
      title: 'Snappier Rituals & Universal Skip',
      highlights: [
        'Tightened standard reap animations to 1.5s\u20132.0s with GPU-safe transforms and full-screen ritual immersion.',
        'Added the universal Skip button (plus Space/Escape) and an unlockable auto-skip split button after your first reap.',
        'First-time undiscovered champion encounters play out unskippably once before unlocking Skip on repeat encounters.',
      ],
    },
  ];
})((window.SoulHarvester = window.SoulHarvester || {}));
