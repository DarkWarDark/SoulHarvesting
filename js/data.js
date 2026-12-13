(function (ns) {
  'use strict';

  ns.RITUALS = [
    {
      id: 'lantern',
      name: 'Banish to Lantern',
      shortLabel: 'Lantern',
      tagline: 'Drag their soul in chains & seal it inside the lantern.',
      verdict: 'SEALED IN THE LANTERN',
      verdicts: [
        'SEALED IN THE LANTERN',
        'BOUND BEHIND EMERALD GLASS',
        'CLAIMED BY THE CHAIN WARDEN',
        'COLLECTED FOR ETERNITY',
        'DRAGGED INTO THE BLACK MIST',
      ],
      ritualNotes: [
        'Rattling spectral chains around their LP...',
        'Dragging their spirit into emerald glass...',
        'Reeling in another solo-queue passenger...',
        'Sealing their bad decisions inside the lantern...',
        'Harvesting spectral essence...',
      ],
      calmQuote: 'Their soul is locked behind emerald glass. They cannot int your next lobby.',
      calmQuotes: [
        'Their soul is locked behind emerald glass. They cannot int your next lobby.',
        'The lantern hums a little brighter tonight. Your mental is safe.',
        'Thresh approves of this collection. Shake off the loss and reset.',
        'Sealed tight in spectral iron — no more face-checking unwarded bushes for them.',
        'Another wisp for the lantern, another weight off your shoulders.',
        'Their chains are locked. Take a sip of water and forget that scoreboard.',
      ],
      accent: '#2de2b3',
      durationMs: 2800,
    },
    {
      id: 'shatter',
      name: 'Soul Shatter',
      shortLabel: 'Shatter',
      tagline: 'Bisect their spectral form with a crimson scythe arc.',
      verdict: 'SOUL SHATTERED',
      verdicts: [
        'SOUL SHATTERED',
        'CLEAVED INTO CRIMSON MIST',
        'REDUCED TO SPECTRAL SHARDS',
        'SEVERED FROM YOUR MATCH HISTORY',
        'OBLITERATED BY THE SCYTHE',
      ],
      ritualNotes: [
        'Drawing a crimson scythe arc through their KDA...',
        'Fracturing their spirit into glowing shards...',
        'Cleaving away every ounce of post-game tilt...',
        'Shattering their ego across the Shadow Isles...',
        'Harvesting spectral essence...',
      ],
      calmQuote: 'Reduced to harmless mist. Take a breath — the grey screen is over.',
      calmQuotes: [
        'Reduced to harmless mist. Take a breath — the grey screen is over.',
        'Clean bisect. Nothing left of that game except lessons and peace.',
        'Shattered into a dozen harmless sparks. Next lobby is a clean slate.',
        'The scythe took your rage with it. Unclench your jaw and breathe.',
        'Their 0/10 powerspike ends right here in crimson dust.',
        'One clean arc and the tilt is gone. You played what you could.',
      ],
      accent: '#ef4444',
      durationMs: 2600,
    },
    {
      id: 'iron_curse',
      name: 'Iron IV Curse',
      shortLabel: 'Iron IV',
      tagline: 'Stamp rusted demotion runes and sink their aura to the abyss.',
      verdict: 'CURSED: ETERNAL IRON IV',
      verdicts: [
        'CURSED: ETERNAL IRON IV',
        'DEMOTED TO THE ABYSS',
        'BRANDED WITH RUSTED RUNES',
        'CONDEMNED TO -100 LP',
        'SENT STRAIGHT TO IRON IV 0 LP',
      ],
      ritualNotes: [
        'Forging rusted Iron IV demotion runes...',
        'Draining 100 LP straight into the abyss...',
        'Auditing their minimap awareness... none found.',
        'Stamping eternal Iron IV onto their match history...',
        'Sinking their macro beneath the Black Mist...',
      ],
      calmQuote: 'The Shadow Isles have judged their macro. Queue with peace in your heart.',
      calmQuotes: [
        'The Shadow Isles have judged their macro. Queue with peace in your heart.',
        'Stamped in rusted iron. Their MMR is now between them and the abyss.',
        'Demotion runes sealed. Your LP will recover — their map awareness will not.',
        'Sent to Iron IV where cannon minions go unsmited in peace.',
        'The curse is cast. Laugh it off and let the next lobby treat you better.',
        'They earned every ounce of that rusted stamp. Breathe and move on.',
      ],
      accent: '#c86d3b',
      durationMs: 2700,
    },
    {
      id: 'perma_mute',
      name: 'Perma-Mute Seal',
      shortLabel: 'Perma-Mute',
      tagline: 'Bind their ? pings in iron shackles and void silence.',
      verdict: 'SILENCED FOR ETERNITY',
      verdicts: [
        'SILENCED FOR ETERNITY',
        '? PINGS PERMANENTLY REVOKED',
        'BOUND IN VOID SILENCE',
        'CHAT RESTRICTED BY THE MIST',
        'ALL-CHAT PRIVILEGES TERMINATED',
      ],
      ritualNotes: [
        'Shackling their ? ping key in void iron...',
        'Muting 47 backseat pings from across the map...',
        'Sealing their all-chat essays into the void...',
        'Clamping spectral jaws over their keyboard...',
        'Restoring blissful Rift silence...',
      ],
      calmQuote: 'Not a single ? ping remains. Enjoy the quiet.',
      calmQuotes: [
        'Not a single ? ping remains. Enjoy the quiet.',
        'Absolute silence. No more pings while they stare at their own grey screen.',
        'Their keyboard has been confiscated by the Shadow Isles. Rest your ears.',
        'All-chat essays deleted from existence. Peace returns to the Rift.',
        'Shackled in void quiet. Remember: /mute all is always free too.',
        'Not a peep left in the mist. Take a calm breath and enjoy the hush.',
      ],
      accent: '#38bdf8',
      durationMs: 2600,
    },
    {
      id: 'realm_of_death',
      name: 'Realm of Death',
      shortLabel: 'Death Realm',
      tagline: 'Drag them to Brazil inside Mordekaiser\u2019s forged iron Death Realm.',
      verdict: 'BANISHED TO THE DEATH REALM',
      verdicts: [
        'BANISHED TO THE DEATH REALM',
        'SENT ON A ONE-WAY TRIP TO BRAZIL',
        'CLAIM OF THE IRON REVENANT',
        'TRAPPED IN MORDEKAISER\u2019S ARENA',
        'FORGED INTO ETERNAL IRON',
      ],
      ritualNotes: [
        'Tearing open Mordekaiser\u2019s iron Death Realm...',
        'Booking a one-way ticket to Brazil...',
        'Dragging their spirit into the 1v1 iron arena...',
        'Nightfall slams down across the Rift...',
        'Binding their soul to the Iron Revenant...',
      ],
      calmQuote: 'They are trapped in the Death Realm for 7 seconds of pure peace. Breathe easy.',
      calmQuotes: [
        'They are trapped in the Death Realm for 7 seconds of pure peace. Breathe easy.',
        'Welcome to Brazil. Mordekaiser will handle them from here.',
        'The Iron Revenant sends his regards — and your tilt just vanished into ash.',
        'Seven seconds of uninterrupted peace while Nightfall does the talking.',
        'No QSS can save them from this one. Exhale and queue fresh.',
        'Iron stands eternal, and so does your recovered mental.',
      ],
      accent: '#769487',
      durationMs: 2900,
      special: true,
      utcWindow: {
        startHourUtc: 0,
        endHourUtc: 3,
      },
    },
  ];

  // Non-repeating shuffled deck per ritual & message slot so every reap feels fresh
  var _ritualCopyDecks = {};
  function drawFromDeck(deckKey, items, fallback) {
    if (!Array.isArray(items) || !items.length) return fallback || '';
    if (items.length === 1) return items[0];
    var state = _ritualCopyDecks[deckKey];
    if (!state) {
      state = { deck: [], last: null };
      _ritualCopyDecks[deckKey] = state;
    }
    if (!state.deck.length) {
      var copy = items.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      if (copy[copy.length - 1] === state.last) {
        var swap = copy[0];
        copy[0] = copy[copy.length - 1];
        copy[copy.length - 1] = swap;
      }
      state.deck = copy;
    }
    var picked = state.deck.pop();
    state.last = picked;
    return picked;
  }

  ns.pickRitualCopy = function pickRitualCopy(ritual) {
    if (!ritual) {
      return {
        ritualNote: 'Harvesting spectral essence...',
        verdict: 'SOUL CLAIMED',
        calmQuote: 'Take a breath — the mist has taken your tilt.',
      };
    }
    return {
      ritualNote: drawFromDeck(ritual.id + ':note', ritual.ritualNotes, 'Harvesting spectral essence...'),
      verdict: drawFromDeck(ritual.id + ':verdict', ritual.verdicts, ritual.verdict),
      calmQuote: drawFromDeck(ritual.id + ':calm', ritual.calmQuotes, ritual.calmQuote),
    };
  };

  ns.getRitualWindowState = function getRitualWindowState(ritual, nowMs) {
    if (!ritual || !ritual.utcWindow) {
      return { unlocked: true, remainingMs: 0, untilUnlockMs: 0 };
    }
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var now = new Date(ts);
    var startHour = ritual.utcWindow.startHourUtc;
    var endHour = ritual.utcWindow.endHourUtc;
    var todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), startHour, 0, 0, 0);
    var todayEnd = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), endHour, 0, 0, 0);

    if (ts >= todayStart && ts < todayEnd) {
      return {
        unlocked: true,
        remainingMs: Math.max(0, todayEnd - ts),
        untilUnlockMs: 0,
      };
    }

    var nextStart = ts < todayStart ? todayStart : todayStart + 24 * 60 * 60 * 1000;
    return {
      unlocked: false,
      remainingMs: 0,
      untilUnlockMs: Math.max(0, nextStart - ts),
    };
  };

  ns.OFFENSE_TAGS = [
    '0/10 Powerspike',
    'Pings ? 20x',
    'Never Rotates',
    'Stole Cannon',
    'FF@15 Merchant',
    'Blames Jungler',
    'First-Time Ranked',
    'AFK Under Tower',
  ];

  // Returns the canonical preset sin for public feeds/leaderboards, or '' for custom free-text
  ns.getPublicSin = function getPublicSin(raw) {
    if (!raw || typeof raw !== 'string') return '';
    var needle = raw.trim().toLowerCase();
    if (!needle) return '';
    for (var i = 0; i < ns.OFFENSE_TAGS.length; i++) {
      if (ns.OFFENSE_TAGS[i].toLowerCase() === needle) {
        return ns.OFFENSE_TAGS[i];
      }
    }
    return '';
  };

  ns.SAMPLE_TARGETS = [
    'xXMidOrFeedXx #NA1',
    'Yasuo010Spike #EUW',
    'TaxingYourCannon #KR',
    'FfAt15Enjoyer #NA1',
    'PingMissingOnly #EUNE',
  ];

  // Soul Shield: fixed anti-spam cooldown for re-reaping the exact same Riot ID
  ns.SOUL_SHIELD = {
    cooldownHours: 1,
    retentionDays: 90,
    hourlyReapLimit: 14,
    endpoint: '/api/souls',
  };

  // Daily Global Harvest Counter: resets every day at 03:00 UTC for all regions
  ns.DAILY_HARVEST = {
    resetHourUtc: 3,
    endpoint: '/api/daily',
  };

  // Ko-fi "Tribute to the Lantern" support config (single source of truth)
  ns.KOFI = {
    url: 'https://ko-fi.com/trefla',
    label: 'Feed the Lantern',
    calmPrompt: 'Saved your LP mental?',
    calmCta: 'Toss a coin to the Reap Master',
  };

  // Daily Leaderboard (Top 10 Harvesters & Top 5 Sins, resets at 03:00 UTC)
  ns.LEADERBOARD = {
    endpoint: '/api/leaderboard',
    maxWardenLen: 18,
    defaultWarden: 'Anonymous Warden',
  };

  // Profile & Reap-Graph ("who reaped whom") endpoint
  ns.REAP_GRAPH = {
    endpoint: '/api/reaps',
    retentionDays: 90,
    maxLocalEvents: 500,
  };

  // Reaper titles unlocked by outgoing souls harvested
  ns.REAPER_RANKS = [
    { min: 0, title: 'Wandering Wisp', tier: 'wisp' },
    { min: 1, title: 'Mist Initiate', tier: 'initiate' },
    { min: 3, title: 'Chain Warden', tier: 'warden' },
    { min: 7, title: 'Lantern Keeper', tier: 'keeper' },
    { min: 15, title: 'Shadow Reaper', tier: 'reaper' },
    { min: 30, title: 'Lord of the Black Mist', tier: 'lord' },
  ];

  ns.getReaperRank = function getReaperRank(reapedCount) {
    var count = Math.max(0, Number(reapedCount) || 0);
    var rank = ns.REAPER_RANKS[0];
    for (var i = 0; i < ns.REAPER_RANKS.length; i++) {
      if (count >= ns.REAPER_RANKS[i].min) {
        rank = ns.REAPER_RANKS[i];
      }
    }
    return rank;
  };

  // Canonical public link used in shareable receipts
  ns.SITE_URL = 'https://soulharvesting.pages.dev';

  // Server shards. `opgg` is the region slug used in OP.GG summoner URLs.
  ns.REGIONS = [
    { id: 'euw', label: 'EUW', opgg: 'euw' },
    { id: 'na', label: 'NA', opgg: 'na' },
    { id: 'eune', label: 'EUNE', opgg: 'eune' },
    { id: 'kr', label: 'KR', opgg: 'kr' },
    { id: 'br', label: 'BR', opgg: 'br' },
    { id: 'lan', label: 'LAN', opgg: 'lan' },
    { id: 'las', label: 'LAS', opgg: 'las' },
    { id: 'oce', label: 'OCE', opgg: 'oce' },
    { id: 'tr', label: 'TR', opgg: 'tr' },
    { id: 'jp', label: 'JP', opgg: 'jp' },
    { id: 'ru', label: 'RU', opgg: 'ru' },
  ];
  ns.DEFAULT_REGION = 'euw';

  ns.getRegion = function getRegion(id) {
    var key = String(id || '').toLowerCase();
    return (
      ns.REGIONS.find(function (r) {
        return r.id === key;
      }) || null
    );
  };

  // Shareable receipt one-liners. Tokens: {name} {crime} {ritual} {tilt} {region} {hours} {url}
  ns.RECEIPT_TEMPLATES = [
    '\u{1F56F}\uFE0F Sealed {name} ({region}) in the Soul Lantern for "{crime}". Tilt {tilt}/10 \u2192 0. Shielded {hours}h. {url}',
    '\u2620\uFE0F {name} ({region}) just got {ritual}\u2019d for "{crime}". My LP grieves, my soul is at peace. {url}',
    '\u{1F47B} Receipt: 1x soul of {name} ({region}), harvested via {ritual}. Crime: "{crime}". No refunds for {hours}h. {url}',
    '\u26D3\uFE0F Thresh has a new lantern roommate: {name} ({region}). Charges: "{crime}". {url}',
  ];
  ns.RECEIPT_NO_CRIME = 'crimes too heinous to type';

  ns.SHIELD_QUIPS = [
    'This spirit is already bound behind emerald glass. Even the Black Mist grants a brief respite.',
    'A spectral ward repels your scythe. The lantern will not gorge twice on the same soul.',
    'Banshee\u2019s Veil shatters in violet flame \u2014 this summoner\u2019s soul is already sealed in the Sanctum.',
    'Only an empty husk lingers here. Wait for the mist to thin before you drag them back.',
    'The chains rattle against iron glass. Let their spirit simmer until the 1-hour ward fades.',
    'The Shadow Isles keep stricter timers than your Flash. Their soul cannot be claimed again just yet.',
  ];

  ns.SELF_REAP_QUIPS = [
    'Nice try. Blame the jungler like everyone else.',
    'The Black Mist stares back. You cannot seal your own soul behind emerald glass.',
    'Even the Chain Warden refuses to collect your own LP. Take a breath and go next.',
    'Trying to banish yourself won\u2019t refund that rough lane phase. Queue fresh instead.',
    'A cracked mirror reflects only tilt. Save the lantern for someone who actually smited your cannon.',
    'Self-harvesting is forbidden in the Sanctum. Unclench your jaw and let the grey screen fade.',
  ];

  // Scalable Two-Stage Rare Encounter Pool:
  // Stage 1: fixed total rare chance (2% normally, 5% during 00:00-03:00 UTC Black Mist Surge)
  // Stage 2: weighted champion pool (add new Shadow Isles champions without inflating Stage 1)
  ns.ENCOUNTER_POOL = {
    baseChance: 0.02,
    surgeChance: 0.05,
    surgeStartHourUtc: 0,
    surgeEndHourUtc: 3,
    champions: [
      { id: 'kalista', weight: 100 },
      { id: 'karthus', weight: 100 },
      { id: 'viego', weight: 100 },
    ],
  };

  ns.isBlackMistSurgeActive = function isBlackMistSurgeActive(nowMs) {
    var pool = ns.ENCOUNTER_POOL || {};
    var start = typeof pool.surgeStartHourUtc === 'number' ? pool.surgeStartHourUtc : 0;
    var end = typeof pool.surgeEndHourUtc === 'number' ? pool.surgeEndHourUtc : 3;
    var hour = new Date(typeof nowMs === 'number' ? nowMs : Date.now()).getUTCHours();
    return hour >= start && hour < end;
  };

  ns.rollTwoStageEncounter = function rollTwoStageEncounter(opts) {
    var cfg = opts || {};
    var pool = ns.ENCOUNTER_POOL || { baseChance: 0.02, surgeChance: 0.05, champions: [] };
    var nowMs = typeof cfg.nowMs === 'number' ? cfg.nowMs : Date.now();
    var surge = typeof cfg.isSurge === 'boolean' ? cfg.isSurge : ns.isBlackMistSurgeActive(nowMs);
    var stage1Chance = surge ? (pool.surgeChance || 0.05) : (pool.baseChance || 0.02);

    if (!cfg.skipStage1 && Math.random() >= stage1Chance) {
      return null;
    }

    var allowViego = cfg.allowViego !== false;
    var list = (pool.champions || []).filter(function (entry) {
      if (!entry || !(entry.weight > 0)) return false;
      if (entry.id === 'viego' && !allowViego) return false;
      return true;
    });
    if (!list.length) return null;

    var totalWeight = 0;
    for (var i = 0; i < list.length; i++) {
      totalWeight += list[i].weight;
    }
    if (totalWeight <= 0) return null;

    var roll = Math.random() * totalWeight;
    for (var j = 0; j < list.length; j++) {
      roll -= list[j].weight;
      if (roll < 0) return list[j].id;
    }
    return list[list.length - 1].id;
  };

  // Rare boss intervention: Kalista's Fate's Call prevents reaping and grants 12h protection
  ns.KALISTA_EVENT = {
    chance: 0.01,
    protectionHours: 12,
    accent: '#17c3d1',
    durationMs: 3900,
    headline: 'Reaping prevented by Kalista',
    quips: [
      'The Black Spear answers its oath. Kalista yanked this spirit out of the lantern into spectral safety.',
      'Fate\u2019s Call echoes across the Black Mist \u2014 your scythe strikes empty air for 12 hours.',
      'An Oathsworn bond cannot be broken by tilt alone. Kalista pulled them beyond your reach.',
    ],
  };

  // Rare boss intervention: Karthus's Requiem detonates for a Multiple Harvest (+3 Souls)
  ns.KARTHUS_EVENT = {
    chance: 0.01,
    bonusSouls: 3,
    accent: '#16804a',
    durationMs: 5200,
    headline: 'MARKED BY REQUIEM',
    verdict: 'REQUIEM DETONATED +3 SOULS',
    ritualNotes: [
      'The Deathsinger channels Requiem across the Shadow Isles...',
      'A pillar of death-green light locks onto their soul...',
      'No Zhonya\u2019s, no Stopwatch \u2014 Requiem detonates for +3 Souls...',
    ],
    calmQuotes: [
      'The Deathsinger answered your tilt with a triple harvest (+3 Souls). Breathe easy.',
      'Requiem echoed across every lane. +3 Souls sealed into your lantern — queue fresh.',
      'Not even a Stopwatch could save them from Karthus. Take a slow breath and enjoy the silence.',
    ],
  };

  // Rare boss intervention: Viego's Sovereign's Domination — persistent Ruined King Mode until 14/14 or hour reset
  ns.VIEGO_EVENT = {
    doubleChance: 0.1,
    accent: '#0d6b54',
    accentDeep: '#020709',
    accentGlow: '#2fa889',
    durationMs: 6350,
    explosionDelayMs: 1850,
    headline: 'SOVEREIGN\u2019S DOMINATION',
    verdict: 'POSSESSED BY THE RUINED KING',
    echoBadge: 'RUINED ECHO \u2014 +2 SOULS DOUBLE HARVEST',
    signature: '\u2014 Viego, The Ruined King',
    echoQuotes: [
      'One soul was never enough. Twice claimed in the name of the Ruined King.',
      'The Black Mist takes what it is owed \u2014 and claims a second echo for the crown.',
      'Your tilt feeds the Ruination. Two souls sealed beneath my sovereign blade.',
      'All belongs to the Mist. Keep this double harvest with my regards.',
    ],
    ritualNotes: [
      'Black Mist threads streak inward from every edge of the Sanctum...',
      'The Harrowing converges into the center before detonating in Ruination...',
      'Sovereign\u2019s Domination awakens \u2014 10% Double Souls (+2) until 14/14...',
    ],
    calmQuotes: [
      'The Ruined King now rules your Sanctum. Every remaining harvest this hour has a 10% chance to count double (+2 Souls).',
      'Sovereign\u2019s Domination endures until 14/14 or the hour resets. No other champion dares intervene while Viego reigns.',
      'All bows before the Black Mist. Breathe easy \u2014 Viego\u2019s Ruined Echo empowers your remaining hourly reaps.',
    ],
  };

  ns.getTiltMeta = function getTiltMeta(level) {
    if (level <= 2) {
      return {
        level,
        label: 'Simmering',
        hint: 'One missed cannon away from snapping.',
        tier: 'low',
      };
    }
    if (level <= 4) {
      return {
        level,
        label: 'Annoyed',
        hint: 'Support just auto-attacked the wave again.',
        tier: 'low',
      };
    }
    if (level <= 6) {
      return {
        level,
        label: 'Tilted',
        hint: 'Pinged ? twelve times while dead.',
        tier: 'mid',
      };
    }
    if (level <= 8) {
      return {
        level,
        label: 'Feral',
        hint: 'Staring at a 45-second grey screen.',
        tier: 'high',
      };
    }
    return {
      level,
      label: 'Chat Restricted',
      hint: 'Maximum Shadow Isles fury. Harvest now.',
      tier: 'max',
    };
  };

  ns.getRitualIconSvg = function getRitualIconSvg(id, size) {
    var s = size || 18;
    switch (id) {
      case 'lantern':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>' +
          '</svg>'
        );
      case 'shatter':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="m12.5 17-.5-1-.5 1h1z"/>' +
          '<path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/>' +
          '<circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>' +
          '</svg>'
        );
      case 'iron_curse':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
          '<path d="M12 8v4"/><path d="M12 16h.01"/>' +
          '</svg>'
        );
      case 'perma_mute':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/>' +
          '<line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>' +
          '</svg>'
        );
      case 'realm_of_death':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M4 20 14 10"/>' +
          '<path d="m12 6 6 6"/>' +
          '<path d="M15 3 21 9 18 12 12 6Z"/>' +
          '<path d="M18 3v3"/><path d="M21 6h-3"/>' +
          '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3" stroke-opacity="0.55"/>' +
          '</svg>'
        );
      case 'karthus_requiem':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M12 2v20"/><path d="M5 12h14"/><circle cx="12" cy="12" r="5"/>' +
          '</svg>'
        );
      case 'viego_domination':
      case 'viego_echo':
        return (
          '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M12 3l2.2 6.8L20 6l-2.6 10.5H6.6L4 6l5.8 3.8L12 3z"/>' +
          '<path d="M6.5 20h11"/>' +
          '</svg>'
        );
      default:
        return '';
    }
  };

  ns.escapeHtml = function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
