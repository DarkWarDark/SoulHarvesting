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
      utcWindow: { startHourUtc: 18, endHourUtc: 24 },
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
    surgeStartHourUtc: 18,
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
    var start = typeof pool.surgeStartHourUtc === 'number' ? pool.surgeStartHourUtc : 18;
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
    var mult = typeof cfg.stage1Multiplier === 'number' && cfg.stage1Multiplier > 0 ? cfg.stage1Multiplier : 1;
    var stage1Chance = Math.min(0.5, Math.max(0, (baseStage1 + (Number(cfg.rareChanceBonus) || 0)) * mult));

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
    chance = Math.min(0.95, chance + Math.max(0, Number(cfg.extraChance) || 0));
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
      id: 'thrice_arsenal',
      tier: 'bronze',
      tierLabel: 'BRONZE',
      name: 'Thrice Arsenal',
      requirement: 'Occupy the first three slots of the inventory with items from the shop.',
      reward: '',
      bonusLabel: '',
    },
    {
      id: 'iron_revenant',
      tier: 'silver',
      tierLabel: 'SILVER',
      name: 'Iron Revenant',
      requirement: 'Harvest 10 souls with Realm of Death (18:00\u201300:00 UTC).',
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
      reward: '+1% Crit chance (Twin Harvest \u2014 doubles souls & Mist Essence on any reap; stacks additively with items)',
      bonusLabel: '+1% Crit (Twin Harvest)',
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
    {
      id: 'unkillable_demon_king',
      tier: 'mythic',
      tierLabel: 'MYTHIC',
      secret: true,
      name: 'Unkillable Demon King',
      requirement: 'Did you really think you can take his soul?',
      reward: 'Mythic Secret Honor',
      bonusLabel: 'Mythic Secret',
      essenceReward: 10,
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
        if (typeof a.essenceReward === 'number') return a.essenceReward;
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
      mechanic: 'Opens his forged-iron ritual and triggers the Black Mist Surge (2% \u2192 5% rare encounters) daily from 18:00\u201300:00 UTC.',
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
        return Boolean(ach && (ach.encore_deathsinger || ach.dark_sovereigns_chosen || ach.harbinger_0333 || ach.unkillable_demon_king));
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

  ns.SHOP_BASE_SLOTS = 3;
  ns.SHOP_SLOT4_UNLOCK_REAPS = 50;
  ns.SHOP_MAX_UNLOCKABLE_SLOTS = 4;
  ns.SHOP_MAX_EQUIPPED = 3;
  ns.ARDENT_CENSER_INTERVAL_MS = 15000;
  ns.ARDENT_CENSER_LIFETIME_MS = 2000;
  ns.ARDENT_CENSER_WISP_ESSENCE = 1;
  ns.THORNMAIL_RARE_BONUS = 0.005;
  ns.PHANTOM_DANCER_WISP_COOLDOWN_REDUCTION_MS = 10 * 1000;
  ns.SERAPHS_TRIGGER_REAPS = 6;
  ns.MURAMANA_TRANSFORM_STACKS = 25;
  ns.HUBRIS_MAX_STACKS = 10;
  ns.HUBRIS_CRIT_PER_STACK = 0.005;
  ns.HUBRIS_KINDRED_PER_STACK = 0.01;
  ns.MURAMANA_RARE_BONUS = 0.01;
  ns.MURAMANA_TWIN_CHANCE = 0.01;
  ns.SHOP_COMING_SOON_SLOTS = 2;
  ns.DEATHS_DANCE_PER_REAP = 0.0015;
  ns.SUNFIRE_INTERVAL_MS = 5 * 60 * 1000;
  ns.SUNFIRE_MAX_CLAIMS_PER_HOUR = 10;
  ns.ZHONYA_MAX_CHARGES = 3;
  ns.ZHONYA_RECHARGE_DAYS = 3;

  ns.HEXPLATE_MODES = ['twin_flux', 'essence_surge', 'soul_conduit', 'omen_pulse'];
  ns.HEXPLATE_MODE_META = {
    twin_flux: { id: 'twin_flux', name: 'Twin Flux', shortLabel: '+4% Crit', charges: 0 },
    essence_surge: { id: 'essence_surge', name: 'Essence Surge', shortLabel: '+3 Ess (5x)', charges: 5 },
    soul_conduit: { id: 'soul_conduit', name: 'Soul Conduit', shortLabel: '+1 Soul (5x)', charges: 5 },
    omen_pulse: { id: 'omen_pulse', name: 'Omen Pulse', shortLabel: '+3.0% Rare', charges: 0 },
  };

  ns.getShopMaxEquipped = function getShopMaxEquipped(userOrStatsOrCount) {
    var count = 0;
    if (typeof userOrStatsOrCount === 'number' && isFinite(userOrStatsOrCount)) {
      count = Math.max(0, Math.floor(userOrStatsOrCount));
    } else if (userOrStatsOrCount && typeof userOrStatsOrCount === 'object') {
      if (userOrStatsOrCount.stats && typeof userOrStatsOrCount.stats === 'object') {
        count = Math.max(0, Math.floor(Number(userOrStatsOrCount.stats.lifetimeSouls) || 0));
      } else if (typeof userOrStatsOrCount.lifetimeSouls === 'number') {
        count = Math.max(0, Math.floor(userOrStatsOrCount.lifetimeSouls));
      }
    }
    return count >= ns.SHOP_SLOT4_UNLOCK_REAPS ? ns.SHOP_MAX_UNLOCKABLE_SLOTS : ns.SHOP_BASE_SLOTS;
  };

  ns.SHOP_ITEMS = [
    {
      id: 'cull',
      name: 'Cull',
      cost: 10,
      accent: '#eab308',
      shortStat: 'Starter Item',
      description: '+1 Mist Essence every 5th harvest. After 15 reaps, grants a 1x per account +10 Mist Essence bonus and disables the cashout.',
      icon: './img/items/cull.webp',
    },
    {
      id: 'essence_reaver',
      name: 'Essence Reaver',
      cost: 25,
      accent: '#38bdf8',
      shortStat: 'Early Item',
      description: 'Every 3rd harvest grants +1 Mist Essence.',
      icon: './img/items/essence-reaver.webp',
      recommended: true,
    },
    {
      id: 'phantom_dancer',
      name: 'Phantom Dancer',
      cost: 25,
      accent: '#2de2b3',
      shortStat: 'Wisp Item',
      description: 'Wisp Trials spawn 25% faster and reduce trial completion cooldown by 10s.',
      icon: './img/items/phantom-dancer.webp',
      recommended: true,
    },
    {
      id: 'ludens_echo',
      name: "Luden's Echo",
      cost: 30,
      accent: '#a78bfa',
      shortStat: 'Wisp Item',
      description: 'Upgrades the 50% Wisp Trial Essence drop from +1 to +3 Mist Essence.',
      icon: './img/items/ludens-echo.webp',
    },
    {
      id: 'the_collector',
      name: 'The Collector',
      cost: 50,
      accent: '#f59e0b',
      shortStat: 'Essence Item',
      description: '+1% Crit Chance. Your last 2 hourly harvests grant +3 Mist Essence each.',
      icon: './img/items/the-collector.webp',
      recommended: true,
    },
    {
      id: 'thornmail',
      name: 'Thornmail',
      cost: 50,
      accent: '#ef4444',
      shortStat: 'Encounter Item',
      description: 'Any champion encounter grants +8 Mist Essence.',
      icon: './img/items/thornmail.webp',
    },
    {
      id: 'ardent_censer',
      name: 'Ardent Censer',
      cost: 60,
      accent: '#34d399',
      shortStat: 'Wisp Item',
      description: 'Spawns 2 Wisps per event (+15s interval), extends Wisp flight by +2s, and grants +1 Mist Essence per Wisp Trial.',
      icon: './img/items/ardent-censer.webp',
    },
    {
      id: 'deaths_dance',
      name: "Death's Dance",
      cost: 70,
      accent: '#fb7185',
      shortStat: 'Scaling Item',
      description: 'Each harvest this clock hour grants +0.15% Rare Chance (resets hourly).',
      icon: './img/items/deaths-dance.webp',
    },
    {
      id: 'sunfire_cape',
      name: 'Sunfire Aegis',
      cost: 70,
      accent: '#f97316',
      shortStat: 'Passive Item',
      description: 'Every 5m of active visible tab time grants +1 Mist Essence (10/hr cap).',
      icon: './img/items/sunfire-aegis.webp',
    },
    {
      id: 'frozen_heart',
      name: 'Frozen Heart',
      cost: 75,
      accent: '#60a5fa',
      shortStat: 'Wisp Item',
      description: 'Wisp Trials need 4 catches, granting +3 Mist Essence and +1.5% Rare Chance on your next harvest.',
      icon: './img/items/frozen-heart.webp',
    },
    {
      id: 'shadowflame',
      name: 'Shadowflame',
      cost: 85,
      accent: '#c084fc',
      shortStat: 'Surge Item',
      description: '+3% Crit Chance. During Black Mist Surge, Realm of Death ritual reaps grant +2 Mist Essence.',
      icon: './img/items/shadowflame.webp',
    },
    {
      id: 'seraphs_embrace',
      name: "Seraph's Embrace",
      cost: 90,
      accent: '#60a5fa',
      shortStat: 'Soul Item',
      description: 'Every 6 harvests grants +1 Bonus Soul.',
      icon: './img/items/seraphs-embrace.webp',
    },
    {
      id: 'experimental_hexplate',
      name: 'Experimental Hexplate',
      cost: 90,
      accent: '#22d3ee',
      shortStat: 'Modular Item',
      description: 'Locks 1 hourly mode: +4% Crit Chance, +3% Rare Chance, or +3 Mist Essence / +1 Bonus Soul for your first 5 reaps.',
      icon: './img/items/experimental-hexplate.webp',
    },
    {
      id: 'sundered_sky',
      name: 'Sundered Sky',
      cost: 100,
      accent: '#fb923c',
      shortStat: 'Opener Item',
      description: '+1% Rare Chance. Your 1st harvest each hour guarantees Crit and doubles Rare Chance. Other Crits grant +1 Mist Essence.',
      icon: './img/items/sundered-sky.webp',
      recommended: true,
    },
    {
      id: 'trinity_force',
      name: 'Trinity Force',
      cost: 110,
      accent: '#facc15',
      shortStat: 'Combo Item',
      description: 'Use 3 different standard rituals in a row for +4 Mist Essence. Repeating resets the cycle.',
      icon: './img/items/trinity-force.webp',
    },
    {
      id: 'muramana',
      name: 'Manamune',
      transformedName: 'Muramana',
      cost: 110,
      accent: '#38bdf8',
      transformedAccent: '#fbbf24',
      shortStat: 'Scaling Item',
      description: 'Transforms at 25 harvests: +1% Rare Chance, +1% Crit Chance, and +1 Mist Essence every 2nd harvest. Keeps stacks when sold.',
      icon: './img/items/manamune.webp',
      transformedIcon: './img/items/muramana.webp',
    },
    {
      id: 'infinity_edge',
      name: 'Infinity Edge',
      cost: 130,
      accent: '#fbbf24',
      shortStat: 'Crit Item',
      description: '+7% Crit Chance while equipped.',
      icon: './img/items/infinity-edge.webp',
    },
    {
      id: 'rabadons_deathcap',
      name: "Rabadon's Deathcap",
      cost: 130,
      accent: '#c084fc',
      shortStat: 'Quota Item',
      description: '+2 Hourly Reap Limit while equipped. Your last hourly reap grants +1 Mist Essence.',
      icon: './img/items/rabadons-deathcap.webp',
    },
    {
      id: 'hubris',
      name: 'Hubris',
      cost: 150,
      accent: '#ef4444',
      shortStat: 'Snowball Item',
      description: 'Gains +1 stack per reap (max 10): +0.5% Crit Chance & +1% Kindred odds per stack. At 6+ stacks, grants +1 Mist Essence per reap. Champions pay +1 Mist Essence per 2 stacks. Kindred halves 10 stacks to 5, or resets lower stacks to 0.',
      icon: './img/items/hubris.webp',
    },
    {
      id: 'zhonyas_hourglass',
      name: "Zhonya's Hourglass",
      cost: 150,
      isRelic: true,
      accent: '#fbbf24',
      shortStat: 'Relic Item',
      description: 'Relic slot (no active slot used). Protects your daily streak for 3 missed days, then recharges.',
      icon: './img/items/zhonyas-hourglass.webp',
    },
  ];

  ns.SHOP_UPGRADES = [
    {
      id: 'sanctum_cosmetics',
      name: 'Sanctum Cosmetics',
      accent: '#f472b6',
      tiers: [50, 100, 150],
      tierLabels: ['Obsidian Mist', 'Shadow Sovereign', 'Crimson Ward'],
      borderIds: ['obsidian_mist', 'shadow_sovereign', 'crimson_ward'],
      shortStat: 'Card Borders',
      description: 'Permanent borders for Receipt Cards & Story Posters.',
    },
    {
      id: 'wisp_magnet',
      name: 'Wisp Magnet',
      accent: '#2de2b3',
      tiers: [60, 120, 200],
      shortStat: '+2s Wisps',
      description: 'Drifting Wisps stay on screen longer (up to +6s).',
    },
    {
      id: 'mist_mastery',
      name: 'Mist Mastery',
      accent: '#a78bfa',
      tiers: [120, 250, 450],
      shortStat: '+0.1% Rare',
      description: 'Permanent rare encounter chance boost (+0.3% max).',
    },
    {
      id: 'lantern_capacity',
      name: 'Lantern Capacity',
      accent: '#fbbf24',
      tiers: [180, 360],
      shortStat: '+1 Cap',
      description: 'Permanently raises your hourly reap limit (+2 max).',
    },
    {
      id: 'twin_echo',
      name: 'Twin Echo',
      accent: '#34d399',
      tiers: [220, 480],
      shortStat: '+0.5% Crit',
      description: 'Permanent +0.5% Crit Chance per tier (+1.0% max).',
    },
  ];

  ns.getShopItemMeta = function getShopItemMeta(id) {
    for (var i = 0; i < ns.SHOP_ITEMS.length; i++) {
      if (ns.SHOP_ITEMS[i].id === id) return ns.SHOP_ITEMS[i];
    }
    return null;
  };

  ns.getShopUpgradeMeta = function getShopUpgradeMeta(id) {
    for (var i = 0; i < ns.SHOP_UPGRADES.length; i++) {
      if (ns.SHOP_UPGRADES[i].id === id) return ns.SHOP_UPGRADES[i];
    }
    return null;
  };

  ns.normalizeUpgrades = function normalizeUpgrades(raw) {
    var src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var clamp = function (val, max) { return Math.max(0, Math.min(max, Math.floor(Number(val) || 0))); };
    var cosmeticsTier = clamp(src.sanctum_cosmetics, 3);
    var borderIds = ['obsidian_mist', 'shadow_sovereign', 'crimson_ward'];
    var unlocked = { none: true };
    for (var i = 0; i < cosmeticsTier; i++) unlocked[borderIds[i]] = true;
    var rawBorder = String(src.activeCosmeticBorder || 'none').trim();
    return {
      lantern_capacity: clamp(src.lantern_capacity, 2),
      wisp_magnet: clamp(src.wisp_magnet, 3),
      mist_mastery: clamp(src.mist_mastery, 3),
      twin_echo: clamp(src.twin_echo, 2),
      sanctum_cosmetics: cosmeticsTier,
      activeCosmeticBorder: unlocked[rawBorder] ? rawBorder : 'none',
    };
  };

  ns.resolveHexplateState = function resolveHexplateState(itemState, nowMs, randFn) {
    var st = itemState && typeof itemState === 'object' ? Object.assign({}, itemState) : {};
    var hourBucket = Math.floor((typeof nowMs === 'number' ? nowMs : Date.now()) / HOUR_MS);
    var validMode = ns.HEXPLATE_MODES.indexOf(st.hexplateMode) >= 0;
    if (st.hexplateHour === hourBucket && validMode) {
      return {
        changed: false,
        hourBucket: hourBucket,
        mode: st.hexplateMode,
        chargesUsed: Math.max(0, Math.min(5, Math.floor(Number(st.hexplateChargesUsed) || 0))),
        itemState: st,
      };
    }
    var r = typeof randFn === 'function' ? randFn : Math.random;
    var idx = Math.floor(r() * ns.HEXPLATE_MODES.length);
    var mode = ns.HEXPLATE_MODES[Math.max(0, Math.min(ns.HEXPLATE_MODES.length - 1, idx))];
    st.hexplateHour = hourBucket;
    st.hexplateMode = mode;
    st.hexplateChargesUsed = 0;
    return {
      changed: true,
      hourBucket: hourBucket,
      mode: mode,
      chargesUsed: 0,
      itemState: st,
    };
  };

  ns.normalizeShopState = function normalizeShopState(raw, fallbackUpgrades) {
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
        if (equippedItems.length >= ns.SHOP_MAX_UNLOCKABLE_SLOTS) break;
        var eid = String(src.equippedItems[j] || '').trim();
        var meta = ns.getShopItemMeta(eid);
        if (meta && !meta.isRelic && ownedSet[eid] && !equippedSeen[eid]) {
          equippedSeen[eid] = true;
          equippedItems.push(eid);
        }
      }
    }

    var st = src.itemState && typeof src.itemState === 'object' && !Array.isArray(src.itemState)
      ? src.itemState
      : {};
    var validStd = ['lantern', 'shatter', 'iron_curse', 'perma_mute'];
    var rawTrinity = Array.isArray(st.trinityHistory) ? st.trinityHistory : [];
    var trinityHistory = [];
    for (var t = 0; t < rawTrinity.length; t++) {
      var rid = String(rawTrinity[t] || '').trim();
      if (validStd.indexOf(rid) >= 0 && trinityHistory.indexOf(rid) === -1 && trinityHistory.length < 3) {
        trinityHistory.push(rid);
      }
    }
    var rawAltMode = String(st.hexplateMode || '').trim();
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
        cullCount: Math.max(0, Math.floor(Number(st.cullCount) || 0)),
        cullClaimed: Boolean(st.cullClaimed),
        frozenHeartRareBuff: Boolean(st.frozenHeartRareBuff),
        goldenFrenzyCharges: Math.max(0, Math.min(3, Math.floor(Number(st.goldenFrenzyCharges) || 0))),
        goldenEssenceX3: Boolean(st.goldenEssenceX3),
        goldenGuaranteedChamp: Boolean(st.goldenGuaranteedChamp),
        lastGoldenSoulAt: Math.max(0, Math.floor(Number(st.lastGoldenSoulAt) || 0)),
        sunfireHourBucket: Math.max(0, Math.floor(Number(st.sunfireHourBucket) || 0)),
        sunfireClaimsThisHour: Math.max(0, Math.min(ns.SUNFIRE_MAX_CLAIMS_PER_HOUR, Math.floor(Number(st.sunfireClaimsThisHour) || 0))),
        sunfireLastClaimAt: Math.max(0, Math.floor(Number(st.sunfireLastClaimAt) || 0)),
        sunfireAccumMs: Math.max(0, Math.min(300000, Math.floor(Number(st.sunfireAccumMs) || 0))),
        trinityHistory: trinityHistory,
        hexplateHour: Math.max(0, Math.floor(Number(st.hexplateHour) || 0)),
        hexplateMode: ns.HEXPLATE_MODES.indexOf(rawAltMode) >= 0 ? rawAltMode : '',
        hexplateChargesUsed: Math.max(0, Math.min(5, Math.floor(Number(st.hexplateChargesUsed) || 0))),
        sunderedSkyLastHour: Math.max(0, Math.floor(Number(st.sunderedSkyLastHour) || 0)),
        zhonyaCharges: st.zhonyaCharges === undefined || st.zhonyaCharges === null
          ? 0
          : Math.max(0, Math.min(ns.ZHONYA_MAX_CHARGES, Math.floor(Number(st.zhonyaCharges) || 0))),
        zhonyaRechargeAt: Math.max(0, Math.floor(Number(st.zhonyaRechargeAt) || 0)),
        zhonyaConsecutiveDays: Math.max(0, Math.min(3, Math.floor(Number(st.zhonyaConsecutiveDays) || 0))),
        muramanaStacks: Math.max(0, Math.min(ns.MURAMANA_TRANSFORM_STACKS, Math.floor(Number(st.muramanaStacks) || 0))),
        muramanaParity: Boolean(st.muramanaParity),
        hubrisStacks: Math.max(0, Math.min(ns.HUBRIS_MAX_STACKS, Math.floor(Number(st.hubrisStacks) || 0))),
      },
      upgrades: ns.normalizeUpgrades(src.upgrades || fallbackUpgrades),
      unlockedSenna: Boolean(src.unlockedSenna),
    };
  };

  ns.hasEquippedItem = function hasEquippedItem(shop, itemId) {
    if (!shop || typeof shop !== 'object') return false;
    var meta = ns.getShopItemMeta(itemId);
    if (meta && meta.isRelic) {
      return Array.isArray(shop.ownedItems) && shop.ownedItems.indexOf(itemId) >= 0;
    }
    return Array.isArray(shop.equippedItems) && shop.equippedItems.indexOf(itemId) >= 0;
  };

  ns.isMuramanaTransformed = function isMuramanaTransformed(shop) {
    return Boolean(
      shop &&
      shop.itemState &&
      Math.floor(Number(shop.itemState.muramanaStacks) || 0) >= (ns.MURAMANA_TRANSFORM_STACKS || 25)
    );
  };

  ns.getUpgradeTier = function getUpgradeTier(shopOrUpgrades, upgradeId) {
    if (!shopOrUpgrades || typeof shopOrUpgrades !== 'object') return 0;
    var upg = shopOrUpgrades.upgrades && typeof shopOrUpgrades.upgrades === 'object'
      ? shopOrUpgrades.upgrades
      : shopOrUpgrades;
    return Math.max(0, Math.floor(Number(upg[upgradeId]) || 0));
  };

  ns.getShopHourlyBonus = function getShopHourlyBonus(shop) {
    return (ns.hasEquippedItem(shop, 'rabadons_deathcap') ? 2 : 0) + ns.getUpgradeTier(shop, 'lantern_capacity');
  };

  ns.getUpgradeRareBonus = function getUpgradeRareBonus(shop) {
    return Number((ns.getUpgradeTier(shop, 'mist_mastery') * 0.001).toFixed(6));
  };

  ns.getUpgradeTwinChance = function getUpgradeTwinChance(shop) {
    return Number((ns.getUpgradeTier(shop, 'twin_echo') * 0.005).toFixed(6));
  };

  ns.getActiveCosmeticBorder = function getActiveCosmeticBorder(shop) {
    var upg = ns.normalizeUpgrades(shop && shop.upgrades ? shop.upgrades : null);
    return upg.activeCosmeticBorder || 'none';
  };

  ns.SHOP_CATEGORIES = [
    { id: 'all', label: 'All' },
    { id: 'essence', label: 'Essence' },
    { id: 'wisps', label: 'Wisps' },
    { id: 'rare', label: 'Rare %' },
    { id: 'crit', label: 'Crit' },
    { id: 'utility', label: 'Utility' },
  ];

  ns.SHOP_SYNERGIES = {
    wisps: { tier2: 'Wisp Stalker', tier3: 'Wisp Sovereign', accent: '#2de2b3', tier3Accent: '#5efce8' },
    crit: { tier2: 'Twin Reaper', tier3: 'Crit Sovereign', accent: '#fb923c', tier3Accent: '#fbbf24' },
    rare: { tier2: 'Omen Seeker', tier3: 'Harbinger of Mist', accent: '#a78bfa', tier3Accent: '#c084fc' },
    essence: { tier2: 'Essence Harvester', tier3: 'Essence Tycoon', accent: '#f59e0b', tier3Accent: '#fbbf24' },
    utility: { tier2: 'Sanctum Warden', tier3: 'Archmage of the Mist', accent: '#38bdf8', tier3Accent: '#818cf8' },
  };

  var SHOP_ITEM_CATEGORIES = {
    cull: ['essence'],
    essence_reaver: ['essence'],
    phantom_dancer: ['wisps'],
    ludens_echo: ['wisps', 'essence'],
    the_collector: ['essence', 'crit'],
    thornmail: ['essence'],
    ardent_censer: ['wisps', 'essence'],
    deaths_dance: ['rare'],
    frozen_heart: ['wisps', 'rare'],
    shadowflame: ['crit', 'essence'],
    seraphs_embrace: ['utility'],
    sunfire_cape: ['essence'],
    trinity_force: ['essence'],
    experimental_hexplate: ['essence', 'rare', 'crit'],
    muramana: ['essence', 'rare', 'crit'],
    sundered_sky: ['rare', 'crit'],
    infinity_edge: ['crit'],
    rabadons_deathcap: ['utility', 'essence'],
    hubris: ['crit', 'essence'],
    zhonyas_hourglass: ['utility'],
  };

  ns.getShopItemCategories = function getShopItemCategories(itemId) {
    return SHOP_ITEM_CATEGORIES[itemId] || [];
  };

  ns.getActiveBuildSynergies = function getActiveBuildSynergies(shop) {
    if (!shop || typeof shop !== 'object') return [];
    var eq = Array.isArray(shop.equippedItems) ? shop.equippedItems.slice() : [];
    if (ns.hasEquippedItem && ns.hasEquippedItem(shop, 'zhonyas_hourglass') && eq.indexOf('zhonyas_hourglass') === -1) {
      eq.push('zhonyas_hourglass');
    }
    var counts = {};
    var itemsByCat = {};
    for (var i = 0; i < eq.length; i++) {
      var id = eq[i];
      var cats = SHOP_ITEM_CATEGORIES[id];
      if (!cats) continue;
      for (var c = 0; c < cats.length; c++) {
        var cat = cats[c];
        counts[cat] = (counts[cat] || 0) + 1;
        if (!itemsByCat[cat]) itemsByCat[cat] = [];
        itemsByCat[cat].push(id);
      }
    }
    var priority = ['wisps', 'crit', 'rare', 'essence', 'utility'];
    var active = [];
    for (var p = 0; p < priority.length; p++) {
      var key = priority[p];
      var count = counts[key] || 0;
      if (count < 2) continue;
      var def = ns.SHOP_SYNERGIES[key];
      if (!def) continue;
      var isTier3 = count >= 3;
      active.push({
        category: key,
        name: isTier3 ? def.tier3 : def.tier2,
        count: count,
        tier: isTier3 ? 3 : 2,
        accent: isTier3 ? def.tier3Accent : def.accent,
        items: itemsByCat[key],
      });
    }
    active.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return priority.indexOf(a.category) - priority.indexOf(b.category);
    });
    return active.slice(0, 2);
  };

  ns.getDeathsDanceRareBonus = function getDeathsDanceRareBonus(shop, nowMs) {
    if (!ns.hasEquippedItem(shop, 'deaths_dance')) return 0;
    var bucket = Math.floor((typeof nowMs === 'number' ? nowMs : Date.now()) / HOUR_MS);
    var st = shop && shop.itemState ? shop.itemState : {};
    if (st.deathsDanceHourBucket !== bucket) return 0;
    var stacks = Math.max(0, Math.floor(Number(st.deathsDanceStacks) || 0));
    return Number((stacks * ns.DEATHS_DANCE_PER_REAP).toFixed(6));
  };

  ns.getHarvestDayKey = function getHarvestDayKey(nowMs, resetHourUtc) {
    var reset = typeof resetHourUtc === 'number' ? resetHourUtc : 0;
    var shifted = new Date((typeof nowMs === 'number' ? nowMs : Date.now()) - reset * HOUR_MS);
    var y = shifted.getUTCFullYear();
    var m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    var d = String(shifted.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  };

  ns.computeNextDailyStreak = function computeNextDailyStreak(prevStats, nowMs, shop) {
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var prev = prevStats && typeof prevStats === 'object' ? prevStats : {};
    var prevDailyStreak = Math.max(0, Math.floor(Number(prev.dailyStreak) || 0));
    var prevBestStreak = Math.max(0, Math.floor(Number(prev.bestDailyStreak) || 0));
    var prevLastDay = typeof prev.lastStreakDayKey === 'string' ? prev.lastStreakDayKey.slice(0, 16) : '';
    var todayKey = ns.getHarvestDayKey(ts, 0);
    var yesterdayKey = ns.getHarvestDayKey(ts - DAY_MS, 0);

    var hasZhonya = Boolean(shop && ns.hasEquippedItem(shop, 'zhonyas_hourglass'));
    var nextItemState = shop && shop.itemState ? Object.assign({}, shop.itemState) : null;
    var zhonyaRecharged = false;

    if (hasZhonya && nextItemState && nextItemState.zhonyaRechargeAt > 0 && ts >= nextItemState.zhonyaRechargeAt) {
      nextItemState.zhonyaCharges = ns.ZHONYA_MAX_CHARGES || 3;
      nextItemState.zhonyaRechargeAt = 0;
      nextItemState.zhonyaConsecutiveDays = 0;
      zhonyaRecharged = true;
    }

    var dayDiff = -1;
    if (prevLastDay && /^\d{4}-\d{2}-\d{2}$/.test(prevLastDay)) {
      var todayUtcMs = Date.parse(todayKey + 'T00:00:00Z');
      var prevUtcMs = Date.parse(prevLastDay + 'T00:00:00Z');
      if (Number.isFinite(todayUtcMs) && Number.isFinite(prevUtcMs)) {
        dayDiff = Math.round((todayUtcMs - prevUtcMs) / DAY_MS);
      }
    }

    var count;
    var incremented;
    var zhonyaProtected = false;
    var missedDaysProtected = 0;

    if ((prevLastDay === todayKey || dayDiff === 0) && prevDailyStreak > 0) {
      count = prevDailyStreak;
      incremented = false;
    } else if ((prevLastDay === yesterdayKey || dayDiff === 1) && prevDailyStreak > 0) {
      count = prevDailyStreak + 1;
      incremented = true;
      if (hasZhonya && nextItemState && (nextItemState.zhonyaRechargeAt > 0 || nextItemState.zhonyaCharges < 3)) {
        nextItemState.zhonyaConsecutiveDays = Math.min(3, (Number(nextItemState.zhonyaConsecutiveDays) || 0) + 1);
        if (nextItemState.zhonyaConsecutiveDays >= 3) {
          nextItemState.zhonyaCharges = ns.ZHONYA_MAX_CHARGES || 3;
          nextItemState.zhonyaRechargeAt = 0;
          nextItemState.zhonyaConsecutiveDays = 0;
          zhonyaRecharged = true;
        }
      }
    } else if (dayDiff > 1 && prevDailyStreak > 0) {
      var missedDays = dayDiff - 1;
      if (
        hasZhonya &&
        nextItemState &&
        nextItemState.zhonyaRechargeAt === 0 &&
        missedDays <= 3 &&
        nextItemState.zhonyaCharges >= missedDays
      ) {
        count = prevDailyStreak + 1;
        incremented = true;
        zhonyaProtected = true;
        missedDaysProtected = missedDays;
        nextItemState.zhonyaCharges = Math.max(0, nextItemState.zhonyaCharges - missedDays);
        if (nextItemState.zhonyaCharges <= 0) {
          nextItemState.zhonyaCharges = 0;
          nextItemState.zhonyaRechargeAt = ts + 3 * DAY_MS;
          nextItemState.zhonyaConsecutiveDays = 0;
        }
      } else {
        count = 1;
        incremented = true;
        if (hasZhonya && nextItemState && nextItemState.zhonyaRechargeAt > 0) {
          nextItemState.zhonyaConsecutiveDays = 1;
        }
      }
    } else {
      count = 1;
      incremented = true;
      if (hasZhonya && nextItemState && nextItemState.zhonyaRechargeAt > 0) {
        nextItemState.zhonyaConsecutiveDays = 1;
      }
    }
    var bestCount = Math.max(prevBestStreak, count);
    return {
      count: count,
      bestCount: bestCount,
      lastDayKey: todayKey,
      incremented: incremented,
      zhonyaProtected: zhonyaProtected,
      zhonyaRecharged: zhonyaRecharged,
      missedDaysProtected: missedDaysProtected,
      nextItemState: nextItemState,
    };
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

  ns.computeCombinedPlayerStats = function computeCombinedPlayerStats(achievements, stats, shop, nowMs) {
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var hourBucket = Math.floor(ts / HOUR_MS);
    var map = achievements && typeof achievements === 'object' ? achievements : {};
    var st = stats && typeof stats === 'object' ? stats : {};
    var normalizedShop = ns.normalizeShopState ? ns.normalizeShopState(shop) : { ownedItems: [], equippedItems: [], itemState: {}, upgrades: {}, unlockedSenna: false };
    var itemState = normalizedShop.itemState || {};
    var unlockedSenna = Boolean(normalizedShop.unlockedSenna);
    var achBonuses = ns.computeAchievementBonuses(map, st, { unlockedSenna: unlockedSenna });
    var isSurge = ns.isBlackMistSurgeActive ? ns.isBlackMistSurgeActive(ts) : false;
    var pool = ns.ENCOUNTER_POOL || { baseChance: 0.02, surgeChance: 0.05 };

    // 1. Hourly Reap Limit
    var baseHourly = (ns.SOUL_SHIELD && Number(ns.SOUL_SHIELD.hourlyReapLimit)) || 14;
    var hourlySources = [{ label: 'Base Sanctum Limit', value: baseHourly + '/hr', source: 'base' }];
    var hourlyBonus = 0;
    if (map.relentless_harvester) { hourlyBonus += 1; hourlySources.push({ label: 'Relentless Harvester', value: '+1/hr', source: 'achievement' }); }
    if (map.lambs_denial) { hourlyBonus += 1; hourlySources.push({ label: "Lamb's Denial", value: '+1/hr', source: 'achievement' }); }
    if (map.streak_30_days) { hourlyBonus += 1; hourlySources.push({ label: 'Eternal Flame (30d)', value: '+1/hr', source: 'achievement' }); }
    var lanternTier = ns.getUpgradeTier ? ns.getUpgradeTier(normalizedShop, 'lantern_capacity') : 0;
    if (lanternTier > 0) {
      hourlyBonus += lanternTier;
      hourlySources.push({ label: 'Lantern Capacity (T' + lanternTier + '/2)', value: '+' + lanternTier + '/hr', source: 'upgrade' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'rabadons_deathcap')) {
      hourlyBonus += 2;
      hourlySources.push({ label: "Rabadon's Deathcap", value: '+2/hr', source: 'item' });
    }

    // 2. Rare Encounter Chance
    var baseRare = isSurge ? (pool.surgeChance || 0.05) : (pool.baseChance || 0.02);
    var rareSources = [{ label: isSurge ? 'Black Mist Surge Base' : 'Base Rare Chance', value: (baseRare * 100).toFixed(1) + '%', source: 'base' }];
    var rareBonus = 0;
    var hasHarbinger = Boolean(map.harbinger_0333 || (ns.isHarbingerLocalUnlocked && ns.isHarbingerLocalUnlocked()));
    if (map.encore_deathsinger) { rareBonus += 0.001; rareSources.push({ label: 'Encore of the Deathsinger', value: '+0.1%', source: 'achievement' }); }
    if (map.dark_sovereigns_chosen) { rareBonus += 0.001; rareSources.push({ label: "Dark Sovereign's Chosen", value: '+0.1%', source: 'achievement' }); }
    if (hasHarbinger) { rareBonus += 0.001; rareSources.push({ label: 'Harbinger of 03:33', value: '+0.1%', source: 'achievement' }); }
    var mistMasteryTier = ns.getUpgradeTier ? ns.getUpgradeTier(normalizedShop, 'mist_mastery') : 0;
    if (mistMasteryTier > 0) {
      var mmBonus = Number((mistMasteryTier * 0.001).toFixed(6));
      rareBonus += mmBonus;
      rareSources.push({ label: 'Mist Mastery (T' + mistMasteryTier + '/3)', value: '+' + (mmBonus * 100).toFixed(1) + '%', source: 'upgrade' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'deaths_dance')) {
      var ddBonus = ns.getDeathsDanceRareBonus ? ns.getDeathsDanceRareBonus(normalizedShop, ts) : 0;
      rareBonus += ddBonus;
      rareSources.push({ label: "Death's Dance", value: '+' + (ddBonus * 100).toFixed(2) + '%', source: 'item' });
    }
    if (itemState.frozenHeartRareBuff) {
      rareBonus += 0.015;
      rareSources.push({ label: 'Frozen Heart (Next Reap)', value: '+1.5%', source: 'item' });
    }
    var altMode = (ns.hasEquippedItem(normalizedShop, 'experimental_hexplate') && itemState.hexplateHour === hourBucket)
      ? itemState.hexplateMode
      : '';
    if (altMode === 'omen_pulse') {
      rareBonus += 0.03;
      rareSources.push({ label: 'Experimental Hexplate (Omen Pulse)', value: '+3.0%', source: 'item' });
    }
    var hasSunderedSky = ns.hasEquippedItem(normalizedShop, 'sundered_sky');
    var sunderedOpenerReady = Boolean(hasSunderedSky && itemState.sunderedSkyLastHour !== hourBucket);
    if (hasSunderedSky) {
      rareBonus += 0.01;
      rareSources.push({ label: 'Sundered Sky', value: '+1.0%', source: 'item' });
    }
    var hasMuramana = ns.hasEquippedItem(normalizedShop, 'muramana');
    var muramanaTransformed = Boolean(hasMuramana && ns.isMuramanaTransformed && ns.isMuramanaTransformed(normalizedShop));
    if (muramanaTransformed) {
      rareBonus += 0.01;
      rareSources.push({ label: 'Muramana', value: '+1.0%', source: 'item' });
    }
    rareBonus = Number(rareBonus.toFixed(6));
    var rareTotal = Math.min(0.5, Number((baseRare + rareBonus).toFixed(6)));
    var rareNextReapTotal = sunderedOpenerReady ? Math.min(0.5, Number((rareTotal * 2).toFixed(6))) : rareTotal;

    // 3. Crit (Twin Harvest) Chance (strictly capped at 2x multiplier)
    var critSources = [];
    var critBonus = 0;
    if (map.twin_harvest) {
      critBonus += 0.01;
      critSources.push({ label: 'Twin Harvest of the Mist', value: '+1.0%', source: 'achievement' });
    }
    var twinEchoTier = ns.getUpgradeTier ? ns.getUpgradeTier(normalizedShop, 'twin_echo') : 0;
    if (twinEchoTier > 0) {
      var teBonus = Number((twinEchoTier * 0.005).toFixed(6));
      critBonus += teBonus;
      critSources.push({ label: 'Twin Echo (T' + twinEchoTier + '/2)', value: '+' + (teBonus * 100).toFixed(1) + '%', source: 'upgrade' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'the_collector')) {
      critBonus += 0.01;
      critSources.push({ label: 'The Collector', value: '+1.0%', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'infinity_edge')) {
      critBonus += 0.07;
      critSources.push({ label: 'Infinity Edge', value: '+7.0%', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'shadowflame')) {
      critBonus += 0.03;
      critSources.push({ label: 'Shadowflame', value: '+3.0%', source: 'item' });
    }
    if (altMode === 'twin_flux') {
      critBonus += 0.04;
      critSources.push({ label: 'Experimental Hexplate (Twin Flux)', value: '+4.0%', source: 'item' });
    }
    if (muramanaTransformed) {
      critBonus += 0.01;
      critSources.push({ label: 'Muramana', value: '+1.0%', source: 'item' });
    }
    var hasHubris = ns.hasEquippedItem(normalizedShop, 'hubris');
    var hubrisStacks = Math.min(ns.HUBRIS_MAX_STACKS || 10, Math.max(0, Math.floor(Number(itemState.hubrisStacks) || 0)));
    if (hasHubris && hubrisStacks > 0) {
      var hubrisCrit = Number((hubrisStacks * (ns.HUBRIS_CRIT_PER_STACK || 0.005)).toFixed(6));
      critBonus += hubrisCrit;
      critSources.push({ label: 'Hubris (' + hubrisStacks + '/10)', value: '+' + (hubrisCrit * 100).toFixed(1) + '%', source: 'item' });
    }
    critBonus = Number(critBonus.toFixed(6));

    // 4. Soul Shield Duration
    var shieldBaseMin = 60;
    var shieldReductionMin = Math.round((achBonuses.shieldReductionMs || 0) / 60000);
    var shieldSources = [{ label: 'Base Soul Shield', value: shieldBaseMin + 'm', source: 'base' }];
    if (map.twice_bound) {
      shieldSources.push({ label: 'Twice Bound', value: '-5m', source: 'achievement' });
    }

    // 5. Wisp Trials
    var hasPD = ns.hasEquippedItem(normalizedShop, 'phantom_dancer');
    var hasArdent = ns.hasEquippedItem(normalizedShop, 'ardent_censer');
    var hasLuden = ns.hasEquippedItem(normalizedShop, 'ludens_echo');
    var hasFH = ns.hasEquippedItem(normalizedShop, 'frozen_heart');
    var wispMagnetTier = ns.getUpgradeTier ? ns.getUpgradeTier(normalizedShop, 'wisp_magnet') : 0;
    var respawnReductionPct = hasPD ? 25 : 0;
    var minSec = Math.round((37 + (hasArdent ? 15 : 0)) * (hasPD ? 0.75 : 1));
    var maxSec = Math.round((72 + (hasArdent ? 15 : 0)) * (hasPD ? 0.75 : 1));
    var respawnRangeLabel = minSec + '\u2013' + maxSec + 's';
    var lifetimeBonusSec = wispMagnetTier * 2 + (hasArdent ? 2 : 0);
    var lifetimeRangeLabel = (8.6 + lifetimeBonusSec).toFixed(1) + '\u2013' + (10.4 + lifetimeBonusSec).toFixed(1) + 's';
    var requiredCatches = hasFH ? 4 : 3;
    var wispsPerSpawn = hasArdent ? 2 : 1;
    var ardentBonusEssence = hasArdent ? (ns.ARDENT_CENSER_WISP_ESSENCE || 1) : 0;
    var ludenBonusChance = hasLuden ? 50 : 0;
    var wispSources = [];
    if (hasArdent) wispSources.push({ label: 'Ardent Censer', value: '2 Wisps \u00B7 +2s \u00B7 +1 Ess (+15s interval)', source: 'item' });
    if (hasPD) wispSources.push({ label: 'Phantom Dancer', value: '-25% respawn \u00B7 -10s trial CD', source: 'item' });
    if (wispMagnetTier > 0) wispSources.push({ label: 'Wisp Magnet (T' + wispMagnetTier + '/3)', value: '+' + (wispMagnetTier * 2) + 's lifetime', source: 'upgrade' });
    if (hasLuden) wispSources.push({ label: "Luden's Echo", value: '50% +2 Ess', source: 'item' });
    if (hasFH) wispSources.push({ label: 'Frozen Heart', value: '4 catches \u2192 +3 Ess & +1.5% Rare', source: 'item' });

    // 6. Active Item & Account Passives
    var activePassives = [];
    if (ns.hasEquippedItem(normalizedShop, 'cull')) {
      activePassives.push({
        label: 'Cull',
        detail: itemState.cullClaimed ? ((Number(itemState.cullCount) || 0) % 5) + '/5 \u2192 +1 Ess / 5 (Cashout claimed)' : Math.min(15, Number(itemState.cullCount) || 0) + '/15 \u2192 +1 Ess / 5, +10 at 15',
        source: 'item',
      });
    }
    if (ns.hasEquippedItem(normalizedShop, 'essence_reaver')) {
      activePassives.push({
        label: 'Essence Reaver',
        detail: (Number(itemState.essenceReaverCount) || 0) + '/3 \u2192 +1 Ess',
        source: 'item',
      });
    }
    if (ns.hasEquippedItem(normalizedShop, 'the_collector')) {
      activePassives.push({ label: 'The Collector', detail: 'Last 2 hourly reaps: +3 Ess \u00B7 +1% Crit', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'rabadons_deathcap')) {
      activePassives.push({ label: "Rabadon's Deathcap", detail: 'Last hourly reap: +1 Ess', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'thornmail')) {
      activePassives.push({ label: 'Thornmail', detail: '+8 Ess on champion encounters', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'shadowflame')) {
      activePassives.push({ label: 'Shadowflame (Surge)', detail: '+2 Ess on Realm of Death (18:00\u201300:00 UTC)', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'seraphs_embrace')) {
      activePassives.push({
        label: "Seraph's Embrace",
        detail: (Number(itemState.seraphsCount) || 0) + '/' + (ns.SERAPHS_TRIGGER_REAPS || 6) + ' \u2192 +1 Soul',
        source: 'item',
      });
    }
    if (ns.hasEquippedItem(normalizedShop, 'sunfire_cape')) {
      var sfClaims = itemState.sunfireHourBucket === hourBucket ? (Number(itemState.sunfireClaimsThisHour) || 0) : 0;
      activePassives.push({ label: 'Sunfire Aegis', detail: '+1 Ess / 5m visible \u00B7 ' + sfClaims + '/10 this hr', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'trinity_force')) {
      var tLen = Array.isArray(itemState.trinityHistory) ? itemState.trinityHistory.length : 0;
      activePassives.push({ label: 'Trinity Force', detail: tLen + '/3 distinct rituals \u2192 +4 Ess', source: 'item' });
    }
    if (ns.hasEquippedItem(normalizedShop, 'experimental_hexplate')) {
      var altMeta = altMode && ns.HEXPLATE_MODE_META ? ns.HEXPLATE_MODE_META[altMode] : null;
      var altDetail = altMeta
        ? (altMeta.charges > 0
          ? altMeta.name + ' (' + Math.max(0, altMeta.charges - (Number(itemState.hexplateChargesUsed) || 0)) + '/' + altMeta.charges + ' left)'
          : altMeta.name + ' (' + altMeta.shortLabel + ')')
        : 'Rolls 1 of 4 modes each clock hour';
      activePassives.push({ label: 'Experimental Hexplate', detail: altDetail, source: 'item' });
    }
    if (hasMuramana) {
      var mStacks = Math.min(25, Math.max(0, Number(itemState.muramanaStacks) || 0));
      activePassives.push({
        label: muramanaTransformed ? 'Muramana' : 'Manamune',
        detail: muramanaTransformed
          ? (itemState.muramanaParity ? '1/2' : '0/2') + ' \u2192 +1 Ess every 2nd reap'
          : mStacks + '/25 stacks to transform',
        source: 'item',
      });
    }
    if (hasHubris) {
      activePassives.push({
        label: 'Hubris',
        detail: hubrisStacks + '/10 (+' + (hubrisStacks * 0.5).toFixed(1) + '% Crit \u00B7 +' + hubrisStacks + '% Kindred' + (hubrisStacks >= 6 ? ' \u00B7 +1 Ess/reap' : '') + ' \u00B7 +' + Math.floor(hubrisStacks / 2) + ' Ess on Champ)',
        source: 'item',
      });
    }
    if (hasSunderedSky) {
      activePassives.push({
        label: 'Sundered Sky (Opener)',
        detail: sunderedOpenerReady ? 'Ready: 1st hourly reap Crit & 2\u00D7 Rare' : 'Spent for this clock hour',
        source: 'item',
      });
    }
    if (ns.hasEquippedItem(normalizedShop, 'zhonyas_hourglass')) {
      var zText = (itemState.zhonyaRechargeAt > 0 && ts < itemState.zhonyaRechargeAt)
        ? 'Recharging (' + (itemState.zhonyaConsecutiveDays || 0) + '/3d)'
        : (itemState.zhonyaCharges || 0) + '/3d streak freeze';
      activePassives.push({ label: "Zhonya's Hourglass", detail: zText, source: 'relic' });
    }
    if (unlockedSenna) {
      activePassives.push({ label: 'Senna, The Redeemer', detail: '+1 Ess in 2nd half of quota & Stage 2 +1 Soul', source: 'secret' });
    }
    if (achBonuses.ironCladReceipt) {
      activePassives.push({ label: 'Iron Revenant', detail: 'Iron-Clad Receipt border', source: 'achievement' });
    }
    var cosTier = ns.getUpgradeTier ? ns.getUpgradeTier(normalizedShop, 'sanctum_cosmetics') : 0;
    if (cosTier > 0) {
      activePassives.push({ label: 'Sanctum Cosmetics', detail: 'Tier ' + cosTier + '/3 Card Borders', source: 'upgrade' });
    }

    var activeBuffCount =
      (hourlySources.length - 1) +
      (rareSources.length - 1) +
      critSources.length +
      (shieldSources.length - 1) +
      wispSources.length +
      activePassives.length;

    return {
      hourlyLimit: { base: baseHourly, bonus: hourlyBonus, total: baseHourly + hourlyBonus, sources: hourlySources },
      rareChance: { base: baseRare, bonus: rareBonus, total: rareTotal, nextReapTotal: rareNextReapTotal, sunderedOpenerReady: sunderedOpenerReady, isSurge: isSurge, sources: rareSources },
      critChance: { base: 0, bonus: critBonus, total: critBonus, sunderedOpenerReady: sunderedOpenerReady, sources: critSources },
      soulShield: { baseMin: shieldBaseMin, reductionMin: shieldReductionMin, totalMin: Math.max(5, shieldBaseMin - shieldReductionMin), sources: shieldSources },
      wisps: { respawnReductionPct: respawnReductionPct, respawnRangeLabel: respawnRangeLabel, lifetimeBonusSec: lifetimeBonusSec, lifetimeRangeLabel: lifetimeRangeLabel, requiredCatches: requiredCatches, wispsPerSpawn: wispsPerSpawn, ardentBonusEssence: ardentBonusEssence, ludenBonusChance: ludenBonusChance, sources: wispSources },
      activePassives: activePassives,
      activeBuffCount: activeBuffCount,
    };
  };

  ns.DAILY_CONTRACT_SINS = [
    '0/10 Powerspike',
    'Stole Cannon',
    'Blames Jungler',
    'AFK Under Tower',
    'FF@15 Merchant',
  ];

  ns.DAILY_CONTRACT_IDS = ['wisp_trials', 'ritual_variety', 'specific_sin', 'hourly_burst'];

  function pickDailyContractSin(dayKey) {
    var hash = 0;
    var str = String(dayKey || '');
    for (var i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return ns.DAILY_CONTRACT_SINS[hash % ns.DAILY_CONTRACT_SINS.length];
  }

  ns.ensureDailyContract = function ensureDailyContract(rawContract, nowMs, randFn) {
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var r = typeof randFn === 'function' ? randFn : Math.random;
    var dayKey = ns.getHarvestDayKey(ts, 0);
    var curHour = Math.floor(ts / HOUR_MS);
    var stdRituals = ['lantern', 'shatter', 'iron_curse', 'perma_mute'];

    if (
      rawContract &&
      typeof rawContract === 'object' &&
      rawContract.dayKey === dayKey &&
      ns.DAILY_CONTRACT_IDS.indexOf(rawContract.id) >= 0
    ) {
      var id = rawContract.id;
      var goal = id === 'specific_sin' ? 1 : id === 'wisp_trials' ? 2 : id === 'ritual_variety' ? 3 : 5;
      var reward = Math.max(5, Math.min(10, Math.floor(Number(rawContract.reward) || 5)));
      var rawMeta = rawContract.meta && typeof rawContract.meta === 'object' && !Array.isArray(rawContract.meta)
        ? rawContract.meta
        : {};
      var meta = {};
      var progress = Math.max(0, Math.min(goal, Math.floor(Number(rawContract.progress) || 0)));
      var completed = Boolean(rawContract.completed) || progress >= goal;
      var claimed = Boolean(rawContract.claimed);
      var changed = false;

      if (id === 'ritual_variety') {
        var used = [];
        if (Array.isArray(rawMeta.ritualsUsed)) {
          for (var u = 0; u < rawMeta.ritualsUsed.length; u++) {
            var cleanR = String(rawMeta.ritualsUsed[u] || '').trim();
            if (stdRituals.indexOf(cleanR) >= 0 && used.indexOf(cleanR) === -1 && used.length < 3) {
              used.push(cleanR);
            }
          }
        }
        meta = { ritualsUsed: used };
        if (!completed && used.length > progress) {
          progress = used.length;
          if (progress >= goal) completed = true;
        }
      } else if (id === 'hourly_burst') {
        var savedHour = Math.max(0, Math.floor(Number(rawMeta.hourBucket) || 0));
        if (!completed && progress > 0 && savedHour > 0 && savedHour !== curHour) {
          progress = 0;
          meta = { hourBucket: curHour };
          changed = true;
        } else {
          meta = { hourBucket: savedHour || curHour };
        }
      }

      var targetSin = id === 'specific_sin'
        ? (typeof rawContract.targetSin === 'string' && rawContract.targetSin.trim()
          ? rawContract.targetSin.trim()
          : pickDailyContractSin(dayKey))
        : null;
      var label = id === 'specific_sin'
        ? 'Harvest 1 soul for "' + targetSin + '"'
        : id === 'ritual_variety'
          ? 'Harvest 3 souls using 3 different standard rituals'
          : id === 'hourly_burst'
            ? 'Complete 5 valid harvests in one clock hour'
            : 'Complete 2 Wisp trials';

      return {
        changed: changed,
        contract: {
          dayKey: dayKey,
          id: id,
          label: label,
          targetSin: targetSin,
          progress: progress,
          goal: goal,
          reward: reward,
          completed: completed,
          claimed: claimed,
          meta: meta,
        },
      };
    }

    var idx = Math.floor(r() * ns.DAILY_CONTRACT_IDS.length);
    var freshId = ns.DAILY_CONTRACT_IDS[Math.max(0, Math.min(ns.DAILY_CONTRACT_IDS.length - 1, idx))];
    var freshReward = Math.max(5, Math.min(10, Math.floor(r() * 6) + 5));
    var freshSin = freshId === 'specific_sin' ? pickDailyContractSin(dayKey) : null;
    var freshGoal = freshId === 'specific_sin' ? 1 : freshId === 'wisp_trials' ? 2 : freshId === 'ritual_variety' ? 3 : 5;
    var freshLabel = freshId === 'specific_sin'
      ? 'Harvest 1 soul for "' + freshSin + '"'
      : freshId === 'ritual_variety'
        ? 'Harvest 3 souls using 3 different standard rituals'
        : freshId === 'hourly_burst'
          ? 'Complete 5 valid harvests in one clock hour'
          : 'Complete 2 Wisp trials';
    var freshMeta = freshId === 'ritual_variety'
      ? { ritualsUsed: [] }
      : freshId === 'hourly_burst'
        ? { hourBucket: curHour }
        : {};
    return {
      changed: true,
      contract: {
        dayKey: dayKey,
        id: freshId,
        label: freshLabel,
        targetSin: freshSin,
        progress: 0,
        goal: freshGoal,
        reward: freshReward,
        completed: false,
        claimed: false,
        meta: freshMeta,
      },
    };
  };

  ns.advanceDailyContract = function advanceDailyContract(rawContract, event, nowMs, randFn) {
    var ts = typeof nowMs === 'number' ? nowMs : Date.now();
    var ensured = ns.ensureDailyContract(rawContract, ts, randFn);
    var c = ensured.contract;
    var changed = ensured.changed;
    var stdRituals = ['lantern', 'shatter', 'iron_curse', 'perma_mute'];
    if (!event || typeof event !== 'object' || c.completed) {
      return { changed: changed, contract: c };
    }
    var curHour = Math.floor(ts / HOUR_MS);
    if (c.id === 'wisp_trials' && event.type === 'wisp_trial') {
      c.progress = Math.min(c.goal, c.progress + 1);
      changed = true;
    } else if (c.id === 'ritual_variety' && event.type === 'harvest') {
      var rId = String(event.ritualId || '').trim();
      if (stdRituals.indexOf(rId) >= 0) {
        var used = Array.isArray(c.meta.ritualsUsed) ? c.meta.ritualsUsed.slice() : [];
        if (used.indexOf(rId) === -1) {
          used.push(rId);
          c.meta = { ritualsUsed: used.slice(0, c.goal) };
          c.progress = Math.min(c.goal, c.meta.ritualsUsed.length);
          changed = true;
        }
      }
    } else if (c.id === 'specific_sin' && event.type === 'harvest') {
      var needle = String(c.targetSin || '').trim().toLowerCase();
      var crime = String(event.crime || '').trim().toLowerCase();
      if (needle && crime && (crime === needle || crime.indexOf(needle) >= 0)) {
        c.progress = c.goal;
        changed = true;
      }
    } else if (c.id === 'hourly_burst' && event.type === 'harvest') {
      if (c.meta.hourBucket !== curHour) {
        c.progress = 0;
        c.meta = { hourBucket: curHour };
      }
      c.progress = Math.min(c.goal, c.progress + 1);
      changed = true;
    }
    if (c.progress >= c.goal) {
      c.completed = true;
    }
    return { changed: changed, contract: c };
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
