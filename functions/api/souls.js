/**
 * Cloudflare Pages Function: /api/souls
 * -------------------------------------
 * Global Sanctum Soul Ward & 1-hour Soul Shield backed by Cloudflare KV (`SOUL_KV`).
 * Also enforces the per-user hourly harvest limit (14 souls/hour, resetting every clock hour).
 *
 * Routes:
 *   GET /api/souls?q=<key>   (and GET /api/souls/<key> via functions/api/souls/[key].js)
 *   PUT /api/souls?key=<key> (and PUT /api/souls/<key> via functions/api/souls/[key].js)
 *
 * Uses the same `SOUL_KV` binding as /api/daily and /api/reaps.
 */

const HOUR_MS = 60 * 60 * 1000;
const COOLDOWN_HOURS = 1;
const COOLDOWN_MS = COOLDOWN_HOURS * HOUR_MS;
const KALISTA_CHANCE = 0.01;
const KARTHUS_CHANCE = 0.01;
const KARTHUS_BONUS_SOULS = 3;
const KALISTA_COOLDOWN_HOURS = 12;
const KALISTA_COOLDOWN_MS = KALISTA_COOLDOWN_HOURS * HOUR_MS;
const HOURLY_REAP_LIMIT = 14;
const SOUL_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days
const RATE_TTL_SECONDS = 65 * 60; // 65 minutes (clears right after the hour window)

function getRecordShieldUntil(rec) {
  if (!rec) return 0;
  if (typeof rec.shieldUntil === 'number' && rec.shieldUntil > 0) {
    return rec.shieldUntil;
  }
  if (typeof rec.reapedAt === 'number') {
    return rec.reapedAt + COOLDOWN_MS;
  }
  return 0;
}

const VALID_RITUALS = new Set(['lantern', 'shatter', 'iron_curse', 'perma_mute', 'realm_of_death']);
const VALID_REGIONS = new Set(['euw', 'na', 'eune', 'kr', 'br', 'lan', 'las', 'oce', 'tr', 'jp', 'ru']);

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function getKv(env) {
  if (!env) return null;
  return env.SOUL_KV || env.SOULS_KV || null;
}

