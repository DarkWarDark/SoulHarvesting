/**
 * Cloudflare Pages Function: /api/reaps
 * -------------------------------------
 * Stores "who reaped whom" relationships in Cloudflare KV (`SOUL_KV`)
 * so visitors can sign in with their Riot ID and see:
 *   - Who reaped their soul (incoming)
 *   - Whose souls they reaped (outgoing)
 *   - Mutual rivalries ("Blood Feuds")
 *
 * Uses the same `SOUL_KV` binding as /api/daily — no extra Cloudflare setup needed.
 */

import { enforceWriteGuards } from './daily.js';

const KV_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days
const MAX_EVENTS_PER_BUCKET = 50;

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

function normalizeKey(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.normalize('NFKC').replace(/[\u0000-\u001F\u007F]/g, '').trim().toLowerCase().slice(0, 64);
}

function sanitizeText(raw, maxLen) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function readList(kv, kvKey) {
  try {
    const raw = await kv.get(kvKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
}

async function prependEvent(kv, kvKey, event) {
  const list = await readList(kv, kvKey);
  const filtered = list.filter((item) => item && item.id !== event.id);
  filtered.unshift(event);
  const trimmed = filtered.slice(0, MAX_EVENTS_PER_BUCKET);
  await kv.put(kvKey, JSON.stringify(trimmed), {
    expirationTtl: KV_TTL_SECONDS,
  });
  return trimmed;
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  const url = new URL(request.url);
  const key = normalizeKey(url.searchParams.get('key'));
  const accountKey = normalizeKey(url.searchParams.get('account'));
  if (!key && !accountKey) {
    return jsonResponse({ error: 'missing_key' }, 400);
  }

  const [rawIncoming, outgoing] = await Promise.all([
    key ? readList(kv, `reaps:in:${key}`) : Promise.resolve([]),
    accountKey
      ? readList(kv, `reaps:out:acct:${accountKey}`)
      : key
        ? readList(kv, `reaps:out:${key}`)
        : Promise.resolve([]),
  ]);

  // Privacy: never reveal who reaped a player's soul in incoming alerts
  const incoming = rawIncoming.map((ev) => ({
    id: ev.id,
    targetKey: ev.targetKey,
    targetRegion: ev.targetRegion || null,
    ritualId: ev.ritualId || 'lantern',
    crime: ev.crime || '',
    timestamp: ev.timestamp || Date.now(),
  }));

  return jsonResponse({
    key: key || accountKey,
    incoming,
    outgoing,
    scope: 'global',
  });
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  const guardErr = await enforceWriteGuards(request, kv, 'reaps', 20);
  if (guardErr) return guardErr;

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const targetKey = normalizeKey(body && body.targetKey);
  const targetRiotId = sanitizeText(body && body.targetRiotId, 48);
  if (!targetKey || !targetRiotId) {
    return jsonResponse({ error: 'missing_target' }, 400);
  }

  const accountKey = normalizeKey(body && body.accountKey);
  const ts =
    typeof body.timestamp === 'number' && Number.isFinite(body.timestamp)
      ? body.timestamp
      : Date.now();
  const id = sanitizeText(body && body.id, 48) || `${ts}-${Math.random().toString(36).slice(2, 8)}`;
  const targetRegion = sanitizeText(body && body.targetRegion, 12) || null;
  const ritualId = sanitizeText(body && body.ritualId, 24) || 'lantern';
  const crime = sanitizeText(body && body.crime, 160);
  const parsedBonus = parseInt(body && body.bonusSouls, 10);
  const bonusSouls =
    Number.isFinite(parsedBonus) && parsedBonus >= 1 && parsedBonus <= 3
      ? parsedBonus
      : ritualId === 'karthus_requiem'
        ? 3
        : 1;

  // Incoming alert stored anonymously — no reaper identity is ever stored or exposed
  const incomingEvent = {
    id,
    targetKey,
    targetRegion,
    ritualId,
    crime,
    bonusSouls,
    timestamp: ts,
  };

  // Outgoing log stored under the logged-in site account (private to that account)
  const outgoingEvent = {
    id,
    targetKey,
    targetRiotId,
    targetRegion,
    ritualId,
    crime,
    bonusSouls,
    timestamp: ts,
  };

  const writes = [prependEvent(kv, `reaps:in:${targetKey}`, incomingEvent)];
  if (accountKey) {
    writes.push(prependEvent(kv, `reaps:out:acct:${accountKey}`, outgoingEvent));
  }

  await Promise.all(writes);

  return jsonResponse({
    ok: true,
    event: outgoingEvent,
    scope: 'global',
  });
}
