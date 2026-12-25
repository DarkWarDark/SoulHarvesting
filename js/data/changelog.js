(function (ns) {
  'use strict';

  ns.CURRENT_PATCH_VERSION = '2.6.2';

  ns.PATCH_NOTES = [
    {
      version: '2.6.2',
      date: '2026-12-25',
      title: 'Sentinel Redeemer, Essence Rewards & Sanctum Polish',
      highlights: [
        'New Silver Achievement — Sentinel Redeemer: unlocked upon buying the first secret champion from the Shop.',
        'Achievement & Account Mist Essence Rewards: Bronze +1, Silver +2, Gold +3, Mythic +5 Essence per unlock — with automatic one-time retroactive credit for already-unlocked achievements.',
        'One-Time Account Bonuses: earn +5 Mist Essence for Discord sign-in (with a glowing BONUS ESSENCE cue on Sign In) and +5 Mist Essence for Riot ID verification.',
        'Added Weekly Leaderboard & Compendium Coming Soon teasers.',
        'Fixed profile badges jumping out and back in when switching Sanctum Account tabs, plus Senna & Fiddlesticks framing fixes and asset optimizations.',
        'Unified Soul Harvester branding across the app, PWA manifest, legal pages, and Discord embeds, and upgraded RPG/grind search & structured data.',
      ],
    },
    {
      version: '2.5.0',
      date: '2026-12-25',
      title: 'The Redeemer & Mist Essence Overhaul',
      highlights: [
        'Secret Sanctum Unlock (??? \u2014 500 Mist Essence): permanently unlock a hidden sentinel outside the 3 active item slots. Gain +1 bonus Mist Essence on every valid harvest during the second half of your hourly quota with a white-gold Absolution highlight.',
        'New Stage 2 Rare Encounter: once unlocked, the secret sentinel joins the rare encounter pool, awarding +1 bonus soul with a full laser-blast animation, voicelines, Absolution badge, and custom PNG receipt & Story Poster styling.',
        'Daily Streak Bonus: your first daily reap that increments your streak now grants +5 bonus Mist Essence (not doubled by Infinity Edge or Twin Harvest).',
        'Wisp Trials Economy: completed Wisp trials now have a default 50% chance to drop +1 Mist Essence, stacking cleanly with Luden\u2019s Echo (+2) for up to +3 per trial.',
        'Infinity Edge & Twin Harvest Rework: Infinity Edge buffed to 6%, and Twin Harvest (+1%) now doubles Mist Essence too \u2014 stacking additively for a 7% chance at 2x souls & Mist Essence (strictly capped at 2x).',
        'Shop Rebalance & Visual Polish: all Shop items increased by +5 Mist Essence (Essence Reaver stays 25), added exact 1:1 spectral shard particles flying from receipt cards to your Shop currency, and polished Skip/encounter audio handling.',
      ],
    },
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
