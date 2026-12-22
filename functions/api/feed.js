/**
 * Cloudflare Pages Function: /api/feed
 * Live masked "Whispers from the Mist" recent harvests feed (`feed:recent`, 15-item cap, 24h TTL).
 */

import {
  ALL_FEED_RITUALS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
  sanitizeText,
  resolvePublicSin,
} from './_shared.js';

const FEED_KEY = 'feed:recent';
const MAX_FEED_ITEMS = 15;
const FEED_TTL_SECONDS = 24 * 60 * 60;

const SPECIAL_FEED_MESSAGES = {
  kalista_save: 'Saved by Kalista (12h Ward)',
  karthus_requiem: 'Marked by Requiem (+3)',
  viego_domination: 'Possessed by the Ruined King',
  viego_echo: 'Ruined Echo (+2)',
};

function sanitizePublicSin(raw, ritualId) {
  return SPECIAL_FEED_MESSAGES[ritualId] || resolvePublicSin(raw);
}

function maskFeedEntry(ev) {
  if (!ev || typeof ev !== 'object') return null;
  const ritualId = ALL_FEED_RITUALS.has(ev.ritualId) ? ev.ritualId : 'lantern';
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
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_FEED_ITEMS).map(maskFeedEntry).filter(Boolean) : [];
  } catch (_err) {
    return [];
  }
}

export async function onRequestGet({ env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse({ scope: 'local', items: [] });
  return jsonResponse({ items: await readFeed(kv), scope: 'global' }, 200, {
    'Cache-Control': 'public, max-age=10, s-maxage=15',
  });
}

export async function appendFeedEvent(kv, { region = 'NA', ritualId = 'lantern', crime = '', now = Date.now() } = {}) {
  const safeRegion = sanitizeText(region, 8, 'NA', true).toUpperCase();
  const rawRitual = sanitizeText(ritualId, 24, 'lantern').toLowerCase();
  const safeRitualId = ALL_FEED_RITUALS.has(rawRitual) ? rawRitual : 'lantern';

  const entry = {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    region: safeRegion,
    ritualId: safeRitualId,
    crime: sanitizePublicSin(crime, safeRitualId),
    timestamp: now,
  };

  const next = [entry, ...(await readFeed(kv))].slice(0, MAX_FEED_ITEMS);
  await kv.put(FEED_KEY, JSON.stringify(next), { expirationTtl: FEED_TTL_SECONDS });
  return { items: next, scope: 'global' };
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse({ scope: 'local', items: [] });

  const guardErr = await enforceWriteGuards(request, kv, 'feed', 30);
  if (guardErr) return guardErr;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const result = await appendFeedEvent(kv, {
    region: body.region,
    ritualId: body.ritualId,
    crime: body.crime,
    now: Date.now(),
  });
  return jsonResponse(result, 200);
}
