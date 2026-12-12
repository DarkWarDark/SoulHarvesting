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
const VALID_RITUALS = new Set(['lantern', 'shatter', 'iron_curse', 'perma_mute', 'realm_of_death', 'kalista_save']);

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

async function readFeed(kv) {
  try {
    const raw = await kv.get(FEED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_FEED_ITEMS) : [];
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

  const targetRiotId = sanitizeText(body && body.targetRiotId, 36, '');
  if (!targetRiotId) {
    return jsonResponse({ error: 'missing_target' }, 400);
  }

  const wardenName = sanitizeText(body && body.wardenName, 22, 'Anonymous Warden');
  const region = sanitizeText(body && body.region, 8, 'NA').toUpperCase();
  const rawRitual = sanitizeText(body && body.ritualId, 24, 'lantern').toLowerCase();
  const ritualId = VALID_RITUALS.has(rawRitual) ? rawRitual : 'lantern';
  const crime = sanitizeText(body && body.crime, 60, '');

  const now = Date.now();
  const entry = {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    wardenName,
    targetRiotId,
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
