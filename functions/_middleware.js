/**
 * Cloudflare Pages Middleware: Dynamic Discord & OpenGraph Embeds
 * Rewrites OG / Twitter / theme-color meta tags on `/` when `?target=...` or `?check=profile` is present.
 */

import {
  sanitizeText,
  resolvePublicSin,
  RITUAL_COLORS,
  VALID_REGIONS,
} from './api/_shared.js';

const RITUAL_LABELS = {
  lantern: 'Banish to Lantern',
  shatter: 'Soul Shatter',
  iron_curse: 'Iron IV Curse',
  perma_mute: 'Perma-Mute Seal',
  realm_of_death: 'Realm of Death',
};

export function buildEmbedMeta(url) {
  const rawTarget = url.searchParams.get('target');
  const rawCheck = (url.searchParams.get('check') || '').trim().toLowerCase();
  if (!rawTarget && rawCheck !== 'profile') return null;

  const target = sanitizeText(rawTarget, 36, '', true);
  if (!target && rawCheck !== 'profile') return null;

  const ritualKey = sanitizeText(url.searchParams.get('ritual'), 24, '', true).toLowerCase();
  const ritualLabel = RITUAL_LABELS[ritualKey] || '';
  const regionKey = sanitizeText(url.searchParams.get('region'), 10, '', true).toLowerCase();
  const regionTag = VALID_REGIONS.has(regionKey) ? ` [${regionKey.toUpperCase()}]` : '';
  const publicSin = resolvePublicSin(url.searchParams.get('crime'));

  const isTarget = Boolean(target);
  const title = isTarget
    ? `Soul Bounty: ${target}${regionTag}${ritualLabel ? ` — ${ritualLabel}` : ''}`
    : 'Sanctum Account — Soul Harvester';

  const description = isTarget
    ? (publicSin ? `Crime: ${publicSin} · ` : '') +
      'Open the Shadow Isles lantern to seal their soul, log the verdict, and climb the Daily Leaderboard.'
    : 'Sign in with Discord to track your harvests, unlock permanent Sanctum achievements & bonuses, and climb the Daily Leaderboard.';

  return {
    title,
    description,
    siteName: isTarget ? 'Soul Harvester · Shadow Isles Bounty' : 'Soul Harvester',
    themeColor: RITUAL_COLORS[ritualKey] || '#2de2b3',
    pageUrl: `${url.origin}${url.pathname}${url.search}`,
    imageUrl: `${url.origin}/og-card.png?v=2`,
  };
}

const CANONICAL_ORIGIN = 'https://soulharvester.org';
const REDIRECT_HOSTNAMES = new Set(['soulharvesting.pages.dev', 'www.soulharvester.org']);

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (
    (request.method === 'GET' || request.method === 'HEAD') &&
    !url.pathname.startsWith('/api/') &&
    REDIRECT_HOSTNAMES.has(url.hostname.toLowerCase())
  ) {
    return Response.redirect(`${CANONICAL_ORIGIN}${url.pathname}${url.search}`, 301);
  }

  if (request.method !== 'GET') return next();

  if (url.pathname !== '/' && url.pathname !== '/index.html') return next();

  const meta = buildEmbedMeta(url);
  if (!meta) return next();

  const response = await next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html') || typeof HTMLRewriter === 'undefined') {
    return response;
  }

  const setAttr = (val) => ({ element(el) { el.setAttribute('content', val); } });

  return new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(meta.title); } })
    .on('meta[property="og:site_name"]', setAttr(meta.siteName))
    .on('meta[property="og:title"], meta[name="twitter:title"]', setAttr(meta.title))
    .on('meta[property="og:description"], meta[name="twitter:description"]', setAttr(meta.description))
    .on('meta[property="og:url"]', setAttr(meta.pageUrl))
    .on('meta[property="og:image"], meta[name="twitter:image"]', setAttr(meta.imageUrl))
    .on('meta[name="theme-color"]', setAttr(meta.themeColor))
    .transform(response);
}
