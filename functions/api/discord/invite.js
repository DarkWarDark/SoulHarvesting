/**
 * Cloudflare Pages Function: GET /api/discord/invite
 * Zero-DB redirect to Discord OAuth2 bot invite (minimal slash-command permissions).
 */

const FALLBACK_DISCORD_SERVER = 'https://discord.gg/VjSj9zz3Kx';

export function onRequestGet({ env }) {
  const clientId =
    env && typeof env.DISCORD_CLIENT_ID === 'string' ? env.DISCORD_CLIENT_ID.trim() : '';

  const isConfigured = /^\d{15,22}$/.test(clientId);
  const target = isConfigured
    ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&scope=bot+applications.commands&permissions=0`
    : FALLBACK_DISCORD_SERVER;

  return new Response(null, {
    status: 302,
    headers: {
      Location: target,
      'Cache-Control': isConfigured ? 'public, max-age=3600' : 'no-store',
    },
  });
}
