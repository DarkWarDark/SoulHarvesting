/**
 * Cloudflare Pages Function: /api/leaderboard
 * -------------------------------------------
 * Daily Top Harvesters (Top 10) & Top Sins (Top 5) backed by Cloudflare KV (`SOUL_KV`).
 * Reuses the exact 03:00 UTC `getHarvestDayKey`, `getNextResetAt`, and 48h TTL
 * helpers from `functions/api/daily.js`.
 *
 * KV key: `leaderboard:${dayKey}`
 * Value:  `{ harvesters: { [wardenName]: count }, sins: { [crime]: count } }`
 */

import {
  RESET_HOUR_UTC,
  KV_TTL_SECONDS,
  getHarvestDayKey,
  getNextResetAt,
  enforceWriteGuards,
} from './daily.js';

const MAX_STORED_ENTRIES = 50;
const TOP_HARVESTERS_LIMIT = 10;
const TOP_SINS_LIMIT = 5;
const MAX_WARDEN_LEN = 18;
const MAX_CRIME_LEN = 48;
const DEFAULT_WARDEN = 'Anonymous Warden';

const URL_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
const HTML_PATTERN = /<[^>]*>/g;
const CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;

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

function sanitizeWardenName(raw) {
  if (!raw || typeof raw !== 'string') return DEFAULT_WARDEN;
  const cleaned = raw
    .normalize('NFKC')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || URL_PATTERN.test(cleaned)) return DEFAULT_WARDEN;
  return cleaned.slice(0, MAX_WARDEN_LEN).trim() || DEFAULT_WARDEN;
}

const ALLOWED_PUBLIC_SINS = new Map([
  ['0/10 powerspike', '0/10 Powerspike'],
  ['pings ? 20x', 'Pings ? 20x'],
  ['never rotates', 'Never Rotates'],
  ['stole cannon', 'Stole Cannon'],
  ['ff@15 merchant', 'FF@15 Merchant'],
  ['blames jungler', 'Blames Jungler'],
  ['first-time ranked', 'First-Time Ranked'],
  ['afk under tower', 'AFK Under Tower'],
]);

function sanitizeCrime(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .normalize('NFKC')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!cleaned || URL_PATTERN.test(cleaned)) return '';
  return ALLOWED_PUBLIC_SINS.get(cleaned) || '';
}

function toSortedTop(map, limit) {
  if (!map || typeof map !== 'object') return [];
  return Object.entries(map)
    .filter(([name, count]) => name && typeof count === 'number' && count > 0)
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

function trimMapToTop(map, maxEntries, protectedKey) {
  const entries = Object.entries(map || {})
    .filter(([name, count]) => name && typeof count === 'number' && count > 0)
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if (protectedKey) {
        if (a[0] === protectedKey) return -1;
        if (b[0] === protectedKey) return 1;
      }
      return 0;
    })
    .slice(0, maxEntries);
  const trimmed = {};
  for (const [k, v] of entries) {
    trimmed[k] = v;
  }
  return trimmed;
}

async function readBoard(kv, dayKey) {
  try {
    const raw = await kv.get(`leaderboard:${dayKey}`);
    if (!raw) return { harvesters: {}, sins: {} };
    const parsed = JSON.parse(raw);
    return {
      harvesters:
        parsed && parsed.harvesters && typeof parsed.harvesters === 'object' && !Array.isArray(parsed.harvesters)
          ? parsed.harvesters
          : {},
      sins:
        parsed && parsed.sins && typeof parsed.sins === 'object' && !Array.isArray(parsed.sins)
          ? parsed.sins
          : {},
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

export async function onRequestGet({ env }) {
  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kv = getKv(env);

  if (!kv) {
    return jsonResponse(
      {
        error: 'kv_not_bound',
        dayKey,
        harvesters: [],
        sins: [],
        resetHourUtc: RESET_HOUR_UTC,
        nextResetAt: getNextResetAt(now),
        scope: 'offline',
      },
      503
    );
  }

  const board = await readBoard(kv, dayKey);
  return jsonResponse(buildPayload(dayKey, now, board, 'global'));
}

export async function onRequestPost({ request, env }) {
  const now = Date.now();
  const dayKey = getHarvestDayKey(now);
  const kv = getKv(env);

  if (!kv) {
    return jsonResponse(
      {
        error: 'kv_not_bound',
        dayKey,
        harvesters: [],
        sins: [],
        resetHourUtc: RESET_HOUR_UTC,
        nextResetAt: getNextResetAt(now),
        scope: 'offline',
      },
      503
    );
  }

  const guardErr = await enforceWriteGuards(request, kv, 'leaderboard', 20);
  if (guardErr) return guardErr;

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const wardenName = sanitizeWardenName(body && body.wardenName);
  const crime = sanitizeCrime(body && body.crime);
  const parsedAmount = parseInt(body && body.amount, 10);
  const amount = Number.isFinite(parsedAmount) && parsedAmount >= 1 && parsedAmount <= 3 ? parsedAmount : 1;

  const board = await readBoard(kv, dayKey);
  board.harvesters[wardenName] = (Number(board.harvesters[wardenName]) || 0) + amount;
  if (crime) {
    board.sins[crime] = (Number(board.sins[crime]) || 0) + 1;
  }

  board.harvesters = trimMapToTop(board.harvesters, MAX_STORED_ENTRIES, wardenName);
  board.sins = trimMapToTop(board.sins, MAX_STORED_ENTRIES, crime || null);

  await kv.put(`leaderboard:${dayKey}`, JSON.stringify(board), {
    expirationTtl: KV_TTL_SECONDS,
  });

  return jsonResponse(buildPayload(dayKey, now, board, 'global'));
}
