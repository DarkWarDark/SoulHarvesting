/**
 * Cloudflare Pages Function: /api/feed
 * ------------------------------------
 * Live "Whispers from the Mist" recent harvests feed backed by Cloudflare KV (`SOUL_KV`).
 * Uses a single KV key `feed:recent` (JSON array capped at 15 items, 24h TTL).
 */

import { enforceWriteGuards } from './daily.js';

const FEED_KEY = 'feed:recent';
const MAX_FEED_ITEMS = 15;
const FEED_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const VALID_RITUALS = new Set([
  'lantern',
  'shatter',
  'iron_curse',
  'perma_mute',
  'realm_of_death',
  'kalista_save',
  'karthus_requiem',
]);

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
const KALISTA_PUBLIC_MSG = 'Saved by Kalista (12h Ward)';
const KARTHUS_PUBLIC_MSG = 'Marked by Requiem (+3)';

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

function sanitizeText(raw, maxLen, fallback = '') {
  if (!raw || typeof raw !== 'string') return fallback;
  const cleaned = raw
    .normalize('NFKC')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || URL_PATTERN.test(cleaned)) return fallback;
  return cleaned.slice(0, maxLen).trim() || fallback;
}

function sanitizePublicSin(raw, ritualId) {
  if (ritualId === 'kalista_save') return KALISTA_PUBLIC_MSG;
  if (ritualId === 'karthus_requiem') return KARTHUS_PUBLIC_MSG;
  const cleaned = sanitizeText(raw, 60, '').toLowerCase();
  if (!cleaned) return '';
  return ALLOWED_PUBLIC_SINS.get(cleaned) || '';
}

function maskFeedEntry(ev) {
  if (!ev || typeof ev !== 'object') return null;
  const ritualId = VALID_RITUALS.has(ev.ritualId) ? ev.ritualId : 'lantern';
  return {
    id: ev.id || `${ev.timestamp || Date.now()}`,
    region: sanitizeText(ev.region, 8, 'NA').toUpperCase(),
    ritualId,
    crime: sanitizePublicSin(ev.crime, ritualId),
    timestamp: typeof ev.timestamp === 'number' ? ev.timestamp : Date.now(),
  };
}

async function readFeed(kv) {
  try {
    const raw = await kv.get(FEED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_FEED_ITEMS).map(maskFeedEntry).filter(Boolean);
  } catch (_err) {
    return [];
  }
}

export async function onRequestGet({ env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'local', items: [] }, 503);
  }
  const items = await readFeed(kv);
  return jsonResponse({ items, scope: 'global' }, 200);
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'local', items: [] }, 503);
  }

  const guardErr = await enforceWriteGuards(request, kv, 'feed', 20);
  if (guardErr) return guardErr;

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const region = sanitizeText(body && body.region, 8, 'NA').toUpperCase();
  const rawRitual = sanitizeText(body && body.ritualId, 24, 'lantern').toLowerCase();
  const ritualId = VALID_RITUALS.has(rawRitual) ? rawRitual : 'lantern';
  const crime = sanitizePublicSin(body && body.crime, ritualId);

  const now = Date.now();
  const entry = {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    region,
    ritualId,
    crime,
    timestamp: now,
  };

  const existing = await readFeed(kv);
  const next = [entry, ...existing].slice(0, MAX_FEED_ITEMS);

  await kv.put(FEED_KEY, JSON.stringify(next), { expirationTtl: FEED_TTL_SECONDS });

  return jsonResponse({ items: next, scope: 'global' }, 200);
}
