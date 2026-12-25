/**
 * Shared Cloudflare Pages Functions utilities (`_shared.js`).
 * Leading underscore prevents Cloudflare Pages from exposing this file as a public route.
 */

export const URL_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
export const HTML_PATTERN = /<[^>]*>/g;
export const CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;

export const HOUR_MS = 60 * 60 * 1000;
export const RESET_HOUR_UTC = 0;
export const DAILY_TTL_SECONDS = 48 * 60 * 60;
const RATE_LIMIT_TTL_SECONDS = 65 * 60;
const D1_PRUNE_INTERVAL_MS = 10 * 60 * 1000;
const TEXT_ENCODER = new TextEncoder();
let lastD1PruneAt = 0;

export const RITUAL_COLORS = {
  lantern: '#2de2b3',
  shatter: '#ef4444',
  iron_curse: '#c86d3b',
  perma_mute: '#38bdf8',
  realm_of_death: '#769487',
};

export const BASE_RITUALS = new Set(Object.keys(RITUAL_COLORS));
export const STANDARD_RITUAL_IDS = ['lantern', 'shatter', 'iron_curse', 'perma_mute'];
export const ALL_FEED_RITUALS = new Set([
  ...BASE_RITUALS,
  'kalista_save',
  'karthus_requiem',
  'viego_domination',
  'viego_echo',
  'senna_absolution',
]);
export const VALID_REGIONS = new Set([
  'euw', 'na', 'eune', 'kr', 'br', 'lan', 'las', 'oce', 'tr', 'jp', 'ru',
]);

export const ALLOWED_PUBLIC_SINS = new Map([
  ['0/10 powerspike', '0/10 Powerspike'],
  ['pings ? 20x', 'Pings ? 20x'],
  ['never rotates', 'Never Rotates'],
  ['stole cannon', 'Stole Cannon'],
  ['ff@15 merchant', 'FF@15 Merchant'],
  ['blames jungler', 'Blames Jungler'],
  ['first-time ranked', 'First-Time Ranked'],
  ['afk under tower', 'AFK Under Tower'],
]);

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function createD1Store(db, fallbackKv = null) {
  function maybePruneExpired() {
    const now = Date.now();
    if (now - lastD1PruneAt < D1_PRUNE_INTERVAL_MS) return;
    lastD1PruneAt = now;
    db.prepare('DELETE FROM kv_store WHERE expires_at IS NOT NULL AND expires_at > 0 AND expires_at <= ?')
      .bind(now)
      .run()
      .catch(() => {});
  }

  return {
    _d1: db,
    async get(key) {
      const k = String(key || '');
      if (!k) return null;
      const now = Date.now();
      const row = await db
        .prepare('SELECT value, expires_at FROM kv_store WHERE key = ?')
        .bind(k)
        .first();
      if (row) {
        if (typeof row.expires_at === 'number' && row.expires_at > 0 && row.expires_at <= now) {
          db.prepare('DELETE FROM kv_store WHERE key = ?').bind(k).run().catch(() => {});
          return null;
        }
        return row.value;
      }
      // Seamless one-time read-through backfill from legacy SOUL_KV if still bound
      if (fallbackKv && typeof fallbackKv.get === 'function') {
        try {
          const legacyVal = await fallbackKv.get(k);
          if (legacyVal !== null && legacyVal !== undefined) {
            await db
              .prepare(
                'INSERT INTO kv_store (key, value, expires_at) VALUES (?, ?, NULL) ' +
                  'ON CONFLICT(key) DO UPDATE SET value = excluded.value'
              )
              .bind(k, String(legacyVal))
              .run();
            return legacyVal;
          }
        } catch (_err) {
          // ignore legacy KV errors
        }
      }
      return null;
    },

    async put(key, value, opts = {}) {
      const k = String(key || '');
      if (!k) return;
      const ttlSec =
        opts && typeof opts.expirationTtl === 'number' && opts.expirationTtl > 0
          ? Math.floor(opts.expirationTtl)
          : 0;
      const expiresAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;
      await db
        .prepare(
          'INSERT INTO kv_store (key, value, expires_at) VALUES (?, ?, ?) ' +
            'ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at'
        )
        .bind(k, String(value), expiresAt)
        .run();
      maybePruneExpired();
    },

    async delete(key) {
      const k = String(key || '');
      if (!k) return;
      await db.prepare('DELETE FROM kv_store WHERE key = ?').bind(k).run();
    },
  };
}

