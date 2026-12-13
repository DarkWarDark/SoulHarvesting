/**
 * Cloudflare Pages Function: /api/souls
 * -------------------------------------
 * Global Sanctum Soul Ward & 1-hour Soul Shield backed by Cloudflare KV (`SOUL_KV`).
 * Also enforces:
 *   - Per-user hourly harvest limit (14 souls/hour, resetting every clock hour)
 *   - Scalable Two-Stage Weighted Rare Encounter Roll:
 *       Stage 1: 2% base chance (boosted to 5% during 00:00–03:00 UTC Black Mist Surge)
 *       Stage 2: Weighted champion pool (Kalista, Karthus, Viego)
 *   - Viego Sovereign's Domination persistent state (survives refresh until 14/14 or hour reset),
 *     Exclusive Event Lock (blocks other encounters while active), and 10% Ruined Echo (+2 Souls).
 *
 * Routes:
 *   GET /api/souls?status=1  -> returns current actor hourly quota & active Viego state
 *   GET /api/souls?q=<key>   (and GET /api/souls/<key> via functions/api/souls/[key].js)
 *   PUT /api/souls?key=<key> (and PUT /api/souls/<key> via functions/api/souls/[key].js)
 *
 * Uses the same `SOUL_KV` binding as /api/daily and /api/reaps.
 */

import { jsonResponse, getKv, sanitizeText } from './_shared.js';

const HOUR_MS = 60 * 60 * 1000;
const COOLDOWN_HOURS = 1;
const COOLDOWN_MS = COOLDOWN_HOURS * HOUR_MS;
const KARTHUS_BONUS_SOULS = 3;
const KALISTA_COOLDOWN_HOURS = 12;
const KALISTA_COOLDOWN_MS = KALISTA_COOLDOWN_HOURS * HOUR_MS;
const HOURLY_REAP_LIMIT = 14;
const SOUL_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days
const RATE_TTL_SECONDS = 65 * 60; // 65 minutes (clears right after the hour window)

// Scalable Two-Stage Rare Encounter Configuration
const RARE_BASE_CHANCE = 0.02; // 2% normally
const RARE_SURGE_CHANCE = 0.05; // 5% during Mordekaiser's 00:00–03:00 UTC Black Mist Surge
const BLACK_MIST_SURGE_START_UTC = 0;
const BLACK_MIST_SURGE_END_UTC = 3;
const VIEGO_DOUBLE_CHANCE = 0.1; // 10% chance for +2 Souls while Ruined King Mode is active

// Stage 2 weighted champion pool (add future Shadow Isles champions here without inflating Stage 1)
const ENCOUNTER_POOL = [
  { id: 'kalista', weight: 100 },
  { id: 'karthus', weight: 100 },
  { id: 'viego', weight: 100 },
];

function isBlackMistSurgeActive(nowMs) {
  const hour = new Date(nowMs).getUTCHours();
  return hour >= BLACK_MIST_SURGE_START_UTC && hour < BLACK_MIST_SURGE_END_UTC;
}

function rollTwoStageEncounter(nowMs, opts = {}) {
  const surge = isBlackMistSurgeActive(nowMs);
  const stage1Chance = surge ? RARE_SURGE_CHANCE : RARE_BASE_CHANCE;
  if (Math.random() >= stage1Chance) {
    return null;
  }

  const allowViego = opts.allowViego !== false;
  const eligible = ENCOUNTER_POOL.filter((entry) => {
    if (!entry || !(entry.weight > 0)) return false;
    if (entry.id === 'viego' && !allowViego) return false;
    return true;
  });
  if (!eligible.length) return null;

  let totalWeight = 0;
  for (let i = 0; i < eligible.length; i++) {
    totalWeight += eligible[i].weight;
  }
  if (totalWeight <= 0) return null;

  let roll = Math.random() * totalWeight;
  for (let j = 0; j < eligible.length; j++) {
    roll -= eligible[j].weight;
    if (roll < 0) {
      return eligible[j].id;
    }
  }
  return eligible[eligible.length - 1].id;
}

