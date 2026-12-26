/**
 * Cloudflare Pages Function: /api/reaps
 * Stores session-verified personal harvest history & anonymous incoming Soul Alerts in `SOUL_KV`.
 */

import {
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
  sanitizeText,
  normalizeSoulKey,
  parseIntClamped,
  kvGetMany,
} from './_shared.js';
import { getAuthenticatedUserRecord } from './auth.js';

const KV_TTL_SECONDS = 90 * 24 * 60 * 60;
const MAX_EVENTS_PER_BUCKET = 50;

async function readList(kv, kvKey) {
  try {
    const raw = await kv.get(kvKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
}

async function prependEvent(kv, kvKey, event) {
  const list = await readList(kv, kvKey);
  const trimmed = [event, ...list.filter((item) => item && item.id !== event.id)].slice(
    0,
    MAX_EVENTS_PER_BUCKET
  );
  await kv.put(kvKey, JSON.stringify(trimmed), { expirationTtl: KV_TTL_SECONDS });
  return trimmed;
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const user = await getAuthenticatedUserRecord(request, kv);
  if (!user) {
    return jsonResponse({ error: 'unauthorized', incoming: [], outgoing: [], scope: 'global' }, 401);
  }

  const boundKey = normalizeSoulKey(user.boundKey);
  const accountKey = normalizeSoulKey(user.usernameKey);

  const parseListJson = (raw) => {
    try {
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  };
  const [rawInJson, rawOutJson] = await kvGetMany(kv, [
    boundKey ? `reaps:in:${boundKey}` : '',
    accountKey ? `reaps:out:acct:${accountKey}` : '',
  ]);
  const rawIncoming = boundKey ? parseListJson(rawInJson) : [];
  const outgoing = accountKey ? parseListJson(rawOutJson) : [];

  // Privacy: never reveal who reaped a player's soul in incoming alerts
  const incoming = rawIncoming.map((ev) => ({
    id: ev.id,
    targetKey: ev.targetKey,
    targetRegion: ev.targetRegion || null,
    ritualId: ev.ritualId || 'lantern',
    crime: ev.crime || '',
    timestamp: ev.timestamp || Date.now(),
  }));

  return jsonResponse({ key: boundKey || accountKey, incoming, outgoing, scope: 'global' });
}

export async function recordReapEvents(kv, payload = {}) {
  const targetKey = normalizeSoulKey(payload.targetKey);
  const targetRiotId = sanitizeText(payload.targetRiotId, 48);
  if (!targetKey || !targetRiotId) return null;

  const accountKey = normalizeSoulKey(payload.accountKey);
  const ts =
    typeof payload.timestamp === 'number' && Number.isFinite(payload.timestamp)
      ? payload.timestamp
      : Date.now();
  const id = sanitizeText(payload.id, 48) || `${ts}-${Math.random().toString(36).slice(2, 8)}`;
  const targetRegion = sanitizeText(payload.targetRegion, 12) || null;
  const ritualId = sanitizeText(payload.ritualId, 24) || 'lantern';
  const crime = sanitizeText(payload.crime, 160);
  const bonusSouls = parseIntClamped(payload.bonusSouls, 1, 6, ritualId === 'karthus_requiem' ? 3 : 1);

  const incomingEvent = { id, targetKey, targetRegion, ritualId, crime, bonusSouls, timestamp: ts };
  const outgoingEvent = { ...incomingEvent, targetRiotId };

  const writes = [prependEvent(kv, `reaps:in:${targetKey}`, incomingEvent)];
  if (accountKey) writes.push(prependEvent(kv, `reaps:out:acct:${accountKey}`, outgoingEvent));
  await Promise.all(writes);
  return outgoingEvent;
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const guardErr = await enforceWriteGuards(request, kv, 'reaps', 30);
  if (guardErr) return guardErr;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const targetKey = normalizeSoulKey(body.targetKey);
  const targetRiotId = sanitizeText(body.targetRiotId, 48);
  if (!targetKey || !targetRiotId) {
    return jsonResponse({ error: 'missing_target' }, 400);
  }

  const authUser = await getAuthenticatedUserRecord(request, kv);
  const accountKey = authUser ? normalizeSoulKey(authUser.usernameKey) : '';
  const outgoingEvent = await recordReapEvents(kv, {
    ...body,
    targetKey,
    targetRiotId,
    accountKey,
  });

  return jsonResponse({ ok: true, event: outgoingEvent, scope: 'global' });
}
