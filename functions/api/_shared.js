/**
 * Shared Cloudflare Pages Functions utilities (`_shared.js`).
 * Note: Leading underscore prevents Cloudflare Pages from exposing this file as a public route.
 */

export const URL_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
export const HTML_PATTERN = /<[^>]*>/g;
export const CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;

export const ALLOWED_PUBLIC_SINS = new Map([
  ['0/10 powerspike', '0/10 Powerspike'],
  ['pings ? 20x', 'Pings ? 20x'],
  ['never rotates', 'Never Rotates'],
  ['stole cannon', 'Stole Cannon'],
  ['ff@15 merchant', 'FF@15 Merchant'],
  ['blames jungler', 'Blames Jungler'],
  ['first-time ranked', 'First-Time Ranked'],
  ['afk under tower', 'AFK Under Tower'],
]);

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function getKv(env) {
  if (!env) return null;
  return env.SOUL_KV || env.SOULS_KV || null;
}

export function sanitizeText(raw, maxLen, fallback = '', rejectUrls = false) {
  if (!raw || typeof raw !== 'string') return fallback;
  const cleaned = raw
    .normalize('NFKC')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || (rejectUrls && URL_PATTERN.test(cleaned))) return fallback;
  return cleaned.slice(0, maxLen).trim() || fallback;
}

export function resolvePublicSin(raw) {
  const cleaned = sanitizeText(raw, 60, '', true).toLowerCase();
  if (!cleaned) return '';
  return ALLOWED_PUBLIC_SINS.get(cleaned) || '';
}
