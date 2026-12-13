/**
 * Cloudflare Pages Function: /api/souls
 * Global Sanctum Soul Ward (1h standard / 12h Kalista), 14/hr limit,
 * 2-stage weighted rare encounter RNG, and persistent Viego Ruined King Mode.
 */

import {
  HOUR_MS,
  BASE_RITUALS,
  VALID_REGIONS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  getClientIp,
  enforceSameOrigin,
  sanitizeText,
  normalizeSoulKey,
  toPublicSoulRecord,
} from './_shared.js';

const COOLDOWN_MS = 1 * HOUR_MS;
const KALISTA_COOLDOWN_MS = 12 * HOUR_MS;
const KARTHUS_BONUS_SOULS = 3;
const HOURLY_REAP_LIMIT = 14;
const SOUL_TTL_SECONDS = 90 * 24 * 60 * 60;
const RATE_TTL_SECONDS = 65 * 60;

const RARE_BASE_CHANCE = 0.02;
const RARE_SURGE_CHANCE = 0.05;
const BLACK_MIST_SURGE_START_UTC = 0;
const BLACK_MIST_SURGE_END_UTC = 3;
const VIEGO_DOUBLE_CHANCE = 0.1;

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
  const stage1Chance = isBlackMistSurgeActive(nowMs) ? RARE_SURGE_CHANCE : RARE_BASE_CHANCE;
  if (Math.random() >= stage1Chance) return null;

  const allowViego = opts.allowViego !== false;
  const eligible = ENCOUNTER_POOL.filter((e) => e && e.weight > 0 && (allowViego || e.id !== 'viego'));
  const totalWeight = eligible.reduce((sum, e) => sum + e.weight, 0);
  if (!eligible.length || totalWeight <= 0) return null;

  let roll = Math.random() * totalWeight;
  for (const entry of eligible) {
    roll -= entry.weight;
    if (roll < 0) return entry.id;
  }
  return eligible[eligible.length - 1].id;
}

function getActorKey(request, reaperKey) {
  const ip = getClientIp(request);
  if (ip) return `ip:${ip}`;
  if (reaperKey) return `reaper:${reaperKey.slice(0, 64)}`;
  return 'anon';
}

function getRecordShieldUntil(rec) {
  if (!rec) return 0;
  if (typeof rec.shieldUntil === 'number' && rec.shieldUntil > 0) return rec.shieldUntil;
  return typeof rec.reapedAt === 'number' ? rec.reapedAt + COOLDOWN_MS : 0;
}

function sanitizeRegion(raw) {
  const clean = sanitizeText(raw, 12).toLowerCase();
  return VALID_REGIONS.has(clean) ? clean : null;
}

function sanitizeRitual(raw) {
  const clean = sanitizeText(raw, 24).toLowerCase();
  return BASE_RITUALS.has(clean) ? clean : 'lantern';
}

async function readSoulRecord(kv, key) {
  try {
    const raw = await kv.get(`soul:${key}`);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_err) {
    return null;
  }
}

async function readViegoState(kv, viegoKey, hourBucket, usedThisHour, resetAt) {
  try {
    const raw = await kv.get(viegoKey);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object' || !parsed.active || parsed.hourBucket !== hourBucket) {
      return null;
    }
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

function inactiveViegoState(hourBucket, resetAt, remainingReaps) {
  return { active: false, hourBucket, resetAt, remainingReaps };
}

export async function handleSoulGet(request, env, keyParam) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const url = new URL(request.url);

  if (!keyParam && url.searchParams.get('status') === '1') {
    const now = Date.now();
    const hourBucket = Math.floor(now / HOUR_MS);
    const resetAt = (hourBucket + 1) * HOUR_MS;
    const actorKey = getActorKey(request, normalizeSoulKey(url.searchParams.get('reaper')) || null);
    const usedThisHour = Math.max(
      0,
      parseInt((await kv.get(`rate:hour:${hourBucket}:${actorKey}`)) || '0', 10) || 0
    );
    const viegoState = await readViegoState(
      kv,
      `viego:hour:${hourBucket}:${actorKey}`,
      hourBucket,
      usedThisHour,
      resetAt
    );

    return jsonResponse({
      hourly: { used: usedThisHour, limit: HOURLY_REAP_LIMIT, resetAt, hourBucket },
      viego: viegoState || inactiveViegoState(hourBucket, resetAt, Math.max(0, HOURLY_REAP_LIMIT - usedThisHour)),
      blackMistSurge: isBlackMistSurgeActive(now),
      scope: 'global',
    });
  }

  const key = normalizeSoulKey(
    keyParam || url.searchParams.get('q') || url.searchParams.get('key') || ''
  );
  if (!key) return jsonResponse({ error: 'missing_key', scope: 'global' }, 400);

  const publicRecord = toPublicSoulRecord(await readSoulRecord(kv, key), COOLDOWN_MS);
  return jsonResponse({
    key,
    record: publicRecord,
    records: publicRecord ? [publicRecord] : [],
    scope: 'global',
  });
}

