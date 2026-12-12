/**
 * Cloudflare Pages Function: /api/daily
 * -------------------------------------
 * Global daily harvest counter backed by Cloudflare KV (`SOUL_KV`).
 * Resets automatically every day at 03:00 UTC using a shifted UTC day key.
 *
 * Setup in Cloudflare Pages Dashboard:
 *   Settings -> Functions -> KV namespace bindings
 *   Variable name: SOUL_KV
 *   KV namespace:  (create one, e.g. "soul-harvester-kv")
 */

export const RESET_HOUR_UTC = 3;
export const KV_TTL_SECONDS = 48 * 60 * 60; // Auto-expire old daily buckets after 48h
const HOUR_MS = 60 * 60 * 1000;
const RATE_LIMIT_TTL_SECONDS = 65 * 60;

export async function enforceWriteGuards(request, kv, endpointName, maxPerHour = 20) {
  // 1. Reject cross-origin browser POSTs
  const origin = request.headers.get('Origin');
  if (origin) {
    try {
      const reqOrigin = new URL(request.url).origin;
      if (origin !== reqOrigin) {
        return jsonResponse({ error: 'forbidden_origin' }, 403);
      }
    } catch (_err) {
      // ignore malformed URL
    }
  }

  // 2. Per-IP hourly write rate limit to prevent KV spam/abuse
  const cfIp = request.headers.get('CF-Connecting-IP');
  const fwd = request.headers.get('X-Forwarded-For');
  const ip = (cfIp || (fwd ? fwd.split(',')[0] : '') || 'anon').trim().slice(0, 64);
  const now = Date.now();
  const hourBucket = Math.floor(now / HOUR_MS);
  const resetAt = (hourBucket + 1) * HOUR_MS;
  const rlKey = `rl:${endpointName}:${hourBucket}:${ip}`;

  try {
    const raw = await kv.get(rlKey);
    const used = Math.max(0, parseInt(raw || '0', 10) || 0);
    if (used >= maxPerHour) {
      return jsonResponse(
        {
          error: 'rate_limited',
          limit: maxPerHour,
          resetAt,
          retryAfterMs: Math.max(1000, resetAt - now),
        },
        429
      );
    }
    await kv.put(rlKey, String(used + 1), { expirationTtl: RATE_LIMIT_TTL_SECONDS });
  } catch (_err) {
    // Fail open on transient KV read hiccups so real users aren't blocked
  }

  return null;
}

export function getHarvestDayKey(nowMs, resetHourUtc = RESET_HOUR_UTC) {
  const shifted = new Date(nowMs - resetHourUtc * 60 * 60 * 1000);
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
  return nowMs < reset ? reset : reset + 24 * 60 * 60 * 1000;
}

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

export async function onRequestGet({ env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const raw = await kv.get(`daily:${dayKey}`);
  const count = Math.max(0, parseInt(raw || '0', 10) || 0);

  return jsonResponse({
    dayKey,
    count,
    resetHourUtc: RESET_HOUR_UTC,
    nextResetAt: getNextResetAt(now),
    scope: 'global',
  });
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  const guardErr = await enforceWriteGuards(request, kv, 'daily', 20);
  if (guardErr) return guardErr;

  let amount = 1;
  try {
    const body = await request.json();
    const parsed = parseInt(body && body.amount, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 3) {
      amount = parsed;
    }
  } catch (_err) {
    // empty body defaults to 1
  }

  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kvKey = `daily:${dayKey}`;

  const raw = await kv.get(kvKey);
  const nextCount = (Math.max(0, parseInt(raw || '0', 10) || 0)) + amount;

  await kv.put(kvKey, String(nextCount), {
    expirationTtl: KV_TTL_SECONDS,
  });

  return jsonResponse({
    dayKey,
    count: nextCount,
    resetHourUtc: RESET_HOUR_UTC,
    nextResetAt: getNextResetAt(now),
    scope: 'global',
  });
}
