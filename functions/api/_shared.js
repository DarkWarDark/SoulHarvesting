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
    _fallbackKv: fallbackKv,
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
 * Batch-fetches multiple keys in a single SQLite `IN (...)` query on D1,
 * falling back to parallel `kv.get()` for MockKV, legacy KV, or legacy backfill misses.
 */
export async function kvGetMany(kv, keys) {
  const list = Array.isArray(keys) ? keys : [];
  if (!kv || !list.length) return list.map(() => null);
  const norm = list.map((k) => String(k || ''));
  if (kv._d1 && typeof kv._d1.prepare === 'function') {
    const unique = Array.from(new Set(norm.filter(Boolean)));
    if (!unique.length) return norm.map(() => null);
    const placeholders = unique.map(() => '?').join(', ');
    const stmt = kv._d1
      .prepare(`SELECT key, value, expires_at FROM kv_store WHERE key IN (${placeholders})`)
      .bind(...unique);
    if (stmt && typeof stmt.all === 'function') {
      const now = Date.now();
      const result = await stmt.all();
      const rows = (result && Array.isArray(result.results)) ? result.results : [];
      const map = new Map();
      for (const row of rows) {
        if (!row || !row.key) continue;
        if (typeof row.expires_at === 'number' && row.expires_at > 0 && row.expires_at <= now) {
          kv._d1.prepare('DELETE FROM kv_store WHERE key = ?').bind(row.key).run().catch(() => {});
          continue;
        }
        map.set(row.key, row.value);
      }
      if (kv._fallbackKv && typeof kv._fallbackKv.get === 'function') {
        const misses = unique.filter((k) => !map.has(k));
        if (misses.length) {
          const backfilled = await Promise.all(misses.map((k) => kv.get(k)));
          for (let i = 0; i < misses.length; i++) {
            if (backfilled[i] !== null && backfilled[i] !== undefined) {
              map.set(misses[i], backfilled[i]);
            }
          }
        }
      }
      return norm.map((k) => (k && map.has(k) ? map.get(k) : null));
    }
  }
  return Promise.all(norm.map((k) => (k ? kv.get(k) : Promise.resolve(null))));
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
        const consumed = await tryConsumeHourlyQuota(kv, rlKey, maxPerHour, RATE_LIMIT_TTL_SECONDS);
        if (!consumed.ok) {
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
  THRICE_ARSENAL: 'thrice_arsenal',
  FISHING_OF_THE_WISPING: 'fishing_of_the_wisping',
  SENTINEL_REDEEMER: 'sentinel_redeemer',
  UNKILLABLE_DEMON_KING: 'unkillable_demon_king',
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
  [ACHIEVEMENT_IDS.THRICE_ARSENAL]: 'bronze',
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
  [ACHIEVEMENT_IDS.UNKILLABLE_DEMON_KING]: 'mythic',
});

export const ACHIEVEMENT_ESSENCE_OVERRIDES = Object.freeze({
  [ACHIEVEMENT_IDS.UNKILLABLE_DEMON_KING]: 10,
});