/**
 * Atomic per-actor lock to prevent parallel macro / race-condition exploits.
 * Uses SQLite/D1 conditional UPSERT ... RETURNING when backed by SOUL_DB,
 * with an in-memory lock map fallback for MockKV/legacy KV.
 */
export async function acquireActorLock(kv, lockKey, ttlMs = 5000) {
  if (!kv || !lockKey) return true;
  const now = Date.now();
  const expiresAt = now + Math.max(500, ttlMs);
  if (kv._d1 && typeof kv._d1.prepare === 'function') {
    try {
      const row = await kv._d1
        .prepare(
          'INSERT INTO kv_store (key, value, expires_at) VALUES (?, ?, ?) ' +
            'ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at ' +
            'WHERE kv_store.expires_at IS NULL OR kv_store.expires_at <= ? ' +
            'RETURNING key'
        )
        .bind(lockKey, '1', expiresAt, now)
        .first();
      return Boolean(row && row.key);
    } catch (_err) {
      return false;
    }
  }
  if (!kv._locks) kv._locks = new Map();
  const cur = kv._locks.get(lockKey) || 0;
  if (cur > now) return false;
  kv._locks.set(lockKey, expiresAt);
  return true;
}

/**
 * Atomically checks and increments an hourly quota counter so concurrent
 * requests cannot exceed `limit`.
 */
export async function tryConsumeHourlyQuota(kv, rateKey, limit, ttlSec = RATE_LIMIT_TTL_SECONDS) {
  const cap = Math.max(1, Math.floor(Number(limit) || 1));
  if (kv && kv._d1 && typeof kv._d1.prepare === 'function') {
    const expiresAt = Date.now() + Math.max(60, ttlSec) * 1000;
    const row = await kv._d1
      .prepare(
        'INSERT INTO kv_store (key, value, expires_at) VALUES (?, ?, ?) ' +
          'ON CONFLICT(key) DO UPDATE SET ' +
          'value = CAST(CAST(kv_store.value AS INTEGER) + 1 AS TEXT), ' +
          'expires_at = excluded.expires_at ' +
          'WHERE CAST(kv_store.value AS INTEGER) < ? ' +
          'RETURNING value'
      )
      .bind(rateKey, '1', expiresAt, cap)
      .first();
    if (!row) return { ok: false, used: cap };
    return { ok: true, used: Math.max(1, parseInt(row.value || '1', 10) || 1) };
  }
  const raw = await kv.get(rateKey);
  const used = Math.max(0, parseInt(raw || '0', 10) || 0);
  if (used >= cap) return { ok: false, used };
  const nextUsed = used + 1;
  await kv.put(rateKey, String(nextUsed), { expirationTtl: ttlSec });
  return { ok: true, used: nextUsed };
}

export async function refundHourlyQuota(kv, rateKey) {
  if (!kv || !rateKey) return;
  if (kv._d1 && typeof kv._d1.prepare === 'function') {
    try {
      await kv._d1
        .prepare(
          'UPDATE kv_store SET value = CAST(MAX(0, CAST(value AS INTEGER) - 1) AS TEXT) WHERE key = ?'
        )
        .bind(rateKey)
        .run();
    } catch (_err) {
      // ignore
    }
    return;
  }
  const raw = await kv.get(rateKey);
  const used = Math.max(0, parseInt(raw || '0', 10) || 0);
  await kv.put(rateKey, String(Math.max(0, used - 1)), { expirationTtl: RATE_LIMIT_TTL_SECONDS });
}

export function getKv(env) {
    if (!env) return null;
    const legacyKv = env.SOUL_KV || env.SOULS_KV || null;
    const d1 = env.SOUL_DB || null;
    if (d1 && typeof d1.prepare === 'function') {
        const store = createD1Store(d1, legacyKv);
        store._env = env;
        return store;
    }
    if (legacyKv && typeof legacyKv === 'object') {
        legacyKv._env = env;
    }
    return legacyKv;
}

export function kvUnavailableResponse(extra = {}) {
  return jsonResponse({ error: 'kv_not_bound', scope: 'offline', ...extra }, 503);
}

