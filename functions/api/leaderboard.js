/**
 * Cloudflare Pages Function: /api/leaderboard
 * Daily Top Harvesters (Top 10) & Top Sins (Top 5) backed by `SOUL_KV`, resetting at 00:00 UTC.
 */

import {
  RESET_HOUR_UTC,
  DAILY_TTL_SECONDS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
  getHarvestDayKey,
  getNextResetAt,
  sanitizeText,
  resolvePublicSin,
  parseIntClamped,
} from './_shared.js';
import { getAuthenticatedUserRecord } from './auth.js';

const MAX_STORED_ENTRIES = 50;
const TOP_HARVESTERS_LIMIT = 10;
const TOP_SINS_LIMIT = 5;
const MAX_WARDEN_LEN = 18;
const DEFAULT_WARDEN = 'Anonymous Warden';

function validEntries(map) {
  return Object.entries(map || {}).filter(
    ([name, count]) => name && typeof count === 'number' && count > 0
  );
}

function toSortedTop(map, limit) {
  return validEntries(map)
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

function trimMapToTop(map, maxEntries, protectedKey) {
  const entries = validEntries(map)
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if (protectedKey) {
        if (a[0] === protectedKey) return -1;
        if (b[0] === protectedKey) return 1;
      }
      return 0;
    })
    .slice(0, maxEntries);
  return Object.fromEntries(entries);
}

async function readBoard(kv, dayKey) {
  try {
    const raw = await kv.get(`leaderboard:${dayKey}`);
    const parsed = raw ? JSON.parse(raw) : null;
    const isPlainObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    return {
      harvesters: parsed && isPlainObj(parsed.harvesters) ? parsed.harvesters : {},
      sins: parsed && isPlainObj(parsed.sins) ? parsed.sins : {},
    };
  } catch (_err) {
    return { harvesters: {}, sins: {} };
  }
}

function buildPayload(dayKey, now, board, scope) {
  return {
    dayKey,
    harvesters: toSortedTop(board.harvesters, TOP_HARVESTERS_LIMIT),
    sins: toSortedTop(board.sins, TOP_SINS_LIMIT),
    resetHourUtc: RESET_HOUR_UTC,
    nextResetAt: getNextResetAt(now),
    scope,
  };
}

function offlineBoardResponse(dayKey, now) {
  return kvUnavailableResponse(buildPayload(dayKey, now, { harvesters: {}, sins: {} }, 'offline'));
}

export async function onRequestGet({ env }) {
  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kv = getKv(env);
  if (!kv) return offlineBoardResponse(dayKey, now);

  const board = await readBoard(kv, dayKey);
  return jsonResponse(buildPayload(dayKey, now, board, 'global'), 200, {
    'Cache-Control': 'public, max-age=10, s-maxage=15',
  });
}

export async function onRequestPost({ request, env }) {
  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kv = getKv(env);
  if (!kv) return offlineBoardResponse(dayKey, now);

  const guardErr = await enforceWriteGuards(request, kv, 'leaderboard', 30);
  if (guardErr) return guardErr;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const authUser = await getAuthenticatedUserRecord(request, kv);
  const wardenName = authUser
    ? sanitizeText(authUser.username, MAX_WARDEN_LEN, DEFAULT_WARDEN, true)
    : DEFAULT_WARDEN;
  const crime = resolvePublicSin(body.crime);
  const amount = parseIntClamped(body.amount, 1, 6, 1);

  const board = await readBoard(kv, dayKey);
  board.harvesters[wardenName] = (Number(board.harvesters[wardenName]) || 0) + amount;
  if (crime) board.sins[crime] = (Number(board.sins[crime]) || 0) + 1;

  board.harvesters = trimMapToTop(board.harvesters, MAX_STORED_ENTRIES, wardenName);
  board.sins = trimMapToTop(board.sins, MAX_STORED_ENTRIES, crime || null);

  await kv.put(`leaderboard:${dayKey}`, JSON.stringify(board), { expirationTtl: DAILY_TTL_SECONDS });
  return jsonResponse(buildPayload(dayKey, now, board, 'global'), 200, {
    'Cache-Control': 'public, max-age=10, s-maxage=15',
  });
}