export async function handleSoulPut(request, env, keyParam) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const originErr = enforceSameOrigin(request);
  if (originErr) return originErr;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const url = new URL(request.url);
  const key = normalizeSoulKey(
    keyParam || url.searchParams.get('key') || body.key || body.riotId || ''
  );
  const riotId = sanitizeText(body.riotId, 48);
  if (!key || !riotId) return jsonResponse({ error: 'missing_target', scope: 'global' }, 400);

  const now = Date.now();
  const existing = await readSoulRecord(kv, key);

  // 1. Enforce active Soul Shield before consuming hourly quota
  if (existing) {
    const shieldUntil = getRecordShieldUntil(existing);
    if (shieldUntil > now) {
      return jsonResponse(
        {
          error: 'shielded',
          record: toPublicSoulRecord({ ...existing, shieldUntil }, COOLDOWN_MS),
          remainingMs: shieldUntil - now,
          scope: 'global',
        },
        409
      );
    }
  }

  // 2. Enforce 14/hr limit & load persistent Viego state
  const reaperKey = normalizeSoulKey(body.lastReaperKey) || null;
  const hourBucket = Math.floor(now / HOUR_MS);
  const resetAt = (hourBucket + 1) * HOUR_MS;
  const actorKey = getActorKey(request, reaperKey);
  const rateKey = `rate:hour:${hourBucket}:${actorKey}`;
  const viegoKey = `viego:hour:${hourBucket}:${actorKey}`;

  const usedThisHour = Math.max(0, parseInt((await kv.get(rateKey)) || '0', 10) || 0);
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
  const region = sanitizeRegion(body.region) || (existing && existing.region) || null;
  const lastCrime = sanitizeText(body.lastCrime, 160) || (existing && existing.lastCrime) || '';
  const lastRitual = sanitizeRitual(body.lastRitual);
  const nextUsed = usedThisHour + 1;
  const remainingAfterReap = Math.max(0, HOURLY_REAP_LIMIT - nextUsed);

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
        lastCrime: (existing && existing.lastCrime) || lastCrime,
        lastRitual: (existing && existing.lastRitual) || lastRitual,
        lastReaperKey: existing ? existing.lastReaperKey || null : null,
        lastReaperRiotId: existing ? existing.lastReaperRiotId || null : null,
        lastReaperRegion: existing ? existing.lastReaperRegion || null : null,
      };
      await kv.put(`soul:${key}`, JSON.stringify(kalistaRecord), { expirationTtl: SOUL_TTL_SECONDS });

      return jsonResponse({
        ok: true,
        kalistaSaved: true,
        record: toPublicSoulRecord(kalistaRecord, COOLDOWN_MS),
        hourly: { used: usedThisHour, limit: HOURLY_REAP_LIMIT, resetAt },
        viego: inactiveViegoState(hourBucket, resetAt, Math.max(0, HOURLY_REAP_LIMIT - usedThisHour)),
        scope: 'global',
      });
    }

    if (encounter === 'karthus') {
      isKarthusRequiem = true;
      bonusSouls = KARTHUS_BONUS_SOULS;
    } else if (encounter === 'viego') {
      isViegoTriggered = true;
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
    lastReaperRiotId: sanitizeText(body.lastReaperRiotId, 48) || null,
    lastReaperRegion: sanitizeRegion(body.lastReaperRegion),
  };

  const writes = [
    kv.put(`soul:${key}`, JSON.stringify(record), { expirationTtl: SOUL_TTL_SECONDS }),
    kv.put(rateKey, String(nextUsed), { expirationTtl: RATE_TTL_SECONDS }),
  ];

  if (nextViegoState) {
    writes.push(
      nextViegoState.active || typeof kv.delete !== 'function'
        ? kv.put(viegoKey, JSON.stringify(nextViegoState), { expirationTtl: RATE_TTL_SECONDS })
        : kv.delete(viegoKey)
    );
  }

  await Promise.all(writes);

  return jsonResponse({
    ok: true,
    karthusRequiem: isKarthusRequiem,
    viegoTriggered: isViegoTriggered,
    viegoActive: Boolean(nextViegoState && nextViegoState.active),
    viegoDouble: isViegoDouble,
    viegoEnded: isViegoEnded,
    viego: nextViegoState || inactiveViegoState(hourBucket, resetAt, remainingAfterReap),
    bonusSouls,
    record: toPublicSoulRecord(record, COOLDOWN_MS),
    hourly: { used: nextUsed, limit: HOURLY_REAP_LIMIT, resetAt },
    scope: 'global',
  });
}

export async function onRequestGet({ request, env }) {
  return handleSoulGet(request, env, null);
}

export async function onRequestPut({ request, env }) {
  return handleSoulPut(request, env, null);
}
