(function (ns) {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;
  var HOUR_MS = 60 * 60 * 1000;

  ns.ASSET_VERSION = '20261213v2';
  ns.LANTERN_POKE_TRIGGER = 23;

  ns.RITUALS = [
    {
      id: 'lantern',
      name: 'Banish to Lantern',
      shortLabel: 'Lantern',
      tagline: 'Drag their soul in chains & seal it inside the lantern.',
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
      calmQuotes: [
        'Their soul is locked behind emerald glass. They cannot int your next lobby.',
        'The lantern hums a little brighter tonight. Your mental is safe.',
        'Thresh approves of this collection. Shake off the loss and reset.',
        'Sealed tight in spectral iron — no more face-checking unwarded bushes for them.',
        'Another wisp for the lantern, another weight off your shoulders.',
        'Their chains are locked. Take a sip of water and forget that scoreboard.',
      ],
      accent: '#2de2b3',
      durationMs: 1850,
    },
    {
      id: 'shatter',
      name: 'Soul Shatter',
      shortLabel: 'Shatter',
      tagline: 'Bisect their spectral form with a crimson scythe arc.',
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
      calmQuotes: [
        'Reduced to harmless mist. Take a breath — the grey screen is over.',
        'Clean bisect. Nothing left of that game except lessons and peace.',
        'Shattered into a dozen harmless sparks. Next lobby is a clean slate.',
        'The scythe took your rage with it. Unclench your jaw and breathe.',
        'Their 0/10 powerspike ends right here in crimson dust.',
        'One clean arc and the tilt is gone. You played what you could.',
      ],
      accent: '#ef4444',
      durationMs: 1650,
    },
    {
      id: 'iron_curse',
      name: 'Iron IV Curse',
      shortLabel: 'Iron IV',
      tagline: 'Stamp rusted demotion runes and sink their aura to the abyss.',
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
      calmQuotes: [
        'The Shadow Isles have judged their macro. Queue with peace in your heart.',
        'Stamped in rusted iron. Their MMR is now between them and the abyss.',
        'Demotion runes sealed. Your LP will recover — their map awareness will not.',
        'Sent to Iron IV where cannon minions go unsmited in peace.',
        'The curse is cast. Laugh it off and let the next lobby treat you better.',
        'They earned every ounce of that rusted stamp. Breathe and move on.',
      ],
      accent: '#c86d3b',
      durationMs: 1750,
    },
    {
      id: 'perma_mute',
      name: 'Perma-Mute Seal',
      shortLabel: 'Perma-Mute',
      tagline: 'Bind their ? pings in iron shackles and void silence.',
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
      calmQuotes: [
        'Not a single ? ping remains. Enjoy the quiet.',
        'Absolute silence. No more pings while they stare at their own grey screen.',
        'Their keyboard has been confiscated by the Shadow Isles. Rest your ears.',
        'All-chat essays deleted from existence. Peace returns to the Rift.',
        'Shackled in void quiet. Remember: /mute all is always free too.',
        'Not a peep left in the mist. Take a calm breath and enjoy the hush.',
      ],
      accent: '#38bdf8',
      durationMs: 1650,
    },
    {
      id: 'realm_of_death',
      name: 'Realm of Death',
      shortLabel: 'Death Realm',
      tagline: 'Drag them to Brazil inside Mordekaiser\u2019s forged iron Death Realm.',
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
      calmQuotes: [
        'They are trapped in the Death Realm for 7 seconds of pure peace. Breathe easy.',
        'Welcome to Brazil. Mordekaiser will handle them from here.',
        'The Iron Revenant sends his regards — and your tilt just vanished into ash.',
        'Seven seconds of uninterrupted peace while Nightfall does the talking.',
        'No QSS can save them from this one. Exhale and queue fresh.',
        'Iron stands eternal, and so does your recovered mental.',
      ],
      accent: '#769487',
      durationMs: 1950,
      special: true,
      utcWindow: { startHourUtc: 20, endHourUtc: 24 },
    },
  ];

  // Ensure default singular verdict/calmQuote aliases stay available without duplicating strings
  for (var ri = 0; ri < ns.RITUALS.length; ri++) {
    ns.RITUALS[ri].verdict = ns.RITUALS[ri].verdicts[0];
    ns.RITUALS[ri].calmQuote = ns.RITUALS[ri].calmQuotes[0];
  }

  var _ritualCopyDecks = {};
  function drawRitualDeck(key, items, fallback) {
    if (!Array.isArray(items) || !items.length) return fallback || '';
    if (!_ritualCopyDecks[key]) {
      _ritualCopyDecks[key] = ns.utils.createShuffledDeck(items);
    }
    return _ritualCopyDecks[key].next(fallback);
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
      ritualNote: drawRitualDeck(ritual.id + ':note', ritual.ritualNotes, 'Harvesting spectral essence...'),
      verdict: drawRitualDeck(ritual.id + ':verdict', ritual.verdicts, ritual.verdict),
      calmQuote: drawRitualDeck(ritual.id + ':calm', ritual.calmQuotes, ritual.calmQuote),
    };
  };

  /** Evaluates a UTC hour window [startHour, endHour), supporting midnight-crossing ranges. */
  ns.getRitualWindowState = function getRitualWindowState(ritual, nowMs) {
    if (!ritual || !ritual.utcWindow) {
      return { unlocked: true, remainingMs: 0, untilUnlockMs: 0 };
    }
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var now = new Date(ts);
    var startHour = ritual.utcWindow.startHourUtc;
    var endHour = ritual.utcWindow.endHourUtc;
    var dayMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0);
    var startTs = dayMidnight + startHour * HOUR_MS;
    var endTs = dayMidnight + endHour * HOUR_MS;

    if (startHour < endHour) {
      if (ts >= startTs && ts < endTs) {
        return { unlocked: true, remainingMs: Math.max(0, endTs - ts), untilUnlockMs: 0 };
      }
      var nextStart = ts < startTs ? startTs : startTs + DAY_MS;
      return { unlocked: false, remainingMs: 0, untilUnlockMs: Math.max(0, nextStart - ts) };
    }

    // Midnight-crossing window (e.g. 22:00 - 02:00 UTC)
    if (ts >= startTs) {
      return { unlocked: true, remainingMs: Math.max(0, endTs + DAY_MS - ts), untilUnlockMs: 0 };
    }
    if (ts < endTs) {
      return { unlocked: true, remainingMs: Math.max(0, endTs - ts), untilUnlockMs: 0 };
    }
    return { unlocked: false, remainingMs: 0, untilUnlockMs: Math.max(0, startTs - ts) };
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

  ns.getPublicSin = function getPublicSin(raw) {
    if (!raw || typeof raw !== 'string') return '';
    var needle = raw.trim().toLowerCase();
    for (var i = 0; i < ns.OFFENSE_TAGS.length; i++) {
      if (ns.OFFENSE_TAGS[i].toLowerCase() === needle) return ns.OFFENSE_TAGS[i];
    }
    return '';
  };

  ns.SAMPLE_TARGETS = [
    'xXMidOrFeedXx #NA1',
    'Yasuo010Spike #EUW',
    'TaxingYourCannon #KR',
    'FfAt15Enjoyer #NA1',
    'PingMissingOnly #EUNE',
    'NoFlashNoGank #EUW',
    'YuumiTopMain #NA1',
    'JungleDiff420 #EUW',
    'FlashInPlace #KR',
    'SoloBaronAt20 #NA1',
    'FirstTimeAzir #EUNE',
    'SupportTookKill #OCE',
    'PermaSplitGaren #EUW',
    'SmiteCanonMinion #KR',
    'BackseatCoach #NA1',
    '0CS10Deaths #BR1',
    'WardlessInRiver #LAN',
    'TypingNotPlaying #EUW',
  ];

  ns.SOUL_SHIELD = {
    cooldownHours: 1,
    retentionDays: 90,
    hourlyReapLimit: 14,
    endpoint: '/api/souls',
  };

  ns.DAILY_HARVEST = {
    resetHourUtc: 0,
    endpoint: '/api/daily',
  };

  ns.KOFI = {
    url: 'https://ko-fi.com/trefla',
    label: 'Feed the Lantern',
    calmPrompt: 'Saved your LP mental?',
    calmCta: 'Toss a coin to the Reap Master',
  };

  ns.LEADERBOARD = {
    endpoint: '/api/leaderboard',
    maxWardenLen: 18,
    defaultWarden: 'Anonymous Warden',
  };

  ns.REAP_GRAPH = {
    endpoint: '/api/reaps',
    retentionDays: 90,
    maxLocalEvents: 500,
  };

  ns.REAPER_RANKS = [
    { min: 0, title: 'Wandering Wisp', tier: 'wisp' },
    { min: 10, title: 'Mist Initiate', tier: 'initiate' },
    { min: 50, title: 'Chain Warden', tier: 'warden' },
    { min: 100, title: 'Lantern Keeper', tier: 'keeper' },
    { min: 250, title: 'Shadow Reaper', tier: 'reaper' },
    { min: 500, title: 'Lord of the Black Mist', tier: 'lord' },
  ];

  ns.getReaperRank = function getReaperRank(reapedCount) {
    var count = Math.max(0, Number(reapedCount) || 0);
    var rank = ns.REAPER_RANKS[0];
    for (var i = 0; i < ns.REAPER_RANKS.length; i++) {
      if (count >= ns.REAPER_RANKS[i].min) rank = ns.REAPER_RANKS[i];
    }
    return rank;
  };

  ns.SITE_URL = 'https://soulharvester.org';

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
    for (var i = 0; i < ns.REGIONS.length; i++) {
      if (ns.REGIONS[i].id === key) return ns.REGIONS[i];
    }
    return null;
  };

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

  // Scalable Two-Stage Rare Encounter Pool
  ns.ENCOUNTER_POOL = {
    baseChance: 0.02,
    surgeChance: 0.05,
    surgeStartHourUtc: 20,
    surgeEndHourUtc: 24,
    champions: [
      { id: 'kalista', weight: 100 },
      { id: 'karthus', weight: 100 },
      { id: 'viego', weight: 100 },
      { id: 'senna', weight: 100, requiresUnlock: true },
    ],
  };

  ns.isBlackMistSurgeActive = function isBlackMistSurgeActive(nowMs) {
    var pool = ns.ENCOUNTER_POOL || {};
    var start = typeof pool.surgeStartHourUtc === 'number' ? pool.surgeStartHourUtc : 20;
    var end = typeof pool.surgeEndHourUtc === 'number' ? pool.surgeEndHourUtc : 24;
    var hour = new Date(typeof nowMs === 'number' ? nowMs : Date.now()).getUTCHours();
    return start < end ? hour >= start && hour < end : hour >= start || hour < end;
  };

  ns.rollTwoStageEncounter = function rollTwoStageEncounter(opts) {
    var cfg = opts || {};
    var pool = ns.ENCOUNTER_POOL || { baseChance: 0.02, surgeChance: 0.05, champions: [] };
    var nowMs = typeof cfg.nowMs === 'number' ? cfg.nowMs : Date.now();
    var surge = typeof cfg.isSurge === 'boolean' ? cfg.isSurge : ns.isBlackMistSurgeActive(nowMs);
    var baseStage1 = surge ? pool.surgeChance || 0.05 : pool.baseChance || 0.02;
    var stage1Chance = Math.min(0.5, Math.max(0, baseStage1 + (Number(cfg.rareChanceBonus) || 0)));

    if (!cfg.skipStage1 && Math.random() >= stage1Chance) return null;

    var allowViego = cfg.allowViego !== false;
    var allowSenna = Boolean(cfg.allowSenna);
    var eligible = (pool.champions || []).filter(function (entry) {
      return (
        entry &&
        entry.weight > 0 &&
        (allowViego || entry.id !== 'viego') &&
        (allowSenna || entry.id !== 'senna')
      );
    });
    var picked = ns.utils.pickWeighted(eligible);
    return picked ? picked.id : null;
  };

  ns.KALISTA_EVENT = {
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

  ns.KARTHUS_EVENT = {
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

  ns.KINDRED_EVENT = {
    accent: '#f8fafc',
    accentBlue: '#38bdf8',
    accentBlueBright: '#7dd3fc',
    durationMs: 4500,
    chances: {
      normal: 0.005,      // 0.5% independent wildcard roll on standard reaps
      bossHijack: 0.08,   // 8% separate hijack roll when Karthus, Kalista, or Viego is rolled
      viegoActive: 0.01,  // 1.0% separate roll per reap during Viego Ruined King Mode (ends it!)
    },
    interruptDelayMs: {
      karthus: 1450,
      kalista: 1400,
      viego: 2450,
      normal: 900,
    },
    headline: 'LAMB\u2019S RESPITE',
    verdict: 'DENIED BY KINDRED (+0 SOULS)',
    ritualNotes: [
      'A pale arrow pierces the Black Mist \u2014 Lamb\u2019s Respite overrides the harvest...',
      'Never one without the other \u2014 Kindred assimilates the altar in white and azure flame...',
      'Not today. Lamb\u2019s Respite halts the reaping and spares the soul...',
    ],
    quips: [
      'Tomorrow is a hope, never a promise. Lamb\u2019s Respite denied this harvest (+0 Souls).',
      'All things must meet this man \u2014 just not today. Your scythe met spectral white.',
      'Wolf wanted the chase, Lamb chose mercy. No soul was taken, yet the hour still ticked.',
      'Even the Shadow Isles pause when Lamb draws her bow. +0 Souls claimed.',
    ],
    quipsByInterrupted: {
      karthus: [
        'The Deathsinger\u2019s chorus was cut short mid-note. Lamb\u2019s Respite silenced Requiem \u2014 +3 Souls denied.',
        'Wolf liked the melody, Lamb ended the song. Karthus\u2019s triple harvest vanished into pale mist.',
        'Not even Requiem can pierce Lamb\u2019s Respite. Your +3 Souls turned to +0 in a single arrow.',
        'The singer mistook melody for substance. Kindred sniped Karthus and spared the target.',
      ],
      kalista: [
        'Lamb\u2019s arrow severed the Black Spear mid-flight. Kalista\u2019s 12h Oathsworn ward shattered into nothing.',
        'No spear, no pact, no shield. Kindred cancelled Kalista\u2019s save \u2014 leaving the target unwarded (+0 Souls).',
        'Even an Oathsworn bond yields to Death itself. Kalista was banished before her 12h ward could lock.',
        'Kalista tried to yank them to safety; Kindred denied you both. No soul claimed, no 12h protection granted.',
      ],
      viego: [
        'A single pale arrow dethroned the Ruined King. Sovereign\u2019s Domination has been snuffed out.',
        'The Black Mist recoiled from Lamb\u2019s bow. Viego\u2019s Ruined King Mode ended on the spot (+0 Souls).',
        'Not even a king can outrun Death. Kindred bypassed Viego\u2019s dominion and stripped the crown.',
        'Ruination halted mid-breath. Kindred banished Viego and left your lantern empty (+0 Souls).',
      ],
      normal: [
        'Tomorrow is a hope, never a promise. Lamb\u2019s Respite stepped in and spared this soul (+0 Souls).',
        'Wolf wanted the chase, Lamb chose mercy. No soul was taken, yet your hourly quota still ticked.',
        'All things must meet Death \u2014 just not today. Your ritual dissolved into spectral white and blue.',
        'Even the Chain Warden\u2019s altar pauses when Lamb draws her bow. +0 Souls harvested.',
      ],
    },
    deniedLabels: {
      karthus: 'KARTHUS DENIED \u2014 REQUIEM (+3 SOULS) CANCELLED',
      kalista: 'KALISTA DENIED \u2014 12H OATHSWORN WARD SHATTERED',
      viego: 'VIEGO DENIED \u2014 RUINED KING MODE ENDED',
      normal: 'LAMB\u2019S RESPITE \u2014 HARVEST DENIED (+0 SOULS)',
    },
  };

  ns.pickKindredQuip = function pickKindredQuip(interrupted) {
    var mode = interrupted === 'karthus' || interrupted === 'kalista' || interrupted === 'viego' ? interrupted : 'normal';
    var byMode = ns.KINDRED_EVENT && ns.KINDRED_EVENT.quipsByInterrupted;
    var pool = (byMode && byMode[mode]) || (ns.KINDRED_EVENT && ns.KINDRED_EVENT.quips) || [];
    return drawRitualDeck('kindred_quip:' + mode, pool, 'Lamb\u2019s Respite denied this harvest (+0 Souls).');
  };

  ns.rollKindredIntervention = function rollKindredIntervention(opts) {
    var cfg = opts || {};
    var c = (ns.KINDRED_EVENT && ns.KINDRED_EVENT.chances) || { normal: 0.005, bossHijack: 0.08, viegoActive: 0.01 };
    var chance;
    if (cfg.viegoActive) {
      chance = c.viegoActive;
    } else if (cfg.encounter === 'karthus' || cfg.encounter === 'kalista' || cfg.encounter === 'viego') {
      chance = c.bossHijack;
    } else {
      chance = c.normal;
    }
    if (Math.random() < chance) {
      return {
        triggered: true,
        interrupted: cfg.viegoActive ? 'viego' : cfg.encounter || 'normal',
        chance: chance,
      };
    }
    return { triggered: false, interrupted: null, chance: chance };
  };

  ns.SENNA_SECRET_UNLOCK = {
    id: 'senna_unlock',
    name: 'Senna',
    title: 'The Redeemer',
    cost: 500,
    accent: '#c89b3c',
    image: './img/champions/senna-cutout.png?v=' + ns.ASSET_VERSION,
    hint: 'A white-gold sentinel waits in the mist \u2014 500 Mist Essence',
  };

  ns.SENNA_EVENT = {
    bonusSouls: 1,
    accent: '#c89b3c',
    accentLight: '#ede3cc',
    accentDark: '#08090c',
    durationMs: 3800,
    headline: 'ABSOLUTION',
    verdict: 'ABSOLVED BY SENNA (+1 BONUS SOUL)',
    ritualNotes: [
      'A beam of white-gold relic light parts the Black Mist...',
      'Senna steps from the shadow with Relic Cannon raised...',
      'Absolution fires \u2014 +1 Bonus Soul sealed in white-gold...',
    ],
    calmQuotes: [
      'The mist doesn\u2019t own you anymore. Senna granted Absolution (+1 Bonus Soul).',
      'White-gold light pierced the tilt. Breathe easy \u2014 +1 Bonus Soul claimed.',
      'Even in the deepest shadow, the Redeemer finds a way through. Queue fresh.',
    ],
  };

  ns.FIDDLESTICKS_EVENT = {
    accent: '#dc2626',
    durationMs: 25000,
    clicksToBanish: 3,
    windowStartMin: 213, // 03:33 local time
    windowEndMin: 284,   // 04:44 local time
    storageKeyPrefix: 'sh_fiddle_ambush_',
    compendiumKey: 'sh_fiddle_compendium_v1',
    achievementKey: 'sh_fiddle_achievement_v1',
    sessionStampKey: 'sh_fiddle_terrified_session_v1',
    whispers: [
      'I\u2019m coming to help... Where are you? I can\u2019t see you...',
      'See? It\u2019s just a scarecrow... [03:33]',
      'I CAN\u2019T SEE YOU... open the lantern...',
      'Don\u2019t look behind the glass. It\u2019s only crows.',
      'Help me... please... something is mimicking my voice...',
    ],
  };

  ns.isWitchingHour = function isWitchingHour(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date(dateObj || Date.now());
    var mins = d.getHours() * 60 + d.getMinutes();
    return mins >= ns.FIDDLESTICKS_EVENT.windowStartMin && mins <= ns.FIDDLESTICKS_EVENT.windowEndMin;
  };

  ns.getFiddlesticksNightKey = function getFiddlesticksNightKey(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date(dateObj || Date.now());
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return ns.FIDDLESTICKS_EVENT.storageKeyPrefix + y + '-' + m + '-' + day;
  };

  ns.getFiddlesticksStepDelta = function getFiddlesticksStepDelta(activeSeconds, isUnlocked) {
    var sec = Math.max(0, Math.floor(Number(activeSeconds) || 0));
    if (sec <= 0) return 0;
    if (isUnlocked) return 0.0025;
    if (sec <= 30) return 0;
    if (sec <= 50) return 0.005;
    if (sec <= 110) return 0.004;
    if (sec <= 120) return 0.012;
    return 0.0022;
  };

  ns.advanceFiddlesticksState = function advanceFiddlesticksState(prevState, isUnlocked) {
    var prev = prevState && typeof prevState === 'object' ? prevState : { activeSeconds: 0, currentChance: 0 };
    var nextSec = Math.max(0, Math.floor(Number(prev.activeSeconds) || 0)) + 1;
    var delta = ns.getFiddlesticksStepDelta(nextSec, Boolean(isUnlocked));
    var canRoll = Boolean(isUnlocked) ? nextSec >= 1 : nextSec > 30;
    var nextChance = canRoll
      ? Math.min(1, Number((Math.max(0, Number(prev.currentChance) || 0) + delta).toFixed(6)))
      : 0;
    return {
      activeSeconds: nextSec,
      currentChance: nextChance,
      delta: delta,
      canRoll: canRoll,
    };
  };

  ns.DISCOVERED_CHAMPIONS_KEY = 'soul_harvester_discovered_champions_v1';

  ns.getLocalDiscoveredChampions = function getLocalDiscoveredChampions() {
    var map = {};
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.getJson === 'function') {
      var stored = ns.utils.storage.getJson(ns.DISCOVERED_CHAMPIONS_KEY, {});
      if (Array.isArray(stored)) {
        for (var i = 0; i < stored.length; i++) {
          if (stored[i]) map[String(stored[i]).toLowerCase()] = true;
        }
      } else if (stored && typeof stored === 'object') {
        var keys = Object.keys(stored);
        for (var j = 0; j < keys.length; j++) {
          if (stored[keys[j]]) map[String(keys[j]).toLowerCase()] = true;
        }
      }
    }
    if (ns.isFiddlesticksLocalUnlocked && ns.isFiddlesticksLocalUnlocked()) {
      map.fiddlesticks = true;
    }
    return map;
  };

  ns.isChampionDiscovered = function isChampionDiscovered(championId, profile) {
    var id = String(championId || '').trim().toLowerCase();
    if (!id) return true;

    if (profile && typeof profile === 'object') {
      var dc = profile.discoveredChampions;
      if (Array.isArray(dc)) {
        for (var i = 0; i < dc.length; i++) {
          if (String(dc[i]).toLowerCase() === id) return true;
        }
      } else if (dc && typeof dc === 'object' && dc[id]) {
        return true;
      }
      if (id !== 'senna' && profile.bonuses && profile.bonuses.compendium && profile.bonuses.compendium[id]) {
        return true;
      }
      var champs = Array.isArray(ns.COMPENDIUM_CHAMPIONS) ? ns.COMPENDIUM_CHAMPIONS : [];
      for (var c = 0; c < champs.length; c++) {
        var entry = champs[c];
        if (!entry || entry.id !== id) continue;
        if (entry.achievementId && profile.achievements && profile.achievements[entry.achievementId]) return true;
        if (entry.statFlag && profile.stats && profile.stats[entry.statFlag]) return true;
        break;
      }
    }

    var local = ns.getLocalDiscoveredChampions();
    return Boolean(local[id]);
  };

  ns.markChampionDiscovered = function markChampionDiscovered(championId, profile) {
    var id = String(championId || '').trim().toLowerCase();
    if (!id) return;

    var local = ns.getLocalDiscoveredChampions();
    local[id] = true;
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.setJson === 'function') {
      ns.utils.storage.setJson(ns.DISCOVERED_CHAMPIONS_KEY, local);
    }
    if (id === 'fiddlesticks' && ns.markFiddlesticksLocalUnlocked) {
      ns.markFiddlesticksLocalUnlocked();
    }
    if (profile && typeof profile === 'object') {
      if (Array.isArray(profile.discoveredChampions)) {
        if (profile.discoveredChampions.indexOf(id) === -1) {
          profile.discoveredChampions.push(id);
        }
      } else {
        if (!profile.discoveredChampions || typeof profile.discoveredChampions !== 'object') {
          profile.discoveredChampions = {};
        }
        profile.discoveredChampions[id] = true;
      }
    }
  };

  ns.isFiddlesticksLocalUnlocked = function isFiddlesticksLocalUnlocked() {
    if (!ns.utils || !ns.utils.storage) return false;
    return ns.utils.storage.get(ns.FIDDLESTICKS_EVENT.compendiumKey, '0') === '1';
  };

  ns.isHarbingerLocalUnlocked = function isHarbingerLocalUnlocked() {
    if (!ns.utils || !ns.utils.storage) return false;
    return ns.utils.storage.get(ns.FIDDLESTICKS_EVENT.achievementKey, '0') === '1';
  };

  ns.markFiddlesticksLocalUnlocked = function markFiddlesticksLocalUnlocked() {
    if (!ns.utils || !ns.utils.storage) return;
    ns.utils.storage.set(ns.FIDDLESTICKS_EVENT.compendiumKey, '1');
    ns.utils.storage.set(ns.FIDDLESTICKS_EVENT.achievementKey, '1');
  };

  ns.isFiddleTerrifiedSession = function isFiddleTerrifiedSession() {
    if (ns._fiddleTerrifiedSession) return true;
    try {
      return typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem(ns.FIDDLESTICKS_EVENT.sessionStampKey) === '1';
    } catch (_err) {
      return false;
    }
  };

  ns.markFiddleTerrifiedSession = function markFiddleTerrifiedSession() {
    ns._fiddleTerrifiedSession = true;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(ns.FIDDLESTICKS_EVENT.sessionStampKey, '1');
      }
    } catch (_err) {
      // ignore storage errors
    }
  };

  /** Unified lookup for both base rituals and rare boss encounters (single source of truth). */
  var SPECIAL_RITUAL_META = {
    kalista_save: {
      id: 'kalista_save',
      name: 'Fate\u2019s Call',
      shortLabel: 'Kalista',
      verdict: 'SAVED BY KALISTA',
      accent: ns.KALISTA_EVENT.accent,
      calmQuote: ns.KALISTA_EVENT.quips[0],
    },
    karthus_requiem: {
      id: 'karthus_requiem',
      name: 'Requiem',
      shortLabel: 'Requiem (+3)',
      verdict: ns.KARTHUS_EVENT.verdict,
      accent: ns.KARTHUS_EVENT.accent,
      calmQuote: ns.KARTHUS_EVENT.calmQuotes[0],
    },
    viego_domination: {
      id: 'viego_domination',
      name: 'Sovereign\u2019s Domination',
      shortLabel: 'Ruined King',
      verdict: ns.VIEGO_EVENT.verdict,
      accent: ns.VIEGO_EVENT.accent,
      calmQuote: ns.VIEGO_EVENT.calmQuotes[0],
    },
    viego_echo: {
      id: 'viego_echo',
      name: 'Ruined Echo',
      shortLabel: 'Ruined Echo (+2)',
      verdict: 'RUINED ECHO (+2 SOULS)',
      accent: ns.VIEGO_EVENT.accent,
      calmQuote: ns.VIEGO_EVENT.echoQuotes[0],
    },
    kindred_respite: {
      id: 'kindred_respite',
      name: 'Lamb\u2019s Respite',
      shortLabel: 'Kindred',
      verdict: ns.KINDRED_EVENT.verdict,
      accent: ns.KINDRED_EVENT.accent,
      calmQuote: ns.KINDRED_EVENT.quips[0],
    },
    fiddlesticks_ambush: {
      id: 'fiddlesticks_ambush',
      name: 'Crowstorm',
      shortLabel: '03:33',
      verdict: '03:33 TERRIFIED',
      accent: ns.FIDDLESTICKS_EVENT.accent,
      calmQuote: ns.FIDDLESTICKS_EVENT.whispers[0],
    },
    senna_absolution: {
      id: 'senna_absolution',
      name: 'Absolution',
      shortLabel: 'Senna (+1)',
      verdict: ns.SENNA_EVENT.verdict,
      accent: ns.SENNA_EVENT.accent,
      calmQuote: ns.SENNA_EVENT.calmQuotes[0],
    },
  };

  ns.getRitualMeta = function getRitualMeta(id) {
    if (id && SPECIAL_RITUAL_META[id]) return SPECIAL_RITUAL_META[id];
    for (var i = 0; i < ns.RITUALS.length; i++) {
      if (ns.RITUALS[i].id === id) return ns.RITUALS[i];
    }
    return ns.RITUALS[0];
  };

  var TILT_TIERS = [
    { max: 2, label: 'Simmering', hint: 'One missed cannon away from snapping.', tier: 'low' },
    { max: 4, label: 'Annoyed', hint: 'Support just auto-attacked the wave again.', tier: 'low' },
    { max: 6, label: 'Tilted', hint: 'Pinged ? twelve times while dead.', tier: 'mid' },
    { max: 8, label: 'Feral', hint: 'Staring at a 45-second grey screen.', tier: 'high' },
    { max: Infinity, label: 'Chat Restricted', hint: 'Maximum Shadow Isles fury. Harvest now.', tier: 'max' },
  ];

  ns.getTiltMeta = function getTiltMeta(level) {
    var lv = Number(level);
    if (!isFinite(lv)) lv = 5;
    for (var i = 0; i < TILT_TIERS.length; i++) {
      if (lv <= TILT_TIERS[i].max) {
        return { level: lv, label: TILT_TIERS[i].label, hint: TILT_TIERS[i].hint, tier: TILT_TIERS[i].tier };
      }
    }
    var last = TILT_TIERS[TILT_TIERS.length - 1];
    return { level: lv, label: last.label, hint: last.hint, tier: last.tier };
  };

  var RITUAL_ICON_PATHS = {
    lantern:
      '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    shatter:
      '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
    iron_curse:
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    perma_mute:
      '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
    realm_of_death:
      '<path d="M4 20 14 10"/><path d="m12 6 6 6"/><path d="M15 3 21 9 18 12 12 6Z"/><path d="M18 3v3"/><path d="M21 6h-3"/><circle cx="12" cy="12" r="9" stroke-dasharray="3 3" stroke-opacity="0.55"/>',
    kalista_save:
      '<path d="M4 20L20 4"/><path d="M14 4h6v6"/><path d="M7 13l4 4"/>',
    karthus_requiem:
      '<path d="M12 2v20"/><path d="M5 12h14"/><circle cx="12" cy="12" r="5"/>',
    viego_domination:
      '<path d="M12 3l2.2 6.8L20 6l-2.6 10.5H6.6L4 6l5.8 3.8L12 3z"/><path d="M6.5 20h11"/>',
    kindred_respite:
      '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18c2.2 0 4-2 4-4.5S14.2 12 12 12s-4-2-4-4.5S9.8 3 12 3z"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="16.5" r="1.2" fill="currentColor" stroke="none"/>',
    fiddlesticks_ambush:
      '<path d="M3 7c3 0 5.5 2 9 6 3.5-4 6-6 9-6-2 3-4.5 5.5-9 10-4.5-4.5-7-7-9-10z"/><circle cx="9.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="11" r="1" fill="currentColor" stroke="none"/>',
    senna_absolution:
      '<path d="M12 2v20"/><path d="M4 12h16"/><path d="M7.5 7.5 12 12l4.5-4.5"/><circle cx="12" cy="12" r="3"/>',
  };
  RITUAL_ICON_PATHS.viego_echo = RITUAL_ICON_PATHS.viego_domination;

  ns.ACHIEVEMENTS = [
    {
      id: 'first_sin_sealed',
      tier: 'bronze',
      tierLabel: 'BRONZE',
      name: 'First Sin Sealed',
      requirement: 'Harvest your 1st soul in the lantern.',
      reward: 'Thresh Compendium',
      bonusLabel: 'Thresh Compendium',
    },
    {
      id: 'whisper_lantern',
      tier: 'bronze',
      tierLabel: 'BRONZE',
      name: 'Whisper in the Lantern',
      requirement: 'Is the lantern really static?',
      reward: '',
      bonusLabel: '',
    },
    {
      id: 'chain_apprentice',
      tier: 'bronze',
      tierLabel: 'BRONZE',
      name: 'Chain Apprentice',
      requirement: 'Harvest at least 3 souls with each of the 4 standard rituals (Lantern, Shatter, Iron IV, Perma-Mute).',
      reward: '',
      bonusLabel: '',
    },
    {
      id: 'world_reaper',
      tier: 'bronze',
      tierLabel: 'BRONZE',
      name: 'World Reaper',
      requirement: 'Harvest at least 1 soul on every League region.',
      reward: 'World Reaper Badge',
      bonusLabel: 'World Reaper Badge',
    },
    {
      id: 'wisping',
      tier: 'bronze',
      tierLabel: 'BRONZE',
      name: 'Wisping',
      requirement: 'Successfully catch the wisps.',
      reward: '',
      bonusLabel: '',
    },
    {
      id: 'iron_revenant',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Iron Revenant',
      requirement: 'Harvest 10 souls with Realm of Death (20:00\u201300:00 UTC).',
      reward: 'Mordekaiser Compendium \u00B7 Iron-clad receipt accent \u00B7 Iron Revenant Badge',
      bonusLabel: 'Iron-Clad Receipt \u00B7 Badge',
    },
    {
      id: 'oathsworn_piercer',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Oathsworn Piercer',
      requirement: 'Witness an interference for the first time.',
      reward: 'Kalista Compendium',
      bonusLabel: 'Kalista Compendium',
    },
    {
      id: 'chorus_deathsinger',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Chorus of the Deathsinger',
      requirement: 'Witness Karthus\u2019s Requiem for the first time.',
      reward: 'Karthus Compendium',
      bonusLabel: 'Karthus Compendium',
    },
    {
      id: 'sovereigns_dominion',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Sovereign\u2019s Dominion',
      requirement: 'Complete 7 reaps in a single Ruined King Mode.',
      reward: 'Viego Compendium',
      bonusLabel: 'Viego Compendium',
    },
    {
      id: 'streak_7_days',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Seven-Night Vigil',
      requirement: 'Harvest at least 1 soul for 7 consecutive UTC days.',
      reward: '7-Day Vigil Badge',
      bonusLabel: '7-Day Vigil Badge',
    },
    {
      id: 'mirror_ward',
      tier: 'silver',
      tierLabel: 'SILVER',
      secret: true,
      name: 'Shattered Reflection',
      requirement: 'Attempt to seal your own verified Riot ID inside the lantern.',
      reward: 'Mirror-Bound Profile Badge',
      bonusLabel: 'Mirror-Bound Badge',
    },
    {
      id: 'sentinel_redeemer',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Sentinel Redeemer',
      requirement: 'Buy the first secret champion from the shop.',
      reward: '',
      bonusLabel: '',
    },
    {
      id: 'relentless_harvester',
      tier: 'gold',
      tierLabel: 'GOLD',
      name: 'Relentless Harvester',
      requirement: 'Harvest 100 souls in a single day.',
      reward: '+1 hourly reap cap',
      bonusLabel: '+1 Hourly Reap Cap',
    },
    {
      id: 'twin_harvest',
      tier: 'gold',
      tierLabel: 'GOLD',
      name: 'Twin Harvest of the Mist',
      requirement: 'Harvest 500 lifetime souls.',
      reward: '+1% chance to 2x souls & Mist Essence on any reap (stacks additively with Infinity Edge for 7%)',
      bonusLabel: '+1% Twin Harvest (2x)',
    },
    {
      id: 'lambs_denial',
      tier: 'gold',
      tierLabel: 'GOLD',
      name: 'Lamb\u2019s Denial',
      requirement: 'Witness Kindred cancel Karthus, Kalista, or Viego during a harvest.',
      reward: 'Kindred Compendium \u00B7 +1 hourly reap cap',
      bonusLabel: '+1 Hourly Reap Cap',
    },
    {
      id: 'twice_bound',
      tier: 'gold',
      tierLabel: 'GOLD',
      secret: true,
      name: 'Twice Bound by Vengeance',
      requirement: 'Defy the Spear of Vengeance twice without pause.',
      reward: '-5m Soul Shield (55m)',
      bonusLabel: '-5m Soul Shield',
    },
    {
      id: 'streak_30_days',
      tier: 'gold',
      tierLabel: 'GOLD',
      name: 'Eternal Flame of the Lantern',
      requirement: 'Harvest at least 1 soul for 30 consecutive UTC days.',
      reward: '+1 hourly reap cap \u00B7 Eternal Flame Badge',
      bonusLabel: '+1 Cap \u00B7 Badge',
    },
    {
      id: 'fishing_of_the_wisping',
      tier: 'gold',
      tierLabel: 'GOLD',
      name: 'Fishing of the Wisping',
      requirement: 'Complete 10 wisp trials.',
      reward: 'Wisp Catcher Badge',
      bonusLabel: 'Wisp Catcher Badge',
    },
    {
      id: 'encore_deathsinger',
      tier: 'mythic',
      tierLabel: 'MYTHIC',
      secret: true,
      name: 'Encore of the Deathsinger',
      requirement: 'Hear the Deathsinger\u2019s final song twice in a single breath.',
      reward: '+0.1% rare encounter chance \u00B7 Mythic Warden Badge',
      bonusLabel: '+0.1% Rare \u00B7 Badge',
    },
    {
      id: 'dark_sovereigns_chosen',
      tier: 'mythic',
      tierLabel: 'MYTHIC',
      secret: true,
      name: 'Dark Sovereign\u2019s Chosen',
      requirement: 'Reap the Deathsinger\u2019s harvest thrice while the Iron Revenant reigns.',
      reward: '+0.1% rare encounter chance \u00B7 Mythic Warden Badge',
      bonusLabel: '+0.1% Rare \u00B7 Badge',
    },
    {
      id: 'harbinger_0333',
      tier: 'mythic',
      tierLabel: 'MYTHIC',
      secret: true,
      name: 'Harbinger of 03:33',
      requirement: 'Survive Fiddlesticks\u2019s Crowstorm ambush during the Witching Hour (03:33\u201304:44 local time).',
      reward: 'Fiddlesticks Compendium \u00B7 +0.1% rare encounter chance \u00B7 03:33 Survivor & Mythic Warden Badges',
      bonusLabel: '+0.1% Rare \u00B7 Badges',
    },
  ];

  ns.ACHIEVEMENT_ESSENCE_BY_TIER = {
    bronze: 1,
    silver: 2,
    gold: 3,
    mythic: 5,
  };

  ns.getAchievementEssenceReward = function getAchievementEssenceReward(achievementId) {
    if (!achievementId || !Array.isArray(ns.ACHIEVEMENTS)) return 0;
    for (var i = 0; i < ns.ACHIEVEMENTS.length; i++) {
      var a = ns.ACHIEVEMENTS[i];
      if (a && a.id === achievementId) {
        return ns.ACHIEVEMENT_ESSENCE_BY_TIER[a.tier] || 0;
      }
    }
    return 0;
  };

  ns.COMPENDIUM_CHAMPIONS = [
    {
      id: 'thresh',
      achievementId: 'first_sin_sealed',
      name: 'Thresh',
      title: 'The Chain Warden',
      accent: '#2de2b3',
      image: './img/champions/thresh-cutout.jpg?v=' + ns.ASSET_VERSION,
      encounterName: 'Soul Lantern',
      mechanic: 'Keeper of the Sanctum lantern — seals every harvested summoner behind emerald glass for the Soul Shield cooldown.',
      lore: 'Sadistic and cunning, the Chain Warden delights in collecting the tilted spirits of solo queue inside his spectral lantern.',
    },
    {
      id: 'mordekaiser',
      achievementId: 'iron_revenant',
      name: 'Mordekaiser',
      title: 'The Iron Revenant',
      accent: '#769487',
      image: './img/champions/morde-cutout.webp?v=' + ns.ASSET_VERSION,
      encounterName: 'Realm of Death',
      mechanic: 'Opens his forged-iron ritual and triggers the Black Mist Surge (2% \u2192 5% rare encounters) daily from 20:00\u201300:00 UTC.',
      lore: 'Twice slain and thrice born, the Iron Revenant drags defiant souls into his death realm where Nightfall stands eternal.',
    },
    {
      id: 'kalista',
      achievementId: 'oathsworn_piercer',
      name: 'Kalista',
      title: 'The Spear of Vengeance',
      accent: '#17c3d1',
      image: './img/champions/kalista-cutout.png?v=' + ns.ASSET_VERSION,
      encounterName: "Fate's Call",
      mechanic: 'Intervenes during a harvest to yank the target into a 12-hour Oathsworn Ward without consuming your hourly quota.',
      lore: 'A specter of wrath and retribution bound to the Black Mist, Kalista answers oaths sworn in blood and tears spirits back from the lantern before the chains can lock.',
    },
    {
      id: 'karthus',
      achievementId: 'chorus_deathsinger',
      name: 'Karthus',
      title: 'The Deathsinger',
      accent: '#16804a',
      image: './img/champions/karthus-cutout.png?v=' + ns.ASSET_VERSION,
      encounterName: 'Requiem',
      mechanic: 'Channels a sky-beam across the Sanctum and detonates a single harvest into a +3 Souls triple claim.',
      lore: 'Harbinger of oblivion and devoted choir of the Shadow Isles, Karthus turns a lone summoner\u2019s tilt into a chorus felt across the entire Rift.',
    },
    {
      id: 'viego',
      achievementId: 'sovereigns_dominion',
      statFlag: 'viegoWitnessed',
      unlockHint: 'Witness Viego\u2019s Sovereign\u2019s Domination',
      name: 'Viego',
      title: 'The Ruined King',
      accent: '#0d6b54',
      image: './img/champions/viego-cutout.webp?v=' + ns.ASSET_VERSION,
      encounterName: 'Sovereign\u2019s Domination',
      mechanic: 'Takes over the Sanctum for the rest of the hour, empowering harvests with a Ruined Echo chance to claim +2 Souls.',
      lore: 'Once ruler of a long-lost kingdom, Viego commands the Black Mist itself — bending every lantern and every tilted soul to his Ruination.',
    },
    {
      id: 'kindred',
      achievementId: 'lambs_denial',
      statFlag: 'kindredWitnessed',
      unlockHint: 'Encounter Kindred\u2019s Lamb\u2019s Respite',
      name: 'Kindred',
      title: 'The Eternal Hunters',
      accent: '#f8fafc',
      image: './img/champions/kindred-cutout.png?v=' + ns.ASSET_VERSION,
      encounterName: 'Lamb\u2019s Respite',
      mechanic: 'Wildcard intervention that bypasses Viego\u2019s lock and can shoot Karthus, Kalista, Viego, or a standard reap — denying the harvest (+0 Souls) while still spending +1 hourly quota.',
      lore: 'Separate, but never parted, Kindred represents the twin essences of death. Lamb\u2019s bow offers a swift release for those who accept their fate, while Wolf hunts down those who run.',
    },
    {
      id: 'fiddlesticks',
      achievementId: 'harbinger_0333',
      statFlag: 'fiddlesticksWitnessed',
      clientOnly: true,
      unlockHint: 'Linger in the Sanctum during the Witching Hour (03:33\u201304:44)',
      name: 'Fiddlesticks',
      title: 'The Ancient Fear',
      accent: '#dc2626',
      image: './img/champions/fiddlesticks-compendium.webp?v=' + ns.ASSET_VERSION,
      encounterName: 'Crowstorm (03:33\u201304:44)',
      mechanic: 'Stalks the Sanctum exclusively between 03:33 and 04:44 local time, dimming the lantern, unleashing interactive crows, whispering mimicry into the Mist Feed, and stamping receipts with 03:33 TERRIFIED.',
      lore: 'Something has awoken in Runeterra. Something ancient. Something terrible. A twitching scarecrow of stolen voices and murder of crows that feeds on the raw terror of late-night solo queue.',
    },
    {
      id: 'senna',
      statFlag: 'sennaWitnessed',
      unlockHint: 'Unlock the secret 500 Mist Essence sentinel in the Sanctum Shop',
      name: 'Senna',
      title: 'The Redeemer',
      accent: '#c89b3c',
      image: './img/champions/senna-cutout.png?v=' + ns.ASSET_VERSION,
      encounterName: 'Absolution',
      mechanic: 'Awards +1 Mist Essence on every reap in the second half of your hourly quota and joins the Stage 2 rare encounter pool for +1 Bonus Soul.',
      lore: 'Cursed from childhood to be haunted by the supernatural Black Mist, Senna now wields a relic cannon of shadow and light to absolve tilted souls.',
    },
  ];

  ns.PROFILE_BADGES = [
    {
      id: 'riot_verified',
      label: 'Riot Verified',
      style: 'riot',
      description: 'Verified League of Legends Riot ID ownership.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
      check: function (p) { return Boolean(p && p.riotVerified && p.boundRiotId); },
    },
    {
      id: 'mirror_ward',
      label: 'Mirror-Bound',
      style: 'mirror',
      secret: true,
      description: 'Tried to seal your own verified Riot ID inside the lantern.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.mirror_ward); },
    },
    {
      id: 'streak_7',
      label: '7-Day Vigil',
      style: 'silver',
      description: 'Maintained a 7-day UTC harvest streak.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.7 3.2-1.4 5.2-1.4 7.4 0 1.4 1 2.4 2.3 2.4 1.8 0 2.7-1.6 2.7-3.4 2.5 2 3.9 4.7 3.9 7.5A7.5 7.5 0 0 1 4.5 16c0-4.6 3.2-7.8 7.5-14z"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.streak_7_days); },
    },
    {
      id: 'streak_30',
      label: 'Eternal Flame',
      style: 'gold',
      description: 'Maintained a 30-day UTC harvest streak.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.7 3.2-1.4 5.2-1.4 7.4 0 1.4 1 2.4 2.3 2.4 1.8 0 2.7-1.6 2.7-3.4 2.5 2 3.9 4.7 3.9 7.5A7.5 7.5 0 0 1 4.5 16c0-4.6 3.2-7.8 7.5-14z"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.streak_30_days); },
    },
    {
      id: 'iron_revenant',
      label: 'Iron Revenant',
      style: 'iron',
      description: 'Claimed 10 souls in Mordekaiser\u2019s Realm of Death.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 14 10"/><path d="m12 6 6 6"/><path d="M15 3 21 9 18 12 12 6Z"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.iron_revenant); },
    },
    {
      id: 'harbinger_0333',
      label: '03:33 Survivor',
      style: 'crimson',
      secret: true,
      description: 'Survived Fiddlesticks\u2019s Witching Hour ambush.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7c3 0 5.5 2 9 6 3.5-4 6-6 9-6-2 3-4.5 5.5-9 10-4.5-4.5-7-7-9-10z"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.harbinger_0333); },
    },
    {
      id: 'mythic_warden',
      label: 'Mythic Warden',
      style: 'mythic',
      description: 'Unlocked any Mythic Sanctum achievement.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.6L22 9.3l-5.4 4.7 1.6 7-6.2-3.7L5.8 21l1.6-7L2 9.3l7.1-.7L12 2z"/></svg>',
      check: function (_p, ach) {
        return Boolean(ach && (ach.encore_deathsinger || ach.dark_sovereigns_chosen || ach.harbinger_0333));
      },
    },
    {
      id: 'world_reaper',
      label: 'World Reaper',
      style: 'riot',
      description: 'Harvested at least 1 soul on every League region.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13.5 13.5 0 0 0 0 18 13.5 13.5 0 0 0 0-18z"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.world_reaper); },
    },
    {
      id: 'compendium_master',
      label: 'Lorekeeper',
      style: 'emerald',
      description: 'Unlocked every champion in the Shadow Isles Compendium.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
      check: function (_p, _ach, comp) {
        return Boolean(comp && comp.total > 0 && comp.unlocked >= comp.total);
      },
    },
    {
      id: 'wisp_catcher',
      label: 'Wisp Catcher',
      style: 'emerald',
      description: 'Completed 10 drifting Wisp Essence trials.',
      iconSvg: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1.4 3.4 4.8 6.2 4.8 10.2A4.8 4.8 0 1 1 7.2 12.2C7.2 8.2 10.6 5.4 12 2z"/></svg>',
      check: function (_p, ach) { return Boolean(ach && ach.fishing_of_the_wisping); },
    },
  ];

  ns.getEarnedProfileBadges = function getEarnedProfileBadges(profile, unlockedAchievements, compendiumProgress) {
    var earned = [];
    var list = ns.PROFILE_BADGES || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b && typeof b.check === 'function' && b.check(profile, unlockedAchievements, compendiumProgress)) {
        earned.push(b);
      }
    }
    return earned;
  };

  ns.getAchievementMeta = function getAchievementMeta(id) {
    for (var i = 0; i < ns.ACHIEVEMENTS.length; i++) {
      if (ns.ACHIEVEMENTS[i].id === id) return ns.ACHIEVEMENTS[i];
    }
    return null;
  };

  ns.SHOP_MAX_EQUIPPED = 3;
  ns.SHOP_COMING_SOON_SLOTS = 3;
  ns.DEATHS_DANCE_PER_REAP = 0.001;

  ns.SHOP_ITEMS = [
    {
      id: 'essence_reaver',
      name: 'Essence Reaver',
      cost: 25,
      accent: '#38bdf8',
      shortStat: '+1 Essence / 3 reaps',
      description: 'Every 3rd valid harvest grants +1 bonus Mist Essence.',
      icon: './img/items/essence-reaver.webp',
    },
    {
      id: 'the_collector',
      name: 'The Collector',
      cost: 55,
      accent: '#f59e0b',
      shortStat: '+3 Essence on last 2 quota',
      description: 'Your last 2 harvests of the hourly quota grant +3 Mist Essence each.',
      icon: './img/items/the-collector.webp',
    },
    {
      id: 'ludens_echo',
      name: "Luden's Echo",
      cost: 40,
      accent: '#a78bfa',
      shortStat: '40% Wisp +2 Essence',
      description: 'Finished Wisp trials have a 40% chance to drop +2 Mist Essence.',
      icon: './img/items/ludens-echo.webp',
    },
    {
      id: 'thornmail',
      name: 'Thornmail',
      cost: 55,
      accent: '#ef4444',
      shortStat: '+5 Essence / champion',
      description: 'Any champion encounter grants +5 Mist Essence.',
      icon: './img/items/thornmail.webp',
    },
    {
      id: 'phantom_dancer',
      name: 'Phantom Dancer',
      cost: 35,
      accent: '#2de2b3',
      shortStat: '-20% Wisp respawn',
      description: 'Wisp trials respawn 20% faster.',
      icon: './img/items/phantom-dancer.webp',
    },
    {
      id: 'infinity_edge',
      name: 'Infinity Edge',
      cost: 130,
      accent: '#fbbf24',
      shortStat: '6% Double Harvest (+Twin = 7%)',
      description: 'Every valid harvest has a 6% chance to double souls and Mist Essence (stacks additively with Twin Harvest for 7%).',
      icon: './img/items/infinity-edge.webp',
    },
    {
      id: 'rabadons_deathcap',
      name: "Rabadon's Deathcap",
      cost: 130,
      accent: '#c084fc',
      shortStat: '+2 Hourly Reap Limit',
      description: 'Grants +2 permanent Hourly Reap Limit while equipped.',
      icon: './img/items/rabadons-deathcap.webp',
    },
    {
      id: 'deaths_dance',
      name: "Death's Dance",
      cost: 75,
      accent: '#fb7185',
      shortStat: '+0.1% rare / hourly reap',
      description: 'Every reap in the current clock hour grants +0.1% rare encounter chance (resets on the hour).',
      icon: './img/items/deaths-dance.webp',
    },
    {
      id: 'seraphs_embrace',
      name: "Seraph's Embrace",
      cost: 90,
      accent: '#60a5fa',
      shortStat: '+1 Soul / 7 reaps',
      description: 'Every 7 valid harvests grants +1 bonus soul.',
      icon: './img/items/seraphs-embrace.webp',
    },
  ];

  ns.getShopItemMeta = function getShopItemMeta(id) {
    for (var i = 0; i < ns.SHOP_ITEMS.length; i++) {
      if (ns.SHOP_ITEMS[i].id === id) return ns.SHOP_ITEMS[i];
    }
    return null;
  };

  ns.normalizeShopState = function normalizeShopState(raw) {
    var src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var essence = Math.max(0, Math.floor(Number(src.essence) || 0));

    var ownedSet = {};
    var ownedItems = [];
    if (Array.isArray(src.ownedItems)) {
      for (var i = 0; i < src.ownedItems.length; i++) {
        var oid = String(src.ownedItems[i] || '').trim();
        if (ns.getShopItemMeta(oid) && !ownedSet[oid]) {
          ownedSet[oid] = true;
          ownedItems.push(oid);
        }
      }
    }

    var equippedSeen = {};
    var equippedItems = [];
    if (Array.isArray(src.equippedItems)) {
      for (var j = 0; j < src.equippedItems.length; j++) {
        if (equippedItems.length >= ns.SHOP_MAX_EQUIPPED) break;
        var eid = String(src.equippedItems[j] || '').trim();
        if (ownedSet[eid] && !equippedSeen[eid]) {
          equippedSeen[eid] = true;
          equippedItems.push(eid);
        }
      }
    }

    var st = src.itemState && typeof src.itemState === 'object' && !Array.isArray(src.itemState)
      ? src.itemState
      : {};
    return {
      essence: essence,
      ownedItems: ownedItems,
      equippedItems: equippedItems,
      itemState: {
        essenceReaverCount: Math.max(0, Math.floor(Number(st.essenceReaverCount) || 0)),
        seraphsCount: Math.max(0, Math.floor(Number(st.seraphsCount) || 0)),
        deathsDanceHourBucket: Math.max(0, Math.floor(Number(st.deathsDanceHourBucket) || 0)),
        deathsDanceStacks: Math.max(0, Math.floor(Number(st.deathsDanceStacks) || 0)),
        lastFiddleThornmailDay: typeof st.lastFiddleThornmailDay === 'string'
          ? st.lastFiddleThornmailDay.slice(0, 16)
          : '',
      },
      unlockedSenna: Boolean(src.unlockedSenna),
    };
  };

  ns.hasEquippedItem = function hasEquippedItem(shop, itemId) {
    if (!shop || !Array.isArray(shop.equippedItems)) return false;
    return shop.equippedItems.indexOf(itemId) >= 0;
  };

  ns.getShopHourlyBonus = function getShopHourlyBonus(shop) {
    return ns.hasEquippedItem(shop, 'rabadons_deathcap') ? 2 : 0;
  };

  ns.getDeathsDanceRareBonus = function getDeathsDanceRareBonus(shop, nowMs) {
    if (!ns.hasEquippedItem(shop, 'deaths_dance')) return 0;
    var bucket = Math.floor((typeof nowMs === 'number' ? nowMs : Date.now()) / HOUR_MS);
    var st = shop && shop.itemState ? shop.itemState : {};
    if (st.deathsDanceHourBucket !== bucket) return 0;
    var stacks = Math.max(0, Math.floor(Number(st.deathsDanceStacks) || 0));
    return Number((stacks * ns.DEATHS_DANCE_PER_REAP).toFixed(6));
  };

  ns.computeAchievementBonuses = function computeAchievementBonuses(achievements, stats, opts) {
    var map = achievements && typeof achievements === 'object' ? achievements : {};
    var st = stats && typeof stats === 'object' ? stats : {};
    var unlockedSenna = Boolean(opts && opts.unlockedSenna);
    var hasFirstSin = Boolean(map.first_sin_sealed);
    var hasIronRevenant = Boolean(map.iron_revenant);
    var hasOathsworn = Boolean(map.oathsworn_piercer);
    var hasChorus = Boolean(map.chorus_deathsinger);
    var hasSovereign = Boolean(map.sovereigns_dominion);
    var hasRelentless = Boolean(map.relentless_harvester);
    var hasTwin = Boolean(map.twin_harvest);
    var hasLambsDenial = Boolean(map.lambs_denial);
    var hasTwiceBound = Boolean(map.twice_bound);
    var hasEncore = Boolean(map.encore_deathsinger);
    var hasDarkSovereign = Boolean(map.dark_sovereigns_chosen);
    var hasHarbinger = Boolean(map.harbinger_0333 || (ns.isHarbingerLocalUnlocked && ns.isHarbingerLocalUnlocked()));
    var hasStreak30 = Boolean(map.streak_30_days);

    // Passive cleanup (v2.4.0): Bronze and minor Silver bonuses removed so the
    // 9-Item Shop drives buildcrafting. Mythic achievements grant +0.1% rare chance each.
    var rareChanceBonus = Number(
      (
        (hasEncore ? 0.001 : 0) +
        (hasDarkSovereign ? 0.001 : 0) +
        (hasHarbinger ? 0.001 : 0)
      ).toFixed(4)
    );
    var shieldReductionMs = hasTwiceBound ? 5 * 60 * 1000 : 0;
    var hourlyLimitBonus = Math.min(
      3,
      (hasRelentless ? 1 : 0) +
        (hasLambsDenial ? 1 : 0) +
        (hasStreak30 ? 1 : 0)
    );
    var viegoEchoBonus = 0;
    var twinHarvestChance = hasTwin ? 0.01 : 0;

    return {
      rareChanceBonus: rareChanceBonus,
      shieldReductionMs: shieldReductionMs,
      hourlyLimitBonus: hourlyLimitBonus,
      viegoEchoBonus: viegoEchoBonus,
      twinHarvestChance: twinHarvestChance,
      ironCladReceipt: hasIronRevenant,
      compendium: {
        thresh: hasFirstSin,
        mordekaiser: hasIronRevenant,
        kalista: hasOathsworn,
        karthus: hasChorus,
        viego: hasSovereign || Boolean(st.viegoWitnessed),
        kindred: hasLambsDenial || Boolean(st.kindredWitnessed),
        fiddlesticks: hasHarbinger || Boolean(st.fiddlesticksWitnessed) || Boolean(ns.isFiddlesticksLocalUnlocked && ns.isFiddlesticksLocalUnlocked()),
        senna: unlockedSenna || Boolean(st.sennaWitnessed),
      },
    };
  };

  ns.getRitualIconSvg = function getRitualIconSvg(id, size) {
    var inner = RITUAL_ICON_PATHS[id];
    if (!inner) return '';
    var s = Number(size) || 18;
    return (
      '<svg width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      inner +
      '</svg>'
    );
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
