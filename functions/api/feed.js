/**
 * Cloudflare Pages Function: /api/feed
 * ------------------------------------
 * Live "Whispers from the Mist" recent harvests feed backed by Cloudflare KV (`SOUL_KV`).
 * Uses a single KV key `feed:recent` (JSON array capped at 15 items, 24h TTL).
 */

import { enforceWriteGuards } from './daily.js';
import { jsonResponse, getKv, sanitizeText, resolvePublicSin } from './_shared.js';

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
  'viego_domination',
  'viego_echo',
]);

const KALISTA_PUBLIC_MSG = 'Saved by Kalista (12h Ward)';
const KARTHUS_PUBLIC_MSG = 'Marked by Requiem (+3)';
const VIEGO_PUBLIC_MSG = 'Possessed by the Ruined King';
const VIEGO_ECHO_PUBLIC_MSG = 'Ruined Echo (+2)';

function sanitizePublicSin(raw, ritualId) {
  if (ritualId === 'kalista_save') return KALISTA_PUBLIC_MSG;
  if (ritualId === 'karthus_requiem') return KARTHUS_PUBLIC_MSG;
  if (ritualId === 'viego_domination') return VIEGO_PUBLIC_MSG;
  if (ritualId === 'viego_echo') return VIEGO_ECHO_PUBLIC_MSG;
  return resolvePublicSin(raw);
}

function maskFeedEntry(ev) {
  if (!ev || typeof ev !== 'object') return null;
  const ritualId = VALID_RITUALS.has(ev.ritualId) ? ev.ritualId : 'lantern';
  return {
    id: ev.id || `${ev.timestamp || Date.now()}`,
    region: sanitizeText(ev.region, 8, 'NA', true).toUpperCase(),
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
