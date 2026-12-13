/**
 * Cloudflare Pages Function: /api/auth
 * Site account authentication (Register / Login / Logout / Session)
 * backed by Cloudflare KV (`SOUL_KV`) with PBKDF2-SHA256 & HttpOnly sessions.
 */

import {
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
} from './_shared.js';

const SESSION_COOKIE_NAME = 'sh_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const PBKDF2_ITERATIONS = 100000;
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,18}$/;
const TEXT_ENCODER = new TextEncoder();

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  if (!hex || typeof hex !== 'string' || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    const byte = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return null;
    out[i] = byte;
  }
  return out;
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPassword(password, saltBytes) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    TEXT_ENCODER.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(derived));
}

async function hashSessionToken(token) {
  const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(String(token || '')));
  return toHex(new Uint8Array(digest));
}

function generateToken(byteLen = 32) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

function parseCookies(request) {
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

function buildSessionCookie(request, token, maxAgeSeconds) {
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

function toPublicUser(user) {
  if (!user) return null;
  return {
    username: user.username,
    usernameKey: user.usernameKey,
    createdAt: user.createdAt,
    boundRiotId: user.boundRiotId || null,
    boundKey: user.boundKey || null,
    boundRegion: user.boundRegion || null,
    riotVerified: Boolean(user.riotVerified),
  };
}

function validateUsername(raw) {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) return { ok: false, message: 'Enter a username (3–18 characters).' };
  if (clean.includes('#')) {
    return { ok: false, message: 'Use a site username (letters, numbers, _ or -), not a Riot ID.' };
  }
  if (!USERNAME_PATTERN.test(clean)) {
    return {
      ok: false,
      message: 'Username must be 3–18 characters using letters, numbers, underscores, or hyphens.',
    };
  }
  return { ok: true, username: clean, usernameKey: clean.toLowerCase() };
}

function validatePassword(raw) {
  if (typeof raw !== 'string' || raw.length < 6) {
    return { ok: false, message: 'Password must be at least 6 characters.' };
  }
  if (raw.length > 72) {
    return { ok: false, message: 'Password must be 72 characters or fewer.' };
  }
  return { ok: true, password: raw };
}

async function issueSessionResponse(request, kv, userRecord, status = 200, extraWrites = []) {
  const token = generateToken(32);
  const tokenHash = await hashSessionToken(token);
  const sessionRecord = { usernameKey: userRecord.usernameKey, createdAt: Date.now() };
  await Promise.all([
    ...extraWrites,
    kv.put(`session:${tokenHash}`, JSON.stringify(sessionRecord), {
      expirationTtl: SESSION_TTL_SECONDS,
    }),
  ]);
  return jsonResponse(
    { ok: true, authenticated: true, user: toPublicUser(userRecord), scope: 'global' },
    status,
    { 'Set-Cookie': buildSessionCookie(request, token, SESSION_TTL_SECONDS) }
  );
}

export async function getAuthenticatedUser(request, kv) {
  if (!request || !kv) return null;
  const token = parseCookies(request)[SESSION_COOKIE_NAME];
  if (!token) return null;

  try {
    const rawSession = await kv.get(`session:${await hashSessionToken(token)}`);
    if (!rawSession) return null;
    const session = JSON.parse(rawSession);
    if (!session || !session.usernameKey) return null;
    const rawUser = await kv.get(`user:${session.usernameKey}`);
    return rawUser ? toPublicUser(JSON.parse(rawUser)) : null;
  } catch (_err) {
    return null;
  }
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse({ authenticated: false, user: null });

  const user = await getAuthenticatedUser(request, kv);
  return jsonResponse({ authenticated: Boolean(user), user: user || null, scope: 'global' }, 200);
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const action = String(body.action || '').trim().toLowerCase();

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

  if (action === 'register') {
    const guardErr = await enforceWriteGuards(request, kv, 'auth_register', 10);
    if (guardErr) return guardErr;

    const uCheck = validateUsername(body.username);
    if (!uCheck.ok) return jsonResponse({ error: 'invalid_username', message: uCheck.message }, 400);
    const pCheck = validatePassword(body.password);
    if (!pCheck.ok) return jsonResponse({ error: 'invalid_password', message: pCheck.message }, 400);

    const userKvKey = `user:${uCheck.usernameKey}`;
    if (await kv.get(userKvKey)) {
      return jsonResponse(
        { error: 'username_taken', message: 'That username is already claimed in the Sanctum.' },
        409
      );
    }

    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    const userRecord = {
      username: uCheck.username,
      usernameKey: uCheck.usernameKey,
      salt: toHex(saltBytes),
      passwordHash: await hashPassword(pCheck.password, saltBytes),
      createdAt: Date.now(),
      boundRiotId: null,
      boundKey: null,
      boundRegion: null,
      riotVerified: false,
    };

    return issueSessionResponse(request, kv, userRecord, 201, [
      kv.put(userKvKey, JSON.stringify(userRecord)),
    ]);
  }

  if (action === 'login') {
    const guardErr = await enforceWriteGuards(request, kv, 'auth_login', 20);
    if (guardErr) return guardErr;

    const invalidCreds = () =>
      jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);

    const uCheck = validateUsername(body.username);
    const pCheck = validatePassword(body.password);
    if (!uCheck.ok || !pCheck.ok) return invalidCreds();

    const rawUser = await kv.get(`user:${uCheck.usernameKey}`);
    if (!rawUser) return invalidCreds();

    let userRecord;
    try {
      userRecord = JSON.parse(rawUser);
    } catch (_err) {
      return invalidCreds();
    }

    const saltBytes = fromHex(userRecord.salt);
    if (!saltBytes || !userRecord.passwordHash) return invalidCreds();

    const computedHash = await hashPassword(pCheck.password, saltBytes);
    if (!constantTimeEqual(computedHash, userRecord.passwordHash)) return invalidCreds();

    return issueSessionResponse(request, kv, userRecord, 200);
  }

  return jsonResponse({ error: 'unknown_action', message: 'Unsupported auth action.' }, 400);
}
