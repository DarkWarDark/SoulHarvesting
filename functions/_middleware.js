/**
 * Cloudflare Pages Middleware: Dynamic Discord & OpenGraph Embeds
 * Rewrites OG / Twitter meta tags on `/` when `?target=...` or `?check=profile` is present.
 */

import { sanitizeText, RITUAL_COLORS } from './api/_shared.js';

export async function onRequest({ request, next }) {
  if (request.method !== 'GET') return next();

  const url = new URL(request.url);
  if (url.pathname !== '/' && url.pathname !== '/index.html') return next();

  const rawTarget = url.searchParams.get('target');
  const rawCheck = (url.searchParams.get('check') || '').trim().toLowerCase();
  if (!rawTarget && rawCheck !== 'profile') return next();

  const response = await next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html') || typeof HTMLRewriter === 'undefined') {
    return response;
  }

  const target = sanitizeText(rawTarget, 36, '', true);
  const ritual = sanitizeText(url.searchParams.get('ritual'), 24, '', true).toLowerCase();
  if (!target && rawCheck !== 'profile') return response;

  const isTarget = Boolean(target);
  const title = isTarget
    ? 'Shadow Isles Ritual Awaits — Soul Harvest'
    : 'Sanctum Account — Soul Harvest';
  const description = isTarget
    ? 'Someone opened a Shadow Isles lantern ritual. Step into the Sanctum to cool off between queues.'
    : 'Sign in to your Soul Harvest account to check your harvests, Daily Leaderboard rank, and Soul Alerts.';
  const themeColor = RITUAL_COLORS[ritual] || '#2de2b3';
  const pageUrl = `${url.origin}${url.pathname}${url.search}`;
  const imageUrl = `${url.origin}/og-card.png`;

  const setAttr = (val) => ({ element(el) { el.setAttribute('content', val); } });

  return new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title); } })
    .on('meta[property="og:title"], meta[name="twitter:title"]', setAttr(title))
    .on('meta[property="og:description"], meta[name="twitter:description"]', setAttr(description))
    .on('meta[property="og:url"]', setAttr(pageUrl))
    .on('meta[property="og:image"], meta[name="twitter:image"]', setAttr(imageUrl))
    .on('meta[name="theme-color"]', setAttr(themeColor))
    .transform(response);
}
