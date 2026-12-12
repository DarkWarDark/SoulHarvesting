/**
 * Cloudflare Pages Middleware: Dynamic Discord & OpenGraph Embeds
 * ---------------------------------------------------------------
 * Rewrites OG / Twitter meta tags on `/` when `?target=...` or `?check=profile`
 * is present so shared Reap Links render as rich bounty embeds in Discord & X.
 */

const URL_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
const HTML_PATTERN = /<[^>]*>/g;
const CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;

const RITUAL_COLORS = {
  lantern: '#2de2b3',
  shatter: '#ef4444',
  iron_curse: '#c86d3b',
  perma_mute: '#38bdf8',
  realm_of_death: '#a855f7',
};

function sanitizeParam(raw, maxLen) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .normalize('NFKC')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || URL_PATTERN.test(cleaned)) return '';
  return cleaned.slice(0, maxLen).trim();
}

export async function onRequest(context) {
  const { request, next } = context;

  if (request.method !== 'GET') {
    return next();
  }

  const url = new URL(request.url);
  if (url.pathname !== '/' && url.pathname !== '/index.html') {
    return next();
  }

  const rawTarget = url.searchParams.get('target');
  const rawCheck = (url.searchParams.get('check') || '').trim().toLowerCase();
  if (!rawTarget && rawCheck !== 'profile') {
    return next();
  }

  const response = await next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html') || typeof HTMLRewriter === 'undefined') {
    return response;
  }

  const target = sanitizeParam(rawTarget, 36);
  const region = sanitizeParam(url.searchParams.get('region'), 8).toUpperCase();
  const crime = sanitizeParam(url.searchParams.get('crime'), 110);
  const ritual = sanitizeParam(url.searchParams.get('ritual'), 24).toLowerCase();

  if (!target && rawCheck !== 'profile') {
    return response;
  }

  let title = 'Soul Harvester — Shadow Isles Tilt Sanctum';
  let description =
    'Lost LP to an inting Yasuo or spam-pinging jungler? Seal their Riot ID into the lantern and let the mist take your tilt.';

  if (target) {
    const regionTag = region ? ` [${region}]` : '';
    title = `Harvest ${target}'s Soul — Soul Harvester`;
    description = crime
      ? `Bounty on ${target}${regionTag}: "${crime}" — Open the Sanctum to seal their soul into the lantern.`
      : `Bounty placed on ${target}${regionTag} — Open the Sanctum to choose a Shadow Isles harvest ritual.`;
  } else if (rawCheck === 'profile') {
    title = 'Check Your Soul Bounty — Soul Harvester';
    description =
      'Someone challenged your Sanctum Profile. Sign in with your Riot ID to see who harvested your soul.';
  }

  const themeColor = RITUAL_COLORS[ritual] || '#2de2b3';
  const pageUrl = `${url.origin}${url.pathname}${url.search}`;
  const imageUrl = `${url.origin}/og-card.png`;

  return new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(title);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', pageUrl);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', imageUrl);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', description);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', imageUrl);
      },
    })
    .on('meta[name="theme-color"]', {
      element(el) {
        el.setAttribute('content', themeColor);
      },
    })
    .transform(response);
}
