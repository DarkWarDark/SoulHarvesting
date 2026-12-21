/**
 * Cloudflare Pages Function: /api/daily
 * Global daily harvest counter backed by Cloudflare KV (`SOUL_KV`), resetting at 00:00 UTC.
 */

import {
  RESET_HOUR_UTC,
  DAILY_TTL_SECONDS,
  jsonResponse,
  kvUnavailableResponse,
  getKv,
  enforceWriteGuards,
  getHarvestDayKey,
  getNextResetAt,
  parseIntClamped,
} from './_shared.js';

function dailyPayload(dayKey, count, now) {
  return {
    dayKey,
    count,
    resetHourUtc: RESET_HOUR_UTC,
    nextResetAt: getNextResetAt(now),
    scope: 'global',
  };
}

export async function onRequestGet({ env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const count = Math.max(0, parseInt((await kv.get(`daily:${dayKey}`)) || '0', 10) || 0);
  return jsonResponse(dailyPayload(dayKey, count, now), 200, {
    'Cache-Control': 'public, max-age=10, s-maxage=15',
  });
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const guardErr = await enforceWriteGuards(request, kv, 'daily', 30);
  if (guardErr) return guardErr;

  let amount = 1;
  try {
    const body = await request.json();
    amount = parseIntClamped(body && body.amount, 1, 6, 1);
  } catch (_err) {
    // Empty body defaults to 1
  }

  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kvKey = `daily:${dayKey}`;
  const nextCount = Math.max(0, parseInt((await kv.get(kvKey)) || '0', 10) || 0) + amount;

  await kv.put(kvKey, String(nextCount), { expirationTtl: DAILY_TTL_SECONDS });
  return jsonResponse(dailyPayload(dayKey, nextCount, now));
}
