/**
 * Cloudflare Pages Function: /api/auth
 * ------------------------------------
 * Normal site account authentication (Register / Login / Logout / Session)
 * backed by Cloudflare KV (`SOUL_KV`) using Web Crypto PBKDF2-SHA256.
 *
 * Future Riot API integration will bind a verified Riot ID (`boundRiotId`,
 * `boundRegion`, `riotVerified: true`) to the user record.
 *
 * Routes:
 *   GET  /api/auth  -> returns { authenticated, user, scope: 'global' }
 *   POST /api/auth  -> { action: 'register' | 'login' | 'logout', ... }
 */

import { enforceWriteGuards } from './daily.js';
import { jsonResponse, getKv } from './_shared.js';

const SESSION_COOKIE_NAME = 'sh_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const PBKDF2_ITERATIONS = 100000;
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,18}$/;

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
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPassword(password, saltBytes) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(derived));
}

async function hashSessionToken(token) {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(String(token || '')));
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
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  });
  return map;
}

function buildSessionCookie(request, token, maxAgeSeconds) {
  const isHttps = (() => {
    try {
      return new URL(request.url).protocol === 'https:';
    } catch (_err) {
      return true;
    }
  })();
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

export async function getAuthenticatedUser(request, kv) {
  if (!request || !kv) return null;
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  try {
    const tokenHash = await hashSessionToken(token);
    const rawSession = await kv.get(`session:${tokenHash}`);
    if (!rawSession) return null;
    const session = JSON.parse(rawSession);
    if (!session || !session.usernameKey) return null;
    const rawUser = await kv.get(`user:${session.usernameKey}`);
    if (!rawUser) return null;
    const user = JSON.parse(rawUser);
    return toPublicUser(user);
  } catch (_err) {
    return null;
  }
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', authenticated: false, user: null, scope: 'offline' }, 503);
  }

  const user = await getAuthenticatedUser(request, kv);
  if (!user) {
    return jsonResponse({ authenticated: false, user: null, scope: 'global' }, 200);
  }
  return jsonResponse({ authenticated: true, user, scope: 'global' }, 200);
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) {
    return jsonResponse({ error: 'kv_not_bound', scope: 'offline' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return jsonResponse({ error: 'invalid_json', message: 'Invalid request payload.' }, 400);
  }

  const action = String((body && body.action) || '').trim().toLowerCase();

  if (action === 'logout') {
    const guardErr = await enforceWriteGuards(request, kv, 'auth_logout', 30);
    if (guardErr) return guardErr;

    const cookies = parseCookies(request);
    const token = cookies[SESSION_COOKIE_NAME];
    if (token) {
      try {
        const tokenHash = await hashSessionToken(token);
        await kv.delete(`session:${tokenHash}`);
      } catch (_err) {
        // ignore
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

    const uCheck = validateUsername(body && body.username);
    if (!uCheck.ok) {
      return jsonResponse({ error: 'invalid_username', message: uCheck.message }, 400);
    }
    const pCheck = validatePassword(body && body.password);
    if (!pCheck.ok) {
      return jsonResponse({ error: 'invalid_password', message: pCheck.message }, 400);
    }

    const userKvKey = `user:${uCheck.usernameKey}`;
    const existing = await kv.get(userKvKey);
    if (existing) {
      return jsonResponse(
        { error: 'username_taken', message: 'That username is already claimed in the Sanctum.' },
        409
      );
    }

    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    const passwordHash = await hashPassword(pCheck.password, saltBytes);

    const userRecord = {
      username: uCheck.username,
      usernameKey: uCheck.usernameKey,
      salt: toHex(saltBytes),
      passwordHash,
      createdAt: Date.now(),
      boundRiotId: null,
      boundKey: null,
      boundRegion: null,
      riotVerified: false,
    };

    const token = generateToken(32);
    const tokenHash = await hashSessionToken(token);
    const sessionRecord = {
      usernameKey: uCheck.usernameKey,
      createdAt: Date.now(),
    };

    await Promise.all([
      kv.put(userKvKey, JSON.stringify(userRecord)),
      kv.put(`session:${tokenHash}`, JSON.stringify(sessionRecord), {
        expirationTtl: SESSION_TTL_SECONDS,
      }),
    ]);

    return jsonResponse(
      { ok: true, authenticated: true, user: toPublicUser(userRecord), scope: 'global' },
      201,
      { 'Set-Cookie': buildSessionCookie(request, token, SESSION_TTL_SECONDS) }
    );
  }

  if (action === 'login') {
    const guardErr = await enforceWriteGuards(request, kv, 'auth_login', 20);
    if (guardErr) return guardErr;

    const uCheck = validateUsername(body && body.username);
    if (!uCheck.ok) {
      return jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);
    }
    const pCheck = validatePassword(body && body.password);
    if (!pCheck.ok) {
      return jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);
    }

    const rawUser = await kv.get(`user:${uCheck.usernameKey}`);
    if (!rawUser) {
      return jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);
    }

    let userRecord;
    try {
      userRecord = JSON.parse(rawUser);
    } catch (_err) {
      return jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);
    }

    const saltBytes = fromHex(userRecord.salt);
    if (!saltBytes || !userRecord.passwordHash) {
      return jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);
    }

    const computedHash = await hashPassword(pCheck.password, saltBytes);
    if (!constantTimeEqual(computedHash, userRecord.passwordHash)) {
      return jsonResponse({ error: 'invalid_credentials', message: 'Invalid username or password.' }, 401);
    }

    const token = generateToken(32);
    const tokenHash = await hashSessionToken(token);
    const sessionRecord = {
      usernameKey: userRecord.usernameKey,
      createdAt: Date.now(),
    };

    await kv.put(`session:${tokenHash}`, JSON.stringify(sessionRecord), {
      expirationTtl: SESSION_TTL_SECONDS,
    });

    return jsonResponse(
      { ok: true, authenticated: true, user: toPublicUser(userRecord), scope: 'global' },
      200,
      { 'Set-Cookie': buildSessionCookie(request, token, SESSION_TTL_SECONDS) }
    );
  }

  return jsonResponse({ error: 'unknown_action', message: 'Unsupported auth action.' }, 400);
}
