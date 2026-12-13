/**
 * Cloudflare Pages Function: /api/auth
 * Discord-only Sanctum session management (Session / Logout / Revoke Sessions)
 * backed by Cloudflare KV (`SOUL_KV`) with SHA-256 hashed HttpOnly sessions.
 */

import {
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
  normalizeAchievements,
  normalizeUserStats,
  computeAchievementBonuses,
} from './_shared.js';

export const SESSION_COOKIE_NAME = 'sh_session';
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const TEXT_ENCODER = new TextEncoder();

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hashSessionToken(token) {
  const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(String(token || '')));
  return toHex(new Uint8Array(digest));
}

export function generateToken(byteLen = 32) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const map = {};
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      map[key] = decodeURIComponent(rawVal);
    } catch (_err) {
      map[key] = rawVal;
    }
  }
  return map;
}

export function buildSessionCookie(request, token, maxAgeSeconds) {
  let isHttps = true;
  try {
    isHttps = new URL(request.url).protocol === 'https:';
  } catch (_err) {
    // default true
  }
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function isDiscordOAuthConfigured(env) {
  return Boolean(
    env &&
      typeof env.DISCORD_CLIENT_ID === 'string' &&
      env.DISCORD_CLIENT_ID.trim() &&
      typeof env.DISCORD_CLIENT_SECRET === 'string' &&
      env.DISCORD_CLIENT_SECRET.trim()
  );
}

export function toPublicUser(user) {
  if (!user || !user.discordId) return null;
  const achievements = normalizeAchievements(user.achievements);
  const stats = normalizeUserStats(user.stats);
  return {
    username: user.username,
    usernameKey: user.usernameKey,
    createdAt: user.createdAt,
    boundRiotId: user.boundRiotId || null,
    boundKey: user.boundKey || null,
    boundRegion: user.boundRegion || null,
    riotVerified: Boolean(user.riotVerified),
    discordId: user.discordId,
    discordUsername: user.discordUsername || null,
    discordAvatar: user.discordAvatar || null,
    achievements,
    stats,
    bonuses: computeAchievementBonuses(achievements, stats),
  };
}

export async function createSessionCookie(request, kv, userRecord, extraWrites = []) {
  const token = generateToken(32);
  const tokenHash = await hashSessionToken(token);
  const sessionVersion = Number(userRecord.sessionVersion) || 1;
  const sessionRecord = {
    usernameKey: userRecord.usernameKey,
    sessionVersion,
    createdAt: Date.now(),
  };
  await Promise.all([
    ...extraWrites,
    kv.put(`session:${tokenHash}`, JSON.stringify(sessionRecord), {
      expirationTtl: SESSION_TTL_SECONDS,
    }),
  ]);
  return buildSessionCookie(request, token, SESSION_TTL_SECONDS);
}

export async function getAuthenticatedUserRecord(request, kv) {
  if (!request || !kv) return null;
  const token = parseCookies(request)[SESSION_COOKIE_NAME];
  if (!token) return null;

  try {
    const rawSession = await kv.get(`session:${await hashSessionToken(token)}`);
    if (!rawSession) return null;
    const session = JSON.parse(rawSession);
    if (!session || !session.usernameKey) return null;
    const rawUser = await kv.get(`user:${session.usernameKey}`);
    if (!rawUser) return null;
    const userRecord = JSON.parse(rawUser);
    if (!userRecord || !userRecord.discordId) return null;
    const expectedVersion = Number(userRecord.sessionVersion) || 1;
    const tokenVersion = Number(session.sessionVersion) || 1;
    if (tokenVersion !== expectedVersion) return null;
    return userRecord;
  } catch (_err) {
    return null;
  }
}

export async function getAuthenticatedUser(request, kv) {
  const record = await getAuthenticatedUserRecord(request, kv);
  return record ? toPublicUser(record) : null;
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  const discordEnabled = isDiscordOAuthConfigured(env);
  if (!kv) return kvUnavailableResponse({ authenticated: false, user: null, discordEnabled });

  const user = await getAuthenticatedUser(request, kv);
  return jsonResponse(
    { authenticated: Boolean(user), user: user || null, discordEnabled, scope: 'global' },
    200
  );
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const action = String((parsed.body && parsed.body.action) || '').trim().toLowerCase();

  if (action === 'logout') {
    const guardErr = await enforceWriteGuards(request, kv, 'auth_logout', 30);
    if (guardErr) return guardErr;

    const token = parseCookies(request)[SESSION_COOKIE_NAME];
    if (token) {
      try {
        await kv.delete(`session:${await hashSessionToken(token)}`);
      } catch (_err) {
        // Ignore deletion error
      }
    }
    return jsonResponse(
      { ok: true, authenticated: false, user: null, scope: 'global' },
      200,
      { 'Set-Cookie': buildSessionCookie(request, '', 0) }
    );
  }

  if (action === 'revoke_sessions') {
    const guardErr = await enforceWriteGuards(request, kv, 'auth_revoke', 10);
    if (guardErr) return guardErr;

    const userRecord = await getAuthenticatedUserRecord(request, kv);
    if (!userRecord) {
      return jsonResponse({ error: 'unauthorized', message: 'Sign in first to manage sessions.' }, 401);
    }

    const updatedUser = {
      ...userRecord,
      sessionVersion: (Number(userRecord.sessionVersion) || 1) + 1,
    };
    const cookie = await createSessionCookie(request, kv, updatedUser, [
      kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser)),
    ]);

    return jsonResponse(
      { ok: true, authenticated: true, user: toPublicUser(updatedUser), scope: 'global' },
      200,
      { 'Set-Cookie': cookie }
    );
  }

  return jsonResponse({ error: 'unknown_action', message: 'Unsupported auth action.' }, 400);
}
