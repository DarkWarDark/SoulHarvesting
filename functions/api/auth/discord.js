/**
 * Cloudflare Pages Function: GET /api/auth/discord
 * Starts the Discord OAuth2 flow (`identify` scope only) with a single-use
 * HttpOnly CSRF `state` cookie + KV nonce.
 */

import { getKv } from '../_shared.js';
import {
  generateToken,
  hashSessionToken,
  isDiscordOAuthConfigured,
  isHttpsRequest,
} from '../auth.js';

export const DISCORD_STATE_COOKIE = 'sh_discord_state';
export const HOST_DISCORD_STATE_COOKIE = '__Host-sh_discord_state';
const STATE_TTL_SECONDS = 10 * 60;

export function getDiscordStateCookieName(request) {
  return isHttpsRequest(request) ? HOST_DISCORD_STATE_COOKIE : DISCORD_STATE_COOKIE;
}

export function buildDiscordStateCookie(request, value, maxAgeSeconds) {
  const isHttps = isHttpsRequest(request);
  const cookieName = isHttps ? HOST_DISCORD_STATE_COOKIE : DISCORD_STATE_COOKIE;
  const parts = [
    `${cookieName}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function redirectHome(origin, paramName, code) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${origin}/?${paramName}=${encodeURIComponent(code)}`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;
  const kv = getKv(env);

  if (!kv || !isDiscordOAuthConfigured(env)) {
    return redirectHome(origin, 'auth_error', 'discord_unconfigured');
  }

  const state = generateToken(24);
  const stateHash = await hashSessionToken(state);
  await kv.put(
    `oauth:discord:${stateHash}`,
    JSON.stringify({ createdAt: Date.now() }),
    { expirationTtl: STATE_TTL_SECONDS }
  );

  const authorizeUrl = new URL('https://discord.com/oauth2/authorize');
  authorizeUrl.searchParams.set('client_id', env.DISCORD_CLIENT_ID.trim());
  authorizeUrl.searchParams.set('redirect_uri', `${origin}/api/auth/discord/callback`);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('scope', 'identify');
  authorizeUrl.searchParams.set('state', state);

  const headers = new Headers({
    Location: authorizeUrl.toString(),
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', buildDiscordStateCookie(request, state, STATE_TTL_SECONDS));

  return new Response(null, { status: 302, headers });
}