async function readViegoState(kv, viegoKey, hourBucket, usedThisHour, resetAt) {
  try {
    const raw = await kv.get(viegoKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.active || parsed.hourBucket !== hourBucket) return null;
    if (usedThisHour >= HOURLY_REAP_LIMIT) return null;
    return {
      active: true,
      hourBucket,
      resetAt,
      triggeredAt: typeof parsed.triggeredAt === 'number' ? parsed.triggeredAt : Date.now(),
      triggeredTarget: sanitizeText(parsed.triggeredTarget, 48) || null,
      doubleProcs: Math.max(0, parseInt(parsed.doubleProcs || '0', 10) || 0),
      reapsUnderViego: Math.max(0, parseInt(parsed.reapsUnderViego || '0', 10) || 0),
      remainingReaps: Math.max(0, HOURLY_REAP_LIMIT - usedThisHour),
    };
  } catch (_err) {
    return null;
  }
}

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

  // Actor status endpoint: restores hourly quota & persistent Viego Ruined King Mode across refreshes
  if (!keyParam && url.searchParams.get('status') === '1') {
    const now = Date.now();
    const hourBucket = Math.floor(now / HOUR_MS);
    const resetAt = (hourBucket + 1) * HOUR_MS;
    const reaperKey = normalizeSoulKey(url.searchParams.get('reaper')) || null;
    const actorKey = getActorKey(request, reaperKey);
    const rateKey = `rate:hour:${hourBucket}:${actorKey}`;
    const viegoKey = `viego:hour:${hourBucket}:${actorKey}`;

    const rawRate = await kv.get(rateKey);
    const usedThisHour = Math.max(0, parseInt(rawRate || '0', 10) || 0);
    const viegoState = await readViegoState(kv, viegoKey, hourBucket, usedThisHour, resetAt);

    return jsonResponse({
      hourly: {
        used: usedThisHour,
        limit: HOURLY_REAP_LIMIT,
        resetAt,
        hourBucket,
      },
      viego: viegoState || {
        active: false,
        hourBucket,
        resetAt,
        remainingReaps: Math.max(0, HOURLY_REAP_LIMIT - usedThisHour),
      },
      blackMistSurge: isBlackMistSurgeActive(now),
      scope: 'global',
    });
  }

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

  // 2. Enforce 14 souls/hour per-user harvest limit (clock-hour bucket) & load persistent Viego state
  const reaperKey = normalizeSoulKey(body && body.lastReaperKey) || null;
  const hourBucket = Math.floor(now / HOUR_MS);
  const resetAt = (hourBucket + 1) * HOUR_MS;
  const actorKey = getActorKey(request, reaperKey);
  const rateKey = `rate:hour:${hourBucket}:${actorKey}`;
  const viegoKey = `viego:hour:${hourBucket}:${actorKey}`;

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

  const activeViego = await readViegoState(kv, viegoKey, hourBucket, usedThisHour, resetAt);

  const region = sanitizeRegion(body && body.region) || (existing && existing.region) || null;
  const lastCrime = sanitizeText(body && body.lastCrime, 160) || (existing && existing.lastCrime) || '';
  const lastRitual = sanitizeRitual(body && body.lastRitual);
  const lastReaperRiotId = sanitizeText(body && body.lastReaperRiotId, 48) || null;
  const lastReaperRegion = sanitizeRegion(body && body.lastReaperRegion);

  const nextUsed = usedThisHour + 1;
  const remainingAfterReap = Math.max(0, HOURLY_REAP_LIMIT - nextUsed);

  // 3. Encounter Resolution:
  //    - If Viego's Ruined King Mode is active -> Exclusive Event Lock (bypass Stage 1/2),
  //      roll 10% Ruined Echo (+2 Souls), and end reign once 14/14 is reached.
  //    - Otherwise -> Two-Stage Weighted Encounter Roll:
  //      Stage 1: 2% normally (5% during 00:00–03:00 UTC Black Mist Surge)
  //      Stage 2: Weighted champion pool (Kalista, Karthus, Viego)
  let isKarthusRequiem = false;
  let isViegoTriggered = false;
  let isViegoDouble = false;
  let isViegoEnded = false;
  let nextViegoState = null;
  let bonusSouls = 1;

  if (activeViego) {
    isViegoDouble = Math.random() < VIEGO_DOUBLE_CHANCE;
    bonusSouls = isViegoDouble ? 2 : 1;
    const stillActive = remainingAfterReap > 0;
    isViegoEnded = !stillActive;
    nextViegoState = {
      active: stillActive,
      hourBucket,
      resetAt,
      triggeredAt: activeViego.triggeredAt,
      triggeredTarget: activeViego.triggeredTarget,
      doubleProcs: activeViego.doubleProcs + (isViegoDouble ? 1 : 0),
      reapsUnderViego: activeViego.reapsUnderViego + 1,
      remainingReaps: remainingAfterReap,
    };
  } else {
    const encounter = rollTwoStageEncounter(now, { allowViego: remainingAfterReap > 0 });

    if (encounter === 'kalista') {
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
        viego: {
          active: false,
          hourBucket,
          resetAt,
          remainingReaps: Math.max(0, HOURLY_REAP_LIMIT - usedThisHour),
        },
        scope: 'global',
      });
    }

    if (encounter === 'karthus') {
      isKarthusRequiem = true;
      bonusSouls = KARTHUS_BONUS_SOULS;
    } else if (encounter === 'viego') {
      isViegoTriggered = true;
      bonusSouls = 1;
      nextViegoState = {
        active: remainingAfterReap > 0,
        hourBucket,
        resetAt,
        triggeredAt: now,
        triggeredTarget: riotId,
        doubleProcs: 0,
        reapsUnderViego: 0,
        remainingReaps: remainingAfterReap,
      };
      isViegoEnded = !nextViegoState.active;
    }
  }

  const effectiveLastRitual = isKarthusRequiem
    ? 'karthus_requiem'
    : isViegoTriggered
      ? 'viego_domination'
      : lastRitual;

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
    lastRitual: effectiveLastRitual,
    lastReaperKey: reaperKey,
    lastReaperRiotId,
    lastReaperRegion,
  };

  const writes = [
    kv.put(`soul:${key}`, JSON.stringify(record), {
      expirationTtl: SOUL_TTL_SECONDS,
    }),
    kv.put(rateKey, String(nextUsed), {
      expirationTtl: RATE_TTL_SECONDS,
    }),
  ];

  if (nextViegoState) {
    if (nextViegoState.active) {
      writes.push(
        kv.put(viegoKey, JSON.stringify(nextViegoState), {
          expirationTtl: RATE_TTL_SECONDS,
        })
      );
    } else if (typeof kv.delete === 'function') {
      writes.push(kv.delete(viegoKey));
    } else {
      writes.push(
        kv.put(viegoKey, JSON.stringify(nextViegoState), {
          expirationTtl: RATE_TTL_SECONDS,
        })
      );
    }
  }

  await Promise.all(writes);

  return jsonResponse({
    ok: true,
    karthusRequiem: isKarthusRequiem,
    viegoTriggered: isViegoTriggered,
    viegoActive: Boolean(nextViegoState && nextViegoState.active),
    viegoDouble: isViegoDouble,
    viegoEnded: isViegoEnded,
    viego: nextViegoState || {
      active: false,
      hourBucket,
      resetAt,
      remainingReaps: remainingAfterReap,
    },
    bonusSouls,
    record,
    hourly: {
      used: nextUsed,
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