export async function parseJsonBody(request) {
  try {
    const body = await request.json();
    return { ok: true, body: body && typeof body === 'object' ? body : {} };
  } catch (_err) {
    return {
      ok: false,
      response: jsonResponse({ error: 'invalid_json', message: 'Invalid request payload.' }, 400),
    };
  }
}

export function sanitizeText(raw, maxLen, fallback = '', rejectUrls = false) {
  if (!raw || typeof raw !== 'string') return fallback;
  const cleaned = raw
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || (rejectUrls && URL_PATTERN.test(cleaned))) return fallback;
  return cleaned.slice(0, maxLen).trim() || fallback;
}

export function parseIntClamped(raw, min, max, fallback) {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

export function resolvePublicSin(raw) {
  const cleaned = sanitizeText(raw, 60, '', true).toLowerCase();
  return cleaned ? ALLOWED_PUBLIC_SINS.get(cleaned) || '' : '';
}

export function normalizeSoulKey(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (_err) {
    // Keep raw if malformed percent-encoding
  }
  const clean = decoded.normalize('NFKC').replace(CONTROL_CHARS, '').trim();
  if (!clean) return '';

  const hashIdx = clean.indexOf('#');
  const gameName = (hashIdx >= 0 ? clean.slice(0, hashIdx) : clean).replace(/\s+/g, ' ').trim();
  const tag = hashIdx >= 0 ? clean.slice(hashIdx + 1).replace(/[\s#]+/g, '') : '';
  if (!gameName) return '';

  return (tag ? `${gameName}#${tag}` : gameName).toLowerCase().slice(0, 64);
}

export function getClientIp(request) {
  const cfIp = request.headers.get('CF-Connecting-IP');
  const fwd = request.headers.get('X-Forwarded-For');
  return (cfIp || (fwd ? fwd.split(',')[0] : '') || '').trim().slice(0, 64);
}

export async function hashActorIdentifier(rawValue, env) {
  const val = String(rawValue || '').trim();
  if (!val) return 'anon';
  const secret = String(
    (env && (env.RATE_LIMIT_SECRET || env.IP_HASH_SECRET || env.DISCORD_CLIENT_SECRET || env.BOT_API_SECRET)) ||
      'soul-harvest-rl-salt-v1'
  ).trim();
  try {
    const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(`${secret}:${val}`));
    const bytes = new Uint8Array(digest);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `h:${hex.slice(0, 24)}`;
  } catch (_err) {
    return 'anon';
  }
}

export function enforceSameOrigin(request) {
  const fetchSite = (request.headers.get('Sec-Fetch-Site') || '').trim().toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  try {
    if (origin !== new URL(request.url).origin) {
      return jsonResponse({ error: 'forbidden_origin' }, 403);
    }
  } catch (_err) {
    // Ignore malformed URL
  }
  return null;
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isRiotApiConfigured(env) {
  return Boolean(env && typeof env.RIOT_API_KEY === 'string' && env.RIOT_API_KEY.trim());
}

export function isTrustedBotRequest(request, envOrKv) {
    if (!request || !envOrKv) return false;
    const expected = String(envOrKv.BOT_API_SECRET || envOrKv._env?.BOT_API_SECRET || '').trim();
    const provided = String(request.headers.get('X-Bot-Secret') || '').trim();
    if (!expected || !provided) return false;
    return constantTimeEqual(expected, provided);
}

export async function enforceWriteGuards(request, kv, endpointName, maxPerHour = 20) {
    const isBot = isTrustedBotRequest(request, kv);
    if (!isBot) {
        const originErr = enforceSameOrigin(request);
        if (originErr) return originErr;
    }

    const botDiscordId = isBot ? String(request.headers.get('X-Discord-User-Id') || '').trim() : '';
    const rawIp = getClientIp(request);
    const actorBucket = botDiscordId
        ? `discord:${botDiscordId}`
        : rawIp
            ? await hashActorIdentifier(rawIp, kv._env)
            : 'anon';
    const now = Date.now();
    const hourBucket = Math.floor(now / HOUR_MS);
    const resetAt = (hourBucket + 1) * HOUR_MS;
    const rlKey = `rl:${endpointName}:${hourBucket}:${actorBucket}`;

    try {
        const raw = await kv.get(rlKey);
        const used = Math.max(0, parseInt(raw || '0', 10) || 0);
        if (used >= maxPerHour) {
            return jsonResponse(
                {
                    error: 'rate_limited',
                    message: 'Too many requests this hour. Please wait a bit before trying again.',
                    limit: maxPerHour,
                    resetAt,
                    retryAfterMs: Math.max(1000, resetAt - now),
                },
                429
            );
        }
        await kv.put(rlKey, String(used + 1), { expirationTtl: RATE_LIMIT_TTL_SECONDS });
    } catch (_err) {
        // Fail open on transient KV read hiccups
    }

    return null;
}

export function getHarvestDayKey(nowMs, resetHourUtc = RESET_HOUR_UTC) {
  const shifted = new Date(nowMs - resetHourUtc * HOUR_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextResetAt(nowMs, resetHourUtc = RESET_HOUR_UTC) {
  const now = new Date(nowMs);
  const reset = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    resetHourUtc,
    0,
    0,
    0
  );
  return nowMs < reset ? reset : reset + 24 * HOUR_MS;
}

export const ACHIEVEMENT_IDS = Object.freeze({
  FIRST_SIN_SEALED: 'first_sin_sealed',
  WHISPER_LANTERN: 'whisper_lantern',
  IRON_REVENANT: 'iron_revenant',
  OATHSWORN_PIERCER: 'oathsworn_piercer',
  CHORUS_DEATHSINGER: 'chorus_deathsinger',
  SOVEREIGNS_DOMINION: 'sovereigns_dominion',
  RELENTLESS_HARVESTER: 'relentless_harvester',
  TWIN_HARVEST: 'twin_harvest',
  LAMBS_DENIAL: 'lambs_denial',
  TWICE_BOUND: 'twice_bound',
  ENCORE_DEATHSINGER: 'encore_deathsinger',
  DARK_SOVEREIGNS_CHOSEN: 'dark_sovereigns_chosen',
  HARBINGER_0333: 'harbinger_0333',
  STREAK_7_DAYS: 'streak_7_days',
  STREAK_30_DAYS: 'streak_30_days',
  MIRROR_WARD: 'mirror_ward',
  CHAIN_APPRENTICE: 'chain_apprentice',
  WORLD_REAPER: 'world_reaper',
  WISPING: 'wisping',
  FISHING_OF_THE_WISPING: 'fishing_of_the_wisping',
  SENTINEL_REDEEMER: 'sentinel_redeemer',
});

export const VALID_ACHIEVEMENT_IDS = new Set(Object.values(ACHIEVEMENT_IDS));

export const ACHIEVEMENT_ESSENCE_BY_TIER = Object.freeze({
  bronze: 1,
  silver: 2,
  gold: 3,
  mythic: 5,
});

export const DISCORD_BIND_BONUS_ESSENCE = 5;
export const RIOT_BIND_BONUS_ESSENCE = 5;

export const ACHIEVEMENT_TIER_BY_ID = Object.freeze({
  [ACHIEVEMENT_IDS.FIRST_SIN_SEALED]: 'bronze',
  [ACHIEVEMENT_IDS.WHISPER_LANTERN]: 'bronze',
  [ACHIEVEMENT_IDS.CHAIN_APPRENTICE]: 'bronze',
  [ACHIEVEMENT_IDS.WORLD_REAPER]: 'bronze',
  [ACHIEVEMENT_IDS.WISPING]: 'bronze',
  [ACHIEVEMENT_IDS.IRON_REVENANT]: 'silver',
  [ACHIEVEMENT_IDS.OATHSWORN_PIERCER]: 'silver',
  [ACHIEVEMENT_IDS.CHORUS_DEATHSINGER]: 'silver',
  [ACHIEVEMENT_IDS.SOVEREIGNS_DOMINION]: 'silver',
  [ACHIEVEMENT_IDS.STREAK_7_DAYS]: 'silver',
  [ACHIEVEMENT_IDS.MIRROR_WARD]: 'silver',
  [ACHIEVEMENT_IDS.SENTINEL_REDEEMER]: 'silver',
  [ACHIEVEMENT_IDS.RELENTLESS_HARVESTER]: 'gold',
  [ACHIEVEMENT_IDS.TWIN_HARVEST]: 'gold',
  [ACHIEVEMENT_IDS.LAMBS_DENIAL]: 'gold',
  [ACHIEVEMENT_IDS.TWICE_BOUND]: 'gold',
  [ACHIEVEMENT_IDS.STREAK_30_DAYS]: 'gold',
  [ACHIEVEMENT_IDS.FISHING_OF_THE_WISPING]: 'gold',
  [ACHIEVEMENT_IDS.ENCORE_DEATHSINGER]: 'mythic',
  [ACHIEVEMENT_IDS.DARK_SOVEREIGNS_CHOSEN]: 'mythic',
  [ACHIEVEMENT_IDS.HARBINGER_0333]: 'mythic',
});

export function getAchievementEssenceReward(achievementId) {
  const tier = ACHIEVEMENT_TIER_BY_ID[achievementId];
  return (tier && ACHIEVEMENT_ESSENCE_BY_TIER[tier]) || 0;
}

export function normalizeRewardedAchievements(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const id of raw) {
    if (typeof id === 'string' && VALID_ACHIEVEMENT_IDS.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function syncRetroactiveEssenceRewards(userRecord) {
  if (!userRecord || typeof userRecord !== 'object') {
    return { changed: false, essenceGained: 0, user: userRecord };
  }
  const achievements = normalizeAchievements(userRecord.achievements);
  const rewardedSet = new Set(normalizeRewardedAchievements(userRecord.rewardedAchievements));
  let gained = 0;
  let changed = false;

  for (const id of Object.keys(achievements)) {
    if (!rewardedSet.has(id)) {
      rewardedSet.add(id);
      gained += getAchievementEssenceReward(id);
      changed = true;
    }
  }

  let discordBindRewarded = Boolean(userRecord.discordBindRewarded);
  if (userRecord.discordId && !discordBindRewarded) {
    discordBindRewarded = true;
    gained += DISCORD_BIND_BONUS_ESSENCE;
    changed = true;
  }

  let riotBindRewarded = Boolean(userRecord.riotBindRewarded);
  if (userRecord.riotVerified && !riotBindRewarded) {
    riotBindRewarded = true;
    gained += RIOT_BIND_BONUS_ESSENCE;
    changed = true;
  }

  if (!changed) {
    return { changed: false, essenceGained: 0, user: userRecord };
  }

  const baseShop = normalizeShopState(userRecord.shop);
  const nextShop = gained > 0
    ? normalizeShopState({ ...baseShop, essence: baseShop.essence + gained })
    : baseShop;

  return {
    changed: true,
    essenceGained: gained,
    user: {
      ...userRecord,
      rewardedAchievements: Array.from(rewardedSet),
      discordBindRewarded,
      riotBindRewarded,
      shop: nextShop,
    },
  };
}

export function normalizeAchievements(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const id of VALID_ACHIEVEMENT_IDS) {
    const val = raw[id];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[id] = val;
    } else if (val === true) {
      out[id] = Date.now();
    }
  }
  return out;
}

export function normalizeUserStats(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const rawRituals = s.ritualCounts && typeof s.ritualCounts === 'object' ? s.ritualCounts : {};
  const ritualCounts = {};
  for (const rId of STANDARD_RITUAL_IDS) {
    ritualCounts[rId] = Math.max(0, Math.floor(Number(rawRituals[rId]) || 0));
  }
  const regionSet = new Set();
  if (Array.isArray(s.regionsHarvested)) {
    for (const reg of s.regionsHarvested) {
      const clean = String(reg || '').trim().toLowerCase();
      if (VALID_REGIONS.has(clean)) regionSet.add(clean);
    }
  }
  return {
    lifetimeSouls: Math.max(0, Math.floor(Number(s.lifetimeSouls) || 0)),
    dailySouls: Math.max(0, Math.floor(Number(s.dailySouls) || 0)),
    dailyDayKey: typeof s.dailyDayKey === 'string' ? s.dailyDayKey.slice(0, 16) : '',
    mordeWindowSouls: Math.max(0, Math.floor(Number(s.mordeWindowSouls) || 0)),
    viegoWitnessed: Boolean(s.viegoWitnessed),
    kindredWitnessed: Boolean(s.kindredWitnessed),
    sennaWitnessed: Boolean(s.sennaWitnessed),
    kalistaStreak: Math.max(0, Math.floor(Number(s.kalistaStreak) || 0)),
    karthusStreak: Math.max(0, Math.floor(Number(s.karthusStreak) || 0)),
    surgeKarthusCount: Math.max(0, Math.floor(Number(s.surgeKarthusCount) || 0)),
    surgeDayKey: typeof s.surgeDayKey === 'string' ? s.surgeDayKey.slice(0, 16) : '',
    dailyStreak: Math.max(0, Math.floor(Number(s.dailyStreak) || 0)),
    bestDailyStreak: Math.max(0, Math.floor(Number(s.bestDailyStreak) || 0)),
    lastStreakDayKey: typeof s.lastStreakDayKey === 'string' ? s.lastStreakDayKey.slice(0, 16) : '',
    ritualCounts,
    regionsHarvested: Array.from(regionSet),
    wispCount: Math.max(0, Math.min(2, Math.floor(Number(s.wispCount) || 0))),
    wispTrials: Math.max(0, Math.floor(Number(s.wispTrials) || 0)),
  };
}

export function computeNextDailyStreak(prevStats, nowMs = Date.now()) {
  const prev = normalizeUserStats(prevStats);
  const todayKey = getHarvestDayKey(nowMs, 0);
  const yesterdayKey = getHarvestDayKey(nowMs - 24 * HOUR_MS, 0);

  let count;
  let incremented;
  if (prev.lastStreakDayKey === todayKey && prev.dailyStreak > 0) {
    count = prev.dailyStreak;
    incremented = false;
  } else if (prev.lastStreakDayKey === yesterdayKey && prev.dailyStreak > 0) {
    count = prev.dailyStreak + 1;
    incremented = true;
  } else {
    count = 1;
    incremented = true;
  }
  const bestCount = Math.max(prev.bestDailyStreak, count);
  return { count, bestCount, lastDayKey: todayKey, incremented };
}

export function computeAchievementBonuses(achievements, stats, opts = {}) {
  const map = normalizeAchievements(achievements);
  const st = normalizeUserStats(stats);
  const unlockedSenna = Boolean(opts && opts.unlockedSenna);
  const hasFirstSin = Boolean(map[ACHIEVEMENT_IDS.FIRST_SIN_SEALED]);
  const hasIronRevenant = Boolean(map[ACHIEVEMENT_IDS.IRON_REVENANT]);
  const hasOathsworn = Boolean(map[ACHIEVEMENT_IDS.OATHSWORN_PIERCER]);
  const hasChorus = Boolean(map[ACHIEVEMENT_IDS.CHORUS_DEATHSINGER]);
  const hasSovereign = Boolean(map[ACHIEVEMENT_IDS.SOVEREIGNS_DOMINION]);
  const hasRelentless = Boolean(map[ACHIEVEMENT_IDS.RELENTLESS_HARVESTER]);
  const hasTwin = Boolean(map[ACHIEVEMENT_IDS.TWIN_HARVEST]);
  const hasLambsDenial = Boolean(map[ACHIEVEMENT_IDS.LAMBS_DENIAL]);
  const hasTwiceBound = Boolean(map[ACHIEVEMENT_IDS.TWICE_BOUND]);
  const hasEncore = Boolean(map[ACHIEVEMENT_IDS.ENCORE_DEATHSINGER]);
  const hasDarkSovereign = Boolean(map[ACHIEVEMENT_IDS.DARK_SOVEREIGNS_CHOSEN]);
  const hasHarbinger = Boolean(map[ACHIEVEMENT_IDS.HARBINGER_0333]);
  const hasStreak30 = Boolean(map[ACHIEVEMENT_IDS.STREAK_30_DAYS]);

  // Passive cleanup (v2.4.0): Bronze and minor Silver bonuses removed so the
  // 9-Item Shop drives buildcrafting. Mythic achievements grant +0.1% rare chance each.
  const rareChanceBonus = Number(
    (
      (hasEncore ? 0.001 : 0) +
      (hasDarkSovereign ? 0.001 : 0) +
      (hasHarbinger ? 0.001 : 0)
    ).toFixed(4)
  );
  const shieldReductionMs = hasTwiceBound ? 5 * 60 * 1000 : 0;
  const hourlyLimitBonus = Math.min(
    3,
    (hasRelentless ? 1 : 0) +
      (hasLambsDenial ? 1 : 0) +
      (hasStreak30 ? 1 : 0)
  );
  const viegoEchoBonus = 0;
  const twinHarvestChance = hasTwin ? 0.01 : 0;

  return {
    rareChanceBonus,
    shieldReductionMs,
    hourlyLimitBonus,
    viegoEchoBonus,
    twinHarvestChance,
    ironCladReceipt: hasIronRevenant,
    compendium: {
      thresh: hasFirstSin,
      mordekaiser: hasIronRevenant,
      kalista: hasOathsworn,
      karthus: hasChorus,
      viego: hasSovereign || st.viegoWitnessed,
      kindred: hasLambsDenial || st.kindredWitnessed,
      fiddlesticks: hasHarbinger,
      senna: unlockedSenna || st.sennaWitnessed,
    },
  };
}

export const SHOP_MAX_EQUIPPED = 3;
export const SHOP_COMING_SOON_SLOTS = 3;
export const DEATHS_DANCE_PER_REAP = 0.001;
export const SENNA_SECRET_ID = 'senna_unlock';
export const SENNA_UNLOCK_COST = 500;
export const SENNA_SECOND_HALF_ESSENCE = 1;
export const SENNA_ENCOUNTER_BONUS_SOULS = 1;
export const DAILY_STREAK_BONUS_ESSENCE = 5;

export const SHOP_ITEMS = Object.freeze([
  Object.freeze({
    id: 'essence_reaver',
    name: 'Essence Reaver',
    cost: 25,
    accent: '#38bdf8',
    shortStat: '+1 Essence / 3 reaps',
    description: 'Every 3rd valid harvest grants +1 bonus Mist Essence.',
  }),
  Object.freeze({
    id: 'the_collector',
    name: 'The Collector',
    cost: 55,
    accent: '#f59e0b',
    shortStat: '+3 Essence on last 2 quota',
    description: 'Your last 2 harvests of the hourly quota grant +3 Mist Essence each.',
  }),
  Object.freeze({
    id: 'ludens_echo',
    name: "Luden's Echo",
    cost: 40,
    accent: '#a78bfa',
    shortStat: '40% Wisp +2 Essence',
    description: 'Finished Wisp trials have a 40% chance to drop +2 Mist Essence.',
  }),
  Object.freeze({
    id: 'thornmail',
    name: 'Thornmail',
    cost: 55,
    accent: '#ef4444',
    shortStat: '+5 Essence / champion',
    description: 'Any champion encounter grants +5 Mist Essence.',
  }),
  Object.freeze({
    id: 'phantom_dancer',
    name: 'Phantom Dancer',
    cost: 35,
    accent: '#2de2b3',
    shortStat: '-20% Wisp respawn',
    description: 'Wisp trials respawn 20% faster.',
  }),
  Object.freeze({
    id: 'infinity_edge',
    name: 'Infinity Edge',
    cost: 130,
    accent: '#fbbf24',
    shortStat: '6% Double Harvest (+Twin = 7%)',
    description: 'Every valid harvest has a 6% chance to double souls and Mist Essence (stacks additively with Twin Harvest for 7%).',
  }),
  Object.freeze({
    id: 'rabadons_deathcap',
    name: "Rabadon's Deathcap",
    cost: 130,
    accent: '#c084fc',
    shortStat: '+2 Hourly Reap Limit',
    description: 'Grants +2 permanent Hourly Reap Limit while equipped.',
  }),
  Object.freeze({
    id: 'deaths_dance',
    name: "Death's Dance",
    cost: 75,
    accent: '#fb7185',
    shortStat: '+0.1% rare / hourly reap',
    description: 'Every reap in the current clock hour grants +0.1% rare encounter chance (resets on the hour).',
  }),
  Object.freeze({
    id: 'seraphs_embrace',
    name: "Seraph's Embrace",
    cost: 90,
    accent: '#60a5fa',
    shortStat: '+1 Soul / 7 reaps',
    description: 'Every 7 valid harvests grants +1 bonus soul.',
  }),
]);

export const SHOP_ITEM_MAP = new Map(SHOP_ITEMS.map((item) => [item.id, item]));

export function normalizeShopState(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const essence = Math.max(0, Math.floor(Number(src.essence) || 0));

  const ownedSet = new Set();
  if (Array.isArray(src.ownedItems)) {
    for (const id of src.ownedItems) {
      const clean = String(id || '').trim();
      if (SHOP_ITEM_MAP.has(clean)) ownedSet.add(clean);
    }
  }
  const ownedItems = Array.from(ownedSet);

  const equippedItems = [];
  const equippedSeen = new Set();
  if (Array.isArray(src.equippedItems)) {
    for (const id of src.equippedItems) {
      if (equippedItems.length >= SHOP_MAX_EQUIPPED) break;
      const clean = String(id || '').trim();
      if (ownedSet.has(clean) && !equippedSeen.has(clean)) {
        equippedItems.push(clean);
        equippedSeen.add(clean);
      }
    }
  }

  const rawItemState =
    src.itemState && typeof src.itemState === 'object' && !Array.isArray(src.itemState)
      ? src.itemState
      : {};
  const itemState = {
    essenceReaverCount: Math.max(0, Math.floor(Number(rawItemState.essenceReaverCount) || 0)),
    seraphsCount: Math.max(0, Math.floor(Number(rawItemState.seraphsCount) || 0)),
    deathsDanceHourBucket: Math.max(0, Math.floor(Number(rawItemState.deathsDanceHourBucket) || 0)),
    deathsDanceStacks: Math.max(0, Math.floor(Number(rawItemState.deathsDanceStacks) || 0)),
    lastFiddleThornmailDay:
      typeof rawItemState.lastFiddleThornmailDay === 'string'
        ? rawItemState.lastFiddleThornmailDay.slice(0, 16)
        : '',
  };

  const unlockedSenna = Boolean(src.unlockedSenna);

  return { essence, ownedItems, equippedItems, itemState, unlockedSenna };
}

export function isSennaUnlocked(userOrShop) {
  if (!userOrShop || typeof userOrShop !== 'object') return false;
  return Boolean(userOrShop.unlockedSenna || (userOrShop.shop && userOrShop.shop.unlockedSenna));
}

export function hasEquippedItem(shop, itemId) {
  if (!shop || !Array.isArray(shop.equippedItems)) return false;
  return shop.equippedItems.includes(itemId);
}

export function getShopHourlyBonus(shop) {
  return hasEquippedItem(shop, 'rabadons_deathcap') ? 2 : 0;
}

export function getDeathsDanceRareBonus(shop, nowMs = Date.now()) {
  if (!hasEquippedItem(shop, 'deaths_dance')) return 0;
  const hourBucket = Math.floor(nowMs / HOUR_MS);
  const st = shop && shop.itemState ? shop.itemState : {};
  if (st.deathsDanceHourBucket !== hourBucket) return 0;
  const stacks = Math.max(0, Math.floor(Number(st.deathsDanceStacks) || 0));
  return Number((stacks * DEATHS_DANCE_PER_REAP).toFixed(6));
}

export async function grantUserAchievement(kv, userRecord, achievementId, nowMs = Date.now()) {
  if (!kv || !userRecord || !userRecord.usernameKey || !VALID_ACHIEVEMENT_IDS.has(achievementId)) {
    return { granted: false, essenceGained: 0, user: userRecord };
  }
  const existing = normalizeAchievements(userRecord.achievements);
  if (existing[achievementId]) {
    return { granted: false, essenceGained: 0, user: userRecord };
  }
  const essenceGained = getAchievementEssenceReward(achievementId);
  const rewardedSet = new Set(normalizeRewardedAchievements(userRecord.rewardedAchievements));
  rewardedSet.add(achievementId);
  const currentShop = normalizeShopState(userRecord.shop);
  const nextShop = essenceGained > 0
    ? normalizeShopState({ ...currentShop, essence: currentShop.essence + essenceGained })
    : currentShop;
  const updated = {
    ...userRecord,
    achievements: {
      ...existing,
      [achievementId]: nowMs,
    },
    rewardedAchievements: Array.from(rewardedSet),
    shop: nextShop,
  };
  await kv.put(`user:${updated.usernameKey}`, JSON.stringify(updated));
  return { granted: true, essenceGained, user: updated };
}

export function toPublicSoulRecord(record, defaultCooldownMs = HOUR_MS) {
  if (!record) return null;
  const shieldUntil =
    typeof record.shieldUntil === 'number' && record.shieldUntil > 0
      ? record.shieldUntil
      : typeof record.reapedAt === 'number'
        ? record.reapedAt + defaultCooldownMs
        : 0;
  return {
    key: record.key,
    riotId: record.riotId,
    region: record.region || null,
    reapedAt: record.reapedAt,
    shieldUntil,
    shieldType: record.shieldType || 'standard',
    protectedBy: record.protectedBy || null,
    protectedAt: typeof record.protectedAt === 'number' ? record.protectedAt : null,
    lastRitual: record.lastRitual || 'lantern',
  };
}
