/**
 * Cloudflare Pages Function: GET /api/auth/discord/callback
 * Verifies CSRF state, exchanges the Discord authorization code for an identity,
 * and signs in or creates the user's Sanctum account.
 */

import { getKv, sanitizeText, DISCORD_BIND_BONUS_ESSENCE, normalizeShopState, syncRetroactiveEssenceRewards } from '../../_shared.js';
import {
  parseCookies,
  constantTimeEqual,
  hashSessionToken,
  createSessionCookie,
  isDiscordOAuthConfigured,
} from '../../auth.js';
import {
  DISCORD_STATE_COOKIE,
  HOST_DISCORD_STATE_COOKIE,
  buildDiscordStateCookie,
} from '../discord.js';

const DISCORD_ID_PATTERN = /^\d{15,22}$/;
const DISCORD_AVATAR_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,18}$/;

function redirectWithCookies(request, origin, paramName, code, extraCookies = []) {
  const headers = new Headers({
    Location: `${origin}/?${paramName}=${encodeURIComponent(code)}`,
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', buildDiscordStateCookie(request, '', 0));
  for (const cookie of extraCookies) {
    if (cookie) headers.append('Set-Cookie', cookie);
  }
  return new Response(null, { status: 302, headers });
}

function buildDiscordAvatarUrl(discordId, avatarHash) {
  if (!avatarHash || typeof avatarHash !== 'string' || !DISCORD_AVATAR_PATTERN.test(avatarHash)) {
    return null;
  }
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatarHash}.png?size=128`;
}

function deriveBaseUsername(raw) {
  const cleaned = String(raw || '')
    .normalize('NFKC')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 18);
  if (cleaned.length >= 3) return cleaned;
  return `${cleaned || 'Warden'}_SH`.slice(0, 18);
}

async function isActiveDiscordUser(kv, usernameKey) {
  const raw = await kv.get(`user:${usernameKey}`);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.discordId);
  } catch (_err) {
    return false;
  }
}

async function allocateUniqueUsername(kv, rawDiscordName) {
  const base = deriveBaseUsername(rawDiscordName);
  if (USERNAME_PATTERN.test(base) && !(await isActiveDiscordUser(kv, base.toLowerCase()))) {
    return { username: base, usernameKey: base.toLowerCase() };
  }

  const prefix = base.slice(0, 13);
  for (let attempt = 0; attempt < 12; attempt++) {
    const suffix = String(100 + Math.floor(Math.random() * 8900));
    const candidate = `${prefix}${suffix}`.slice(0, 18);
    if (!USERNAME_PATTERN.test(candidate)) continue;
    if (!(await isActiveDiscordUser(kv, candidate.toLowerCase()))) {
      return { username: candidate, usernameKey: candidate.toLowerCase() };
    }
  }

  const fallback = `Warden${String(Date.now()).slice(-6)}`;
  return { username: fallback, usernameKey: fallback.toLowerCase() };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;
  const kv = getKv(env);

  if (!kv || !isDiscordOAuthConfigured(env)) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_unconfigured');
  }

  if (url.searchParams.get('error')) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_cancelled');
  }

  const code = String(url.searchParams.get('code') || '').trim();
  const state = String(url.searchParams.get('state') || '').trim();
  const cookies = parseCookies(request);
  const cookieState = cookies[HOST_DISCORD_STATE_COOKIE] || cookies[DISCORD_STATE_COOKIE] || '';

  if (!code || !state || !cookieState || !constantTimeEqual(state, cookieState)) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_invalid_state');
  }

  const stateKvKey = `oauth:discord:${await hashSessionToken(state)}`;
  const rawState = await kv.get(stateKvKey);
  if (typeof kv.delete === 'function') {
    try {
      await kv.delete(stateKvKey);
    } catch (_err) {
      // Ignore transient delete error
    }
  }

  if (!rawState) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_expired_state');
  }

  // Exchange authorization code for an access token
  let accessToken = '';
  try {
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID.trim(),
        client_secret: env.DISCORD_CLIENT_SECRET.trim(),
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${origin}/api/auth/discord/callback`,
      }).toString(),
    });
    if (!tokenRes.ok) {
      return redirectWithCookies(request, origin, 'auth_error', 'discord_token_failed');
    }
    const tokenData = await tokenRes.json();
    accessToken = typeof tokenData.access_token === 'string' ? tokenData.access_token : '';
  } catch (_err) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_token_failed');
  }

  if (!accessToken) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_token_failed');
  }

  // Fetch Discord identity (`identify` scope)
  let discordUser;
  try {
    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });
    if (!userRes.ok) {
      return redirectWithCookies(request, origin, 'auth_error', 'discord_profile_failed');
    }
    discordUser = await userRes.json();
  } catch (_err) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_profile_failed');
  }

  const discordId = String((discordUser && discordUser.id) || '').trim();
  if (!DISCORD_ID_PATTERN.test(discordId)) {
    return redirectWithCookies(request, origin, 'auth_error', 'discord_profile_failed');
  }

  const discordUsername =
    sanitizeText((discordUser && (discordUser.username || discordUser.global_name)) || '', 32) ||
    `user_${discordId.slice(-4)}`;
  const discordAvatar = buildDiscordAvatarUrl(discordId, discordUser && discordUser.avatar);
  const discordLinkKey = `discord:${discordId}`;

  // Sign in to existing Discord-backed Sanctum account
  const rawLinked = await kv.get(discordLinkKey);
  if (rawLinked) {
    try {
      const linkObj = JSON.parse(rawLinked);
      if (linkObj && linkObj.usernameKey) {
        const rawUser = await kv.get(`user:${linkObj.usernameKey}`);
        if (rawUser) {
          const userRecord = JSON.parse(rawUser);
          const sync = syncRetroactiveEssenceRewards(userRecord);
          const profileChanged =
            userRecord.discordUsername !== discordUsername ||
            userRecord.discordAvatar !== discordAvatar;
          const needsRefresh = sync.changed || profileChanged;
          const nextRecord = needsRefresh
            ? {
                ...sync.user,
                discordId,
                discordUsername,
                discordAvatar,
              }
            : userRecord;
          const extraWrites = needsRefresh
            ? [kv.put(`user:${nextRecord.usernameKey}`, JSON.stringify(nextRecord))]
            : [];
          const sessionCookie = await createSessionCookie(request, kv, nextRecord, extraWrites);
          return redirectWithCookies(request, origin, 'auth_notice', 'discord_signed_in', [sessionCookie]);
        }
      }
    } catch (_err) {
      // Fall through to clean account creation if link record was corrupted
    }
  }

  // Create a new Discord-backed Sanctum account
  const allocated = await allocateUniqueUsername(kv, discordUser.username || discordUser.global_name);
  const newUser = {
    username: allocated.username,
    usernameKey: allocated.usernameKey,
    sessionVersion: 1,
    achievements: {},
    createdAt: Date.now(),
    boundRiotId: null,
    boundKey: null,
    boundRegion: null,
    riotVerified: false,
    discordId,
    discordUsername,
    discordAvatar,
    discordBindRewarded: true,
    shop: normalizeShopState({ essence: DISCORD_BIND_BONUS_ESSENCE }),
  };

  const sessionCookie = await createSessionCookie(request, kv, newUser, [
    kv.put(`user:${newUser.usernameKey}`, JSON.stringify(newUser)),
    kv.put(discordLinkKey, JSON.stringify({ usernameKey: newUser.usernameKey, linkedAt: Date.now() })),
  ]);

  return redirectWithCookies(request, origin, 'auth_notice', 'discord_created', [sessionCookie]);
}
