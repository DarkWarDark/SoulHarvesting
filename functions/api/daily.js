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
import { readBoard } from './leaderboard.js';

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
  const board = await readBoard(kv, dayKey);
  return jsonResponse(dailyPayload(dayKey, board.total, now), 200, {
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
    amount = parseIntClamped(body && body.amount, 1, 7, 1);
  } catch (_err) {
    // Empty body defaults to 1
  }

  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const board = await readBoard(kv, dayKey);
  board.total = (Number(board.total) || 0) + amount;

  await kv.put(`leaderboard:${dayKey}`, JSON.stringify(board), { expirationTtl: DAILY_TTL_SECONDS });
  return jsonResponse(dailyPayload(dayKey, board.total, now));
}