function normalizeSoulKey(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (_err) {
    // keep raw if malformed percent-encoding
  }
  const clean = decoded
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!clean) return '';

  const hashIdx = clean.indexOf('#');
  const gameName = (hashIdx >= 0 ? clean.slice(0, hashIdx) : clean).replace(/\s+/g, ' ').trim();
  const tag = hashIdx >= 0 ? clean.slice(hashIdx + 1).replace(/[\s#]+/g, '') : '';
  if (!gameName) return '';

  const display = tag ? `${gameName}#${tag}` : gameName;
  return display.toLowerCase().slice(0, 64);
}

function sanitizeText(raw, maxLen) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeRegion(raw) {
  const clean = sanitizeText(raw, 12).toLowerCase();
  return VALID_REGIONS.has(clean) ? clean : null;
}

function sanitizeRitual(raw) {
  const clean = sanitizeText(raw, 24).toLowerCase();
  return VALID_RITUALS.has(clean) ? clean : 'lantern';
}

function getActorKey(request, reaperKey) {
  const cfIp = request.headers.get('CF-Connecting-IP');
  const fwd = request.headers.get('X-Forwarded-For');
  const ip = (cfIp || (fwd ? fwd.split(',')[0] : '') || '').trim();
  if (ip) return `ip:${ip.slice(0, 64)}`;
  if (reaperKey) return `reaper:${reaperKey.slice(0, 64)}`;
  return 'anon';
}

async function readSoulRecord(kv, key) {
  try {
    const raw = await kv.get(`soul:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_err) {
    return null;
  }
}

export async function handleSoulGet(request, env, keyParam) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  const url = new URL(request.url);
  const rawKey = keyParam || url.searchParams.get('q') || url.searchParams.get('key') || '';
  const key = normalizeSoulKey(rawKey);
  if (!key) {
    return jsonResponse({ error: 'missing_key', scope: 'global' }, 400);
  }

  const record = await readSoulRecord(kv, key);
  const publicRecord = record
    ? {
        key: record.key,
        riotId: record.riotId,
        region: record.region || null,
        reapedAt: record.reapedAt,
        shieldUntil: getRecordShieldUntil(record),
        shieldType: record.shieldType || 'standard',
        protectedBy: record.protectedBy || null,
        lastRitual: record.lastRitual || 'lantern',
      }
    : null;

  return jsonResponse({
    key,
    record: publicRecord,
    records: publicRecord ? [publicRecord] : [],
    scope: 'global',
  });
}

export async function handleSoulPut(request, env, keyParam) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return jsonResponse({ error: 'invalid_json', scope: 'global' }, 400);
  }

  const url = new URL(request.url);
  const rawKey = keyParam || url.searchParams.get('key') || (body && body.key) || (body && body.riotId) || '';
  const key = normalizeSoulKey(rawKey);
  const riotId = sanitizeText(body && body.riotId, 48);

  if (!key || !riotId) {
    return jsonResponse({ error: 'missing_target', scope: 'global' }, 400);
  }

  const now = Date.now();
  const existing = await readSoulRecord(kv, key);

  // 1. Enforce active Soul Shield (standard 1h or Kalista 12h) BEFORE incrementing reapCount or hourly quota
  if (existing) {
    const shieldUntil = getRecordShieldUntil(existing);
    if (shieldUntil > now) {
      existing.shieldUntil = shieldUntil;
      return jsonResponse(
        {
          error: 'shielded',
          record: existing,
          remainingMs: shieldUntil - now,
          scope: 'global',
        },
        409
      );
    }
  }

  // 2. Enforce 14 souls/hour per-user harvest limit (clock-hour bucket)
  const reaperKey = normalizeSoulKey(body && body.lastReaperKey) || null;
  const hourBucket = Math.floor(now / HOUR_MS);
  const resetAt = (hourBucket + 1) * HOUR_MS;
  const rateKey = `rate:hour:${hourBucket}:${getActorKey(request, reaperKey)}`;
  const rawRate = await kv.get(rateKey);
  const usedThisHour = Math.max(0, parseInt(rawRate || '0', 10) || 0);

  if (usedThisHour >= HOURLY_REAP_LIMIT) {
    return jsonResponse(
      {
        error: 'hourly_limit',
        limit: HOURLY_REAP_LIMIT,
        used: usedThisHour,
        resetAt,
        retryAfterMs: Math.max(1000, resetAt - now),
        scope: 'global',
      },
      429
    );
  }

  const region = sanitizeRegion(body && body.region) || (existing && existing.region) || null;
  const lastCrime = sanitizeText(body && body.lastCrime, 160) || (existing && existing.lastCrime) || '';
  const lastRitual = sanitizeRitual(body && body.lastRitual);
  const lastReaperRiotId = sanitizeText(body && body.lastReaperRiotId, 48) || null;
  const lastReaperRegion = sanitizeRegion(body && body.lastReaperRegion);

  // 3. Mutually Exclusive Partitioned 1% Rare Encounters:
  //    [0.00, 0.01) Kalista's Fate's Call (prevents reaping, 12h ward)
  //    [0.01, 0.02) Karthus's Requiem (detonates for +3 Souls)
  //    [0.02, 1.00) Standard harvest
  const rareRoll = Math.random();
  if (rareRoll < KALISTA_CHANCE) {
    const kalistaRecord = {
      key,
      riotId,
      region,
      reapedAt: existing && typeof existing.reapedAt === 'number' ? existing.reapedAt : now,
      shieldUntil: now + KALISTA_COOLDOWN_MS,
      shieldType: 'kalista',
      protectedBy: 'kalista',
      protectedAt: now,
      reapCount: existing && typeof existing.reapCount === 'number' ? existing.reapCount : 0,
      lastCrime: existing && existing.lastCrime ? existing.lastCrime : lastCrime,
      lastRitual: existing && existing.lastRitual ? existing.lastRitual : lastRitual,
      lastReaperKey: existing ? existing.lastReaperKey || null : null,
      lastReaperRiotId: existing ? existing.lastReaperRiotId || null : null,
      lastReaperRegion: existing ? existing.lastReaperRegion || null : null,
    };

    await kv.put(`soul:${key}`, JSON.stringify(kalistaRecord), {
      expirationTtl: SOUL_TTL_SECONDS,
    });

    return jsonResponse({
      ok: true,
      kalistaSaved: true,
      record: kalistaRecord,
      hourly: {
        used: usedThisHour,
        limit: HOURLY_REAP_LIMIT,
        resetAt,
      },
      scope: 'global',
    });
  }

  const isKarthusRequiem = rareRoll < KALISTA_CHANCE + KARTHUS_CHANCE;
  const bonusSouls = isKarthusRequiem ? KARTHUS_BONUS_SOULS : 1;

  const record = {
    key,
    riotId,
    region,
    reapedAt: now,
    shieldUntil: now + COOLDOWN_MS,
    shieldType: 'standard',
    protectedBy: null,
    protectedAt: null,
    reapCount: (existing && typeof existing.reapCount === 'number' ? existing.reapCount : 0) + bonusSouls,
    lastCrime,
    lastRitual: isKarthusRequiem ? 'karthus_requiem' : lastRitual,
    lastReaperKey: reaperKey,
    lastReaperRiotId,
    lastReaperRegion,
  };

  await Promise.all([
    kv.put(`soul:${key}`, JSON.stringify(record), {
      expirationTtl: SOUL_TTL_SECONDS,
    }),
    kv.put(rateKey, String(usedThisHour + 1), {
      expirationTtl: RATE_TTL_SECONDS,
    }),
  ]);

  return jsonResponse({
    ok: true,
    karthusRequiem: isKarthusRequiem,
    bonusSouls,
    record,
    hourly: {
      used: usedThisHour + 1,
      limit: HOURLY_REAP_LIMIT,
      resetAt,
    },
    scope: 'global',
  });
}

export async function onRequestGet({ request, env }) {
  return handleSoulGet(request, env, null);
}

export async function onRequestPut({ request, env }) {
  return handleSoulPut(request, env, null);
}
