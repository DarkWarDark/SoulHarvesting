(function (ns) {
  'use strict';

  ns.RITUALS = [
    {
      id: 'lantern',
      name: 'Banish to Lantern',
      shortLabel: 'Lantern',
      tagline: 'Drag their soul in chains & seal it inside the lantern.',
      verdict: 'SEALED IN THE LANTERN',
      calmQuote: 'Their soul is locked behind emerald glass. They cannot int your next lobby.',
      accent: '#2de2b3',
      durationMs: 2800,
    },
    {
      id: 'shatter',
      name: 'Soul Shatter',
      shortLabel: 'Shatter',
      tagline: 'Bisect their spectral form with a crimson scythe arc.',
      verdict: 'SOUL SHATTERED',
      calmQuote: 'Reduced to harmless mist. Take a breath — the grey screen is over.',
      accent: '#ef4444',
      durationMs: 2600,
    },
    {
      id: 'iron_curse',
      name: 'Iron IV Curse',
      shortLabel: 'Iron IV',
      tagline: 'Stamp rusted demotion runes and sink their aura to the abyss.',
      verdict: 'CURSED: ETERNAL IRON IV',
      calmQuote: 'The Shadow Isles have judged their macro. Queue with peace in your heart.',
      accent: '#c86d3b',
      durationMs: 2700,
    },
    {
      id: 'perma_mute',
      name: 'Perma-Mute Seal',
      shortLabel: 'Perma-Mute',
      tagline: 'Bind their ? pings in iron shackles and void silence.',
      verdict: 'SILENCED FOR ETERNITY',
      calmQuote: 'Not a single ? ping remains. Enjoy the quiet.',
      accent: '#38bdf8',
      durationMs: 2600,
    },
    {
      id: 'realm_of_death',
      name: 'Realm of Death',
      shortLabel: 'Death Realm',
      tagline: 'Drag them to Brazil inside Mordekaiser\u2019s forged iron Death Realm.',
      verdict: 'BANISHED TO THE DEATH REALM',
      calmQuote: 'They are trapped in the Death Realm for 7 seconds of pure peace. Breathe easy.',
      accent: '#769487',
      durationMs: 2900,
      special: true,
      utcWindow: {
        startHourUtc: 0,
        endHourUtc: 3,
      },
    },
  ];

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
