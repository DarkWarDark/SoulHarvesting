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

export async function onRequestPost({ env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kvKey = `daily:${dayKey}`;

  const raw = await kv.get(kvKey);
  const nextCount = (Math.max(0, parseInt(raw || '0', 10) || 0)) + 1;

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