export function getAchievementEssenceReward(achievementId) {
  if (Object.prototype.hasOwnProperty.call(ACHIEVEMENT_ESSENCE_OVERRIDES, achievementId)) {
    return ACHIEVEMENT_ESSENCE_OVERRIDES[achievementId];
  }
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

  const baseShopCheck = normalizeShopState(userRecord.shop, userRecord.upgrades);
  if (
    baseShopCheck.equippedItems.length >= 3 &&
    !achievements[ACHIEVEMENT_IDS.THRICE_ARSENAL]
  ) {
    achievements[ACHIEVEMENT_IDS.THRICE_ARSENAL] = Date.now();
    changed = true;
  }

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

  const baseShop = normalizeShopState(userRecord.shop, userRecord.upgrades);
  const nextShop = gained > 0
    ? normalizeShopState({ ...baseShop, essence: baseShop.essence + gained }, baseShop.upgrades)
    : baseShop;

  return {
    changed: true,
    essenceGained: gained,
    user: {
      ...userRecord,
      achievements,
      rewardedAchievements: Array.from(rewardedSet),
      discordBindRewarded,
      riotBindRewarded,
      shop: nextShop,
      upgrades: nextShop.upgrades,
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
    wispCount: Math.max(0, Math.min(3, Math.floor(Number(s.wispCount) || 0))),
    wispTrials: Math.max(0, Math.floor(Number(s.wispTrials) || 0)),
  };
}

export function computeNextDailyStreak(prevStats, nowMs = Date.now(), shop = null) {
  const prev = normalizeUserStats(prevStats);
  const todayKey = getHarvestDayKey(nowMs, 0);
  const yesterdayKey = getHarvestDayKey(nowMs - 24 * HOUR_MS, 0);
  const DAY_MS = 24 * HOUR_MS;

  const hasZhonya = Boolean(shop && hasEquippedItem(shop, 'zhonyas_hourglass'));
  const nextItemState = shop && shop.itemState ? { ...shop.itemState } : null;

  // Auto-recharge Zhonya's Hourglass if its 3-day cooldown has elapsed
  let zhonyaRecharged = false;
  if (hasZhonya && nextItemState && nextItemState.zhonyaRechargeAt > 0 && nowMs >= nextItemState.zhonyaRechargeAt) {
    nextItemState.zhonyaCharges = 3;
    nextItemState.zhonyaRechargeAt = 0;
    nextItemState.zhonyaConsecutiveDays = 0;
    zhonyaRecharged = true;
  }

  let dayDiff = -1;
  if (prev.lastStreakDayKey && /^\d{4}-\d{2}-\d{2}$/.test(prev.lastStreakDayKey)) {
    const todayUtcMs = Date.parse(`${todayKey}T00:00:00Z`);
    const prevUtcMs = Date.parse(`${prev.lastStreakDayKey}T00:00:00Z`);
    if (Number.isFinite(todayUtcMs) && Number.isFinite(prevUtcMs)) {
      dayDiff = Math.round((todayUtcMs - prevUtcMs) / DAY_MS);
    }
  }

  let count;
  let incremented;
  let zhonyaProtected = false;
  let missedDaysProtected = 0;

  if ((prev.lastStreakDayKey === todayKey || dayDiff === 0) && prev.dailyStreak > 0) {
    count = prev.dailyStreak;
    incremented = false;
  } else if ((prev.lastStreakDayKey === yesterdayKey || dayDiff === 1) && prev.dailyStreak > 0) {
    count = prev.dailyStreak + 1;
    incremented = true;
    if (hasZhonya && nextItemState && (nextItemState.zhonyaRechargeAt > 0 || nextItemState.zhonyaCharges < 3)) {
      nextItemState.zhonyaConsecutiveDays = Math.min(3, (Number(nextItemState.zhonyaConsecutiveDays) || 0) + 1);
      if (nextItemState.zhonyaConsecutiveDays >= 3) {
        nextItemState.zhonyaCharges = 3;
        nextItemState.zhonyaRechargeAt = 0;
        nextItemState.zhonyaConsecutiveDays = 0;
        zhonyaRecharged = true;
      }
    }
  } else if (dayDiff > 1 && prev.dailyStreak > 0) {
    const missedDays = dayDiff - 1;
    if (
      hasZhonya &&
      nextItemState &&
      nextItemState.zhonyaRechargeAt === 0 &&
      missedDays <= 3 &&
      nextItemState.zhonyaCharges >= missedDays
    ) {
      count = prev.dailyStreak + 1;
      incremented = true;
      zhonyaProtected = true;
      missedDaysProtected = missedDays;
      nextItemState.zhonyaCharges = Math.max(0, nextItemState.zhonyaCharges - missedDays);
      if (nextItemState.zhonyaCharges <= 0) {
        nextItemState.zhonyaCharges = 0;
        nextItemState.zhonyaRechargeAt = nowMs + 3 * DAY_MS;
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
  const bestCount = Math.max(prev.bestDailyStreak, count);
  return {
    count,
    bestCount,
    lastDayKey: todayKey,
    incremented,
    zhonyaProtected,
    zhonyaRecharged,
    missedDaysProtected,
    nextItemState,
  };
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

export const SHOP_BASE_SLOTS = 3;
export const SHOP_SLOT4_UNLOCK_REAPS = 50;
export const SHOP_MAX_UNLOCKABLE_SLOTS = 4;
export const SHOP_MAX_EQUIPPED = 3;
export const SHOP_COMING_SOON_SLOTS = 2;
export const DEATHS_DANCE_PER_REAP = 0.0015;
export const SENNA_SECRET_ID = 'senna_unlock';
export const SENNA_UNLOCK_COST = 500;
export const SENNA_SECOND_HALF_ESSENCE = 1;
export const SENNA_ENCOUNTER_BONUS_SOULS = 1;
export const DAILY_STREAK_BONUS_ESSENCE = 5;
export const SUNFIRE_INTERVAL_MS = 5 * 60 * 1000;
export const SUNFIRE_MIN_SERVER_GAP_MS = 295 * 1000;
export const SUNFIRE_MAX_CLAIMS_PER_HOUR = 10;
export const ZHONYA_MAX_CHARGES = 3;
export const ZHONYA_RECHARGE_DAYS = 3;
export const ARDENT_CENSER_INTERVAL_MS = 15000;
export const ARDENT_CENSER_LIFETIME_MS = 2000;
export const ARDENT_CENSER_WISP_ESSENCE = 1;
export const THORNMAIL_RARE_BONUS = 0;
export const PHANTOM_DANCER_WISP_COOLDOWN_REDUCTION_MS = 10 * 1000;
export const SERAPHS_TRIGGER_REAPS = 6;
export const MURAMANA_TRANSFORM_STACKS = 25;
export const HUBRIS_MAX_STACKS = 10;
export const HUBRIS_CRIT_PER_STACK = 0.005;
export const HUBRIS_KINDRED_PER_STACK = 0.01;
export const MURAMANA_RARE_BONUS = 0.01;
export const MURAMANA_TWIN_CHANCE = 0.01;

export const HEXPLATE_MODES = Object.freeze([
  'twin_flux',
  'essence_surge',
  'soul_conduit',
  'omen_pulse',
]);

export const HEXPLATE_MODE_META = Object.freeze({
  twin_flux: Object.freeze({
    id: 'twin_flux',
    name: 'Twin Flux',
    shortLabel: '+4% Crit',
    charges: 0,
  }),
  essence_surge: Object.freeze({
    id: 'essence_surge',
    name: 'Essence Surge',
    shortLabel: '+3 Ess (5x)',
    charges: 5,
  }),
  soul_conduit: Object.freeze({
    id: 'soul_conduit',
    name: 'Soul Conduit',
    shortLabel: '+1 Soul (5x)',
    charges: 5,
  }),
  omen_pulse: Object.freeze({
    id: 'omen_pulse',
    name: 'Omen Pulse',
    shortLabel: '+3.0% Rare',
    charges: 0,
  }),
});

export function getShopMaxEquipped(userOrStatsOrCount) {
  let count = 0;
  if (typeof userOrStatsOrCount === 'number' && Number.isFinite(userOrStatsOrCount)) {
    count = Math.max(0, Math.floor(userOrStatsOrCount));
  } else if (userOrStatsOrCount && typeof userOrStatsOrCount === 'object') {
    if (userOrStatsOrCount.stats && typeof userOrStatsOrCount.stats === 'object') {
      count = Math.max(0, Math.floor(Number(userOrStatsOrCount.stats.lifetimeSouls) || 0));
    } else if (typeof userOrStatsOrCount.lifetimeSouls === 'number') {
      count = Math.max(0, Math.floor(userOrStatsOrCount.lifetimeSouls));
    }
  }
  return count >= SHOP_SLOT4_UNLOCK_REAPS ? SHOP_MAX_UNLOCKABLE_SLOTS : SHOP_BASE_SLOTS;
}

export const SHOP_ITEMS = Object.freeze([
  Object.freeze({
    id: 'cull',
    name: 'Cull',
    cost: 10,
    accent: '#eab308',
    shortStat: 'Starter Item',
    description: '+1 Mist Essence every 5th harvest. After 15 reaps, grants a 1x per account +10 Mist Essence bonus and disables the cashout.',
  }),
  Object.freeze({
    id: 'essence_reaver',
    name: 'Essence Reaver',
    cost: 25,
    accent: '#38bdf8',
    shortStat: 'Early Item',
    description: 'Every 3rd harvest grants +1 Mist Essence.',
  }),
  Object.freeze({
    id: 'phantom_dancer',
    name: 'Phantom Dancer',
    cost: 25,
    accent: '#2de2b3',
    shortStat: 'Wisp Item',
    description: 'Wisp Trials spawn 25% faster and reduce trial completion cooldown by 10s.',
  }),
  Object.freeze({
    id: 'ludens_echo',
    name: "Luden's Echo",
    cost: 30,
    accent: '#a78bfa',
    shortStat: 'Wisp Item',
    description: 'Upgrades the 50% Wisp Trial Essence drop from +1 to +3 Mist Essence.',
  }),
  Object.freeze({
    id: 'the_collector',
    name: 'The Collector',
    cost: 50,
    accent: '#f59e0b',
    shortStat: 'Essence Item',
    description: '+1% Crit Chance. Your last 2 hourly harvests grant +3 Mist Essence each.',
  }),
  Object.freeze({
    id: 'thornmail',
    name: 'Thornmail',
    cost: 50,
    accent: '#ef4444',
    shortStat: 'Encounter Item',
    description: '+0.5% Rare Chance. Any champion encounter grants +6 Mist Essence.',
  }),
  Object.freeze({
    id: 'ardent_censer',
    name: 'Ardent Censer',
    cost: 60,
    accent: '#34d399',
    shortStat: 'Wisp Item',
    description: 'Spawns 2 Wisps per event (+15s interval), extends Wisp flight by +2s, and grants +1 Mist Essence per Wisp Trial.',
  }),
  Object.freeze({
    id: 'deaths_dance',
    name: "Death's Dance",
    cost: 70,
    accent: '#fb7185',
    shortStat: 'Scaling Item',
    description: 'Each harvest this clock hour grants +0.15% Rare Chance (resets hourly).',
  }),
  Object.freeze({
    id: 'sunfire_cape',
    name: 'Sunfire Aegis',
    cost: 70,
    accent: '#f97316',
    shortStat: 'Passive Item',
    description: 'Every 5m of active visible tab time grants +1 Mist Essence (10/hr cap).',
  }),
  Object.freeze({
    id: 'frozen_heart',
    name: 'Frozen Heart',
    cost: 75,
    accent: '#60a5fa',
    shortStat: 'Wisp Item',
    description: 'Wisp Trials need 4 catches, granting +3 Mist Essence and +1.5% Rare Chance on your next harvest.',
  }),
  Object.freeze({
    id: 'shadowflame',
    name: 'Shadowflame',
    cost: 85,
    accent: '#c084fc',
    shortStat: 'Surge Item',
    description: '+3% Crit Chance. During Black Mist Surge, Realm of Death ritual reaps grant +2 Mist Essence.',
  }),
  Object.freeze({
    id: 'seraphs_embrace',
    name: "Seraph's Embrace",
    cost: 90,
    accent: '#60a5fa',
    shortStat: 'Soul Item',
    description: 'Every 6 harvests grants +1 Bonus Soul.',
  }),
  Object.freeze({
    id: 'experimental_hexplate',
    name: 'Experimental Hexplate',
    cost: 90,
    accent: '#22d3ee',
    shortStat: 'Modular Item',
    description: 'Locks 1 hourly mode: +4% Crit Chance, +3% Rare Chance, or +3 Mist Essence / +1 Bonus Soul for your first 5 reaps.',
  }),
  Object.freeze({
    id: 'sundered_sky',
    name: 'Sundered Sky',
    cost: 100,
    accent: '#fb923c',
    shortStat: 'Opener Item',
    description: '+1% Rare Chance. Your 1st harvest each hour guarantees Crit and doubles Rare Chance. Other Crits grant +1 Mist Essence.',
  }),
  Object.freeze({
    id: 'trinity_force',
    name: 'Trinity Force',
    cost: 110,
    accent: '#facc15',
    shortStat: 'Combo Item',
    description: 'Use 3 different standard rituals in a row for +4 Mist Essence. Repeating resets the cycle.',
  }),
  Object.freeze({
    id: 'muramana',
    name: 'Manamune',
    transformedName: 'Muramana',
    cost: 110,
    accent: '#38bdf8',
    transformedAccent: '#fbbf24',
    shortStat: 'Scaling Item',
    description: 'Transforms at 25 harvests: +1% Rare Chance, +1% Crit Chance, and +1 Mist Essence every 2nd harvest. Keeps stacks when sold.',
  }),
  Object.freeze({
    id: 'infinity_edge',
    name: 'Infinity Edge',
    cost: 130,
    accent: '#fbbf24',
    shortStat: 'Crit Item',
    description: '+7% Crit Chance while equipped.',
  }),
  Object.freeze({
    id: 'rabadons_deathcap',
    name: "Rabadon's Deathcap",
    cost: 130,
    accent: '#c084fc',
    shortStat: 'Quota Item',
    description: '+2 Hourly Reap Limit while equipped. Your last hourly reap grants +1 Mist Essence.',
  }),
  Object.freeze({
    id: 'hubris',
    name: 'Hubris',
    cost: 150,
    accent: '#ef4444',
    shortStat: 'Snowball Item',
    description: 'Gains +1 stack per reap (max 10): +0.5% Crit Chance & +1% Kindred odds per stack. At 6+ stacks, grants +1 Mist Essence per reap. Champions pay +1 Mist Essence per 2 stacks. Kindred halves 10 stacks to 5, or resets lower stacks to 0.',
  }),
  Object.freeze({
    id: 'zhonyas_hourglass',
    name: "Zhonya's Hourglass",
    cost: 150,
    isRelic: true,
    accent: '#fbbf24',
    shortStat: 'Relic Item',
    description: 'Relic slot (no active slot used). Protects your daily streak for 3 missed days, then recharges.',
  }),
]);

export const SHOP_ITEM_MAP = new Map(SHOP_ITEMS.map((item) => [item.id, item]));

export const SHOP_UPGRADES = Object.freeze([
  Object.freeze({
    id: 'sanctum_cosmetics',
    name: 'Sanctum Cosmetics',
    accent: '#f472b6',
    tiers: Object.freeze([50, 100, 150]),
    tierLabels: Object.freeze(['Obsidian Mist', 'Shadow Sovereign', 'Crimson Ward']),
    borderIds: Object.freeze(['obsidian_mist', 'shadow_sovereign', 'crimson_ward']),
    shortStat: 'Card Borders',
    description: 'Permanent borders for Receipt Cards & Story Posters.',
  }),
  Object.freeze({
    id: 'wisp_magnet',
    name: 'Wisp Magnet',
    accent: '#2de2b3',
    tiers: Object.freeze([60, 120, 200]),
    shortStat: '+2s Wisps',
    description: 'Drifting Wisps stay on screen longer (up to +6s).',
  }),
  Object.freeze({
    id: 'mist_mastery',
    name: 'Mist Mastery',
    accent: '#a78bfa',
    tiers: Object.freeze([120, 250, 450]),
    shortStat: '+0.1% Rare',
    description: 'Permanent rare encounter chance boost (+0.3% max).',
  }),
  Object.freeze({
    id: 'lantern_capacity',
    name: 'Lantern Capacity',
    accent: '#fbbf24',
    tiers: Object.freeze([180, 360]),
    shortStat: '+1 Cap',
    description: 'Permanently raises your hourly reap limit (+2 max).',
  }),
  Object.freeze({
    id: 'twin_echo',
    name: 'Twin Echo',
    accent: '#34d399',
    tiers: Object.freeze([220, 480]),
    shortStat: '+0.5% Crit',
    description: 'Permanent +0.5% Crit Chance per tier (+1.0% max).',
  }),
]);

export const SHOP_UPGRADE_MAP = new Map(SHOP_UPGRADES.map((u) => [u.id, u]));

export const VALID_COSMETIC_BORDERS = new Set(['none', 'obsidian_mist', 'shadow_sovereign', 'crimson_ward']);

export function normalizeUpgrades(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const clamp = (val, max) => Math.max(0, Math.min(max, Math.floor(Number(val) || 0)));
  const cosmeticsTier = clamp(src.sanctum_cosmetics, 3);
  const borderIds = ['obsidian_mist', 'shadow_sovereign', 'crimson_ward'];
  const unlockedBorders = new Set(['none', ...borderIds.slice(0, cosmeticsTier)]);
  const rawBorder = String(src.activeCosmeticBorder || 'none').trim();
  const activeCosmeticBorder = unlockedBorders.has(rawBorder) ? rawBorder : 'none';
  return {
    lantern_capacity: clamp(src.lantern_capacity, 2),
    wisp_magnet: clamp(src.wisp_magnet, 3),
    mist_mastery: clamp(src.mist_mastery, 3),
    twin_echo: clamp(src.twin_echo, 2),
    sanctum_cosmetics: cosmeticsTier,
    activeCosmeticBorder,
  };
}

export function resolveHexplateState(itemState, nowMs = Date.now(), randFn = Math.random) {
  const st = itemState && typeof itemState === 'object' ? { ...itemState } : {};
  const hourBucket = Math.floor(nowMs / HOUR_MS);
  const validMode = HEXPLATE_MODES.includes(st.hexplateMode);
  if (st.hexplateHour === hourBucket && validMode) {
    return {
      changed: false,
      hourBucket,
      mode: st.hexplateMode,
      chargesUsed: Math.max(0, Math.min(5, Math.floor(Number(st.hexplateChargesUsed) || 0))),
      itemState: st,
    };
  }
  const idx = Math.floor(randFn() * HEXPLATE_MODES.length);
  const mode = HEXPLATE_MODES[Math.max(0, Math.min(HEXPLATE_MODES.length - 1, idx))];
  st.hexplateHour = hourBucket;
  st.hexplateMode = mode;
  st.hexplateChargesUsed = 0;
  return {
    changed: true,
    hourBucket,
    mode,
    chargesUsed: 0,
    itemState: st,
  };
}

export function normalizeShopState(raw, fallbackUpgrades = null) {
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
      if (equippedItems.length >= SHOP_MAX_UNLOCKABLE_SLOTS) break;
      const clean = String(id || '').trim();
      const meta = SHOP_ITEM_MAP.get(clean);
      if (meta && !meta.isRelic && ownedSet.has(clean) && !equippedSeen.has(clean)) {
        equippedItems.push(clean);
        equippedSeen.add(clean);
      }
    }
  }

  const rawItemState =
    src.itemState && typeof src.itemState === 'object' && !Array.isArray(src.itemState)
      ? src.itemState
      : {};
  const rawTrinity = Array.isArray(rawItemState.trinityHistory) ? rawItemState.trinityHistory : [];
  const trinityHistory = [];
  for (const rId of rawTrinity) {
    const clean = String(rId || '').trim();
    if (STANDARD_RITUAL_IDS.includes(clean) && !trinityHistory.includes(clean) && trinityHistory.length < 3) {
      trinityHistory.push(clean);
    }
  }
  const rawAltMode = String(rawItemState.hexplateMode || '').trim();
  const itemState = {
    essenceReaverCount: Math.max(0, Math.floor(Number(rawItemState.essenceReaverCount) || 0)),
    seraphsCount: Math.max(0, Math.floor(Number(rawItemState.seraphsCount) || 0)),
    deathsDanceHourBucket: Math.max(0, Math.floor(Number(rawItemState.deathsDanceHourBucket) || 0)),
    deathsDanceStacks: Math.max(0, Math.floor(Number(rawItemState.deathsDanceStacks) || 0)),
    lastFiddleThornmailDay:
      typeof rawItemState.lastFiddleThornmailDay === 'string'
        ? rawItemState.lastFiddleThornmailDay.slice(0, 16)
        : '',
    cullCount: Math.max(0, Math.floor(Number(rawItemState.cullCount) || 0)),
    cullClaimed: Boolean(rawItemState.cullClaimed),
    frozenHeartRareBuff: Boolean(rawItemState.frozenHeartRareBuff),
    goldenFrenzyCharges: Math.max(0, Math.min(3, Math.floor(Number(rawItemState.goldenFrenzyCharges) || 0))),
    goldenEssenceX3: Boolean(rawItemState.goldenEssenceX3),
    goldenGuaranteedChamp: Boolean(rawItemState.goldenGuaranteedChamp),
    lastGoldenSoulAt: Math.max(0, Math.floor(Number(rawItemState.lastGoldenSoulAt) || 0)),
    sunfireHourBucket: Math.max(0, Math.floor(Number(rawItemState.sunfireHourBucket) || 0)),
    sunfireClaimsThisHour: Math.max(0, Math.min(SUNFIRE_MAX_CLAIMS_PER_HOUR, Math.floor(Number(rawItemState.sunfireClaimsThisHour) || 0))),
    sunfireLastClaimAt: Math.max(0, Math.floor(Number(rawItemState.sunfireLastClaimAt) || 0)),
    sunfireAccumMs: Math.max(0, Math.min(SUNFIRE_INTERVAL_MS, Math.floor(Number(rawItemState.sunfireAccumMs) || 0))),
    trinityHistory,
    hexplateHour: Math.max(0, Math.floor(Number(rawItemState.hexplateHour) || 0)),
    hexplateMode: HEXPLATE_MODES.includes(rawAltMode) ? rawAltMode : '',
    hexplateChargesUsed: Math.max(0, Math.min(5, Math.floor(Number(rawItemState.hexplateChargesUsed) || 0))),
    sunderedSkyLastHour: Math.max(0, Math.floor(Number(rawItemState.sunderedSkyLastHour) || 0)),
    zhonyaCharges:
      rawItemState.zhonyaCharges === undefined || rawItemState.zhonyaCharges === null
        ? 0
        : Math.max(0, Math.min(ZHONYA_MAX_CHARGES, Math.floor(Number(rawItemState.zhonyaCharges) || 0))),
    zhonyaRechargeAt: Math.max(0, Math.floor(Number(rawItemState.zhonyaRechargeAt) || 0)),
    zhonyaConsecutiveDays: Math.max(0, Math.min(3, Math.floor(Number(rawItemState.zhonyaConsecutiveDays) || 0))),
    muramanaStacks: Math.max(0, Math.min(MURAMANA_TRANSFORM_STACKS, Math.floor(Number(rawItemState.muramanaStacks) || 0))),
    muramanaParity: Boolean(rawItemState.muramanaParity),
    hubrisStacks: Math.max(0, Math.min(HUBRIS_MAX_STACKS, Math.floor(Number(rawItemState.hubrisStacks) || 0))),
  };

  const upgrades = normalizeUpgrades(src.upgrades || fallbackUpgrades);
  const unlockedSenna = Boolean(src.unlockedSenna);

  return { essence, ownedItems, equippedItems, itemState, upgrades, unlockedSenna };
}

export function isSennaUnlocked(userOrShop) {
  if (!userOrShop || typeof userOrShop !== 'object') return false;
  return Boolean(userOrShop.unlockedSenna || (userOrShop.shop && userOrShop.shop.unlockedSenna));
}

export function hasEquippedItem(shop, itemId) {
  if (!shop || typeof shop !== 'object') return false;
  const meta = SHOP_ITEM_MAP.get(itemId);
  if (meta && meta.isRelic) {
    return Array.isArray(shop.ownedItems) && shop.ownedItems.includes(itemId);
  }
  return Array.isArray(shop.equippedItems) && shop.equippedItems.includes(itemId);
}

export function isMuramanaTransformed(shop) {
  return Boolean(
    shop &&
    shop.itemState &&
    Math.floor(Number(shop.itemState.muramanaStacks) || 0) >= MURAMANA_TRANSFORM_STACKS
  );
}

export function getUpgradeTier(shopOrUpgrades, upgradeId) {
  if (!shopOrUpgrades || typeof shopOrUpgrades !== 'object') return 0;
  const upg = shopOrUpgrades.upgrades && typeof shopOrUpgrades.upgrades === 'object'
    ? shopOrUpgrades.upgrades
    : shopOrUpgrades;
  return Math.max(0, Math.floor(Number(upg[upgradeId]) || 0));
}

export function getShopHourlyBonus(shop) {
  const rabadonBonus = hasEquippedItem(shop, 'rabadons_deathcap') ? 2 : 0;
  const lanternBonus = getUpgradeTier(shop, 'lantern_capacity');
  return rabadonBonus + lanternBonus;
}

export function getUpgradeRareBonus(shop) {
  return Number((getUpgradeTier(shop, 'mist_mastery') * 0.001).toFixed(6));
}

export function getUpgradeTwinChance(shop) {
  return Number((getUpgradeTier(shop, 'twin_echo') * 0.005).toFixed(6));
}

export function getActiveCosmeticBorder(shop) {
  const upg = normalizeUpgrades(shop && shop.upgrades ? shop.upgrades : null);
  return upg.activeCosmeticBorder || 'none';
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
  const currentShop = normalizeShopState(userRecord.shop, userRecord.upgrades);
  const nextShop = essenceGained > 0
    ? normalizeShopState({ ...currentShop, essence: currentShop.essence + essenceGained }, currentShop.upgrades)
    : currentShop;
  const updated = {
    ...userRecord,
    achievements: {
      ...existing,
      [achievementId]: nowMs,
    },
    rewardedAchievements: Array.from(rewardedSet),
    shop: nextShop,
    upgrades: nextShop.upgrades,
  };
  await kv.put(`user:${updated.usernameKey}`, JSON.stringify(updated));
  return { granted: true, essenceGained, user: updated };
}

export const DAILY_CONTRACT_SINS = Object.freeze([
  '0/10 Powerspike',
  'Stole Cannon',
  'Blames Jungler',
  'AFK Under Tower',
  'FF@15 Merchant',
]);

export const DAILY_CONTRACT_IDS = Object.freeze([
  'wisp_trials',
  'ritual_variety',
  'specific_sin',
  'hourly_burst',
]);

function pickDailyContractSin(dayKey) {
  let hash = 0;
  const str = String(dayKey || '');
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return DAILY_CONTRACT_SINS[hash % DAILY_CONTRACT_SINS.length];
}

function buildFreshDailyContract(dayKey, curHour, randFn = Math.random) {
  const idx = Math.floor(randFn() * DAILY_CONTRACT_IDS.length);
  const id = DAILY_CONTRACT_IDS[Math.max(0, Math.min(DAILY_CONTRACT_IDS.length - 1, idx))];
  const reward = Math.max(5, Math.min(10, Math.floor(randFn() * 6) + 5));
  if (id === 'specific_sin') {
    const targetSin = pickDailyContractSin(dayKey);
    return {
      dayKey,
      id,
      label: `Harvest 1 soul for "${targetSin}"`,
      targetSin,
      progress: 0,
      goal: 1,
      reward,
      completed: false,
      claimed: false,
      meta: {},
    };
  }
  if (id === 'ritual_variety') {
    return {
      dayKey,
      id,
      label: 'Harvest 3 souls using 3 different standard rituals',
      targetSin: null,
      progress: 0,
      goal: 3,
      reward,
      completed: false,
      claimed: false,
      meta: { ritualsUsed: [] },
    };
  }
  if (id === 'hourly_burst') {
    return {
      dayKey,
      id,
      label: 'Complete 5 valid harvests in one clock hour',
      targetSin: null,
      progress: 0,
      goal: 5,
      reward,
      completed: false,
      claimed: false,
      meta: { hourBucket: curHour },
    };
  }
  return {
    dayKey,
    id: 'wisp_trials',
    label: 'Complete 2 Wisp trials',
    targetSin: null,
    progress: 0,
    goal: 2,
    reward,
    completed: false,
    claimed: false,
    meta: {},
  };
}

export function ensureDailyContract(rawContract, nowMs = Date.now(), randFn = Math.random) {
  const dayKey = getHarvestDayKey(nowMs, 0);
  const curHour = Math.floor(nowMs / HOUR_MS);
  if (
    rawContract &&
    typeof rawContract === 'object' &&
    rawContract.dayKey === dayKey &&
    DAILY_CONTRACT_IDS.includes(rawContract.id)
  ) {
    const id = rawContract.id;
    const goal = id === 'specific_sin' ? 1 : id === 'wisp_trials' ? 2 : id === 'ritual_variety' ? 3 : 5;
    const reward = Math.max(5, Math.min(10, Math.floor(Number(rawContract.reward) || 5)));
    const rawMeta = rawContract.meta && typeof rawContract.meta === 'object' && !Array.isArray(rawContract.meta)
      ? rawContract.meta
      : {};
    let meta = {};
    let progress = Math.max(0, Math.min(goal, Math.floor(Number(rawContract.progress) || 0)));
    let completed = Boolean(rawContract.completed) || progress >= goal;
    const claimed = Boolean(rawContract.claimed);
    let changed = false;

    if (id === 'ritual_variety') {
      const ritualsUsed = [];
      if (Array.isArray(rawMeta.ritualsUsed)) {
        for (const r of rawMeta.ritualsUsed) {
          const clean = String(r || '').trim();
          if (STANDARD_RITUAL_IDS.includes(clean) && !ritualsUsed.includes(clean) && ritualsUsed.length < 3) {
            ritualsUsed.push(clean);
          }
        }
      }
      meta = { ritualsUsed };
      if (!completed && ritualsUsed.length > progress) {
        progress = ritualsUsed.length;
        if (progress >= goal) completed = true;
      }
    } else if (id === 'hourly_burst') {
      const savedHour = Math.max(0, Math.floor(Number(rawMeta.hourBucket) || 0));
      if (!completed && progress > 0 && savedHour > 0 && savedHour !== curHour) {
        progress = 0;
        meta = { hourBucket: curHour };
        changed = true;
      } else {
        meta = { hourBucket: savedHour || curHour };
      }
    }

    const targetSin = id === 'specific_sin'
      ? (typeof rawContract.targetSin === 'string' && rawContract.targetSin.trim()
        ? rawContract.targetSin.trim()
        : pickDailyContractSin(dayKey))
      : null;
    const label = id === 'specific_sin'
      ? `Harvest 1 soul for "${targetSin}"`
      : id === 'ritual_variety'
        ? 'Harvest 3 souls using 3 different standard rituals'
        : id === 'hourly_burst'
          ? 'Complete 5 valid harvests in one clock hour'
          : 'Complete 2 Wisp trials';

    return {
      changed,
      contract: {
        dayKey,
        id,
        label,
        targetSin,
        progress,
        goal,
        reward,
        completed,
        claimed,
        meta,
      },
    };
  }
  return { changed: true, contract: buildFreshDailyContract(dayKey, curHour, randFn) };
}

export function advanceDailyContract(rawContract, event, nowMs = Date.now(), randFn = Math.random) {
  const ensured = ensureDailyContract(rawContract, nowMs, randFn);
  const c = ensured.contract;
  let changed = ensured.changed;
  if (!event || typeof event !== 'object' || c.completed) {
    return { changed, contract: c };
  }
  const curHour = Math.floor(nowMs / HOUR_MS);
  if (c.id === 'wisp_trials' && event.type === 'wisp_trial') {
    c.progress = Math.min(c.goal, c.progress + 1);
    changed = true;
  } else if (c.id === 'ritual_variety' && event.type === 'harvest') {
    const rId = String(event.ritualId || '').trim();
    if (STANDARD_RITUAL_IDS.includes(rId)) {
      const used = Array.isArray(c.meta.ritualsUsed) ? c.meta.ritualsUsed.slice() : [];
      if (!used.includes(rId)) {
        used.push(rId);
        c.meta = { ritualsUsed: used.slice(0, c.goal) };
        c.progress = Math.min(c.goal, c.meta.ritualsUsed.length);
        changed = true;
      }
    }
  } else if (c.id === 'specific_sin' && event.type === 'harvest') {
    const needle = String(c.targetSin || '').trim().toLowerCase();
    const crime = String(event.crime || '').trim().toLowerCase();
    if (needle && crime && (crime === needle || crime.includes(needle))) {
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
  return { changed, contract: c };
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
