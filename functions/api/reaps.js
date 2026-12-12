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
  if (!key) {
    return jsonResponse({ error: 'missing_key' }, 400);
  }

  const [incoming, outgoing] = await Promise.all([
    readList(kv, `reaps:in:${key}`),
    readList(kv, `reaps:out:${key}`),
  ]);

  return jsonResponse({
    key,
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

  const reaperKey = normalizeKey(body && body.reaperKey);
  const reaperRiotId = sanitizeText(body && body.reaperRiotId, 48);
  const event = {
    id: sanitizeText(body && body.id, 48) || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    reaperKey: reaperKey || null,
    reaperRiotId: reaperRiotId || null,
    reaperRegion: sanitizeText(body && body.reaperRegion, 12) || null,
    targetKey,
    targetRiotId,
    targetRegion: sanitizeText(body && body.targetRegion, 12) || null,
    ritualId: sanitizeText(body && body.ritualId, 24) || 'lantern',
    crime: sanitizeText(body && body.crime, 160),
    timestamp: typeof body.timestamp === 'number' && Number.isFinite(body.timestamp) ? body.timestamp : Date.now(),
  };

  const writes = [prependEvent(kv, `reaps:in:${targetKey}`, event)];
  if (reaperKey) {
    writes.push(prependEvent(kv, `reaps:out:${reaperKey}`, event));
  }

  await Promise.all(writes);

  return jsonResponse({
    ok: true,
    event,
    scope: 'global',
  });
}
