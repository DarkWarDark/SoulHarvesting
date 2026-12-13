(function (ns) {
  'use strict';

  var OPGG_BASE = 'https://op.gg/lol/summoners/';
  var OPGG_ICON =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

  /**
   * Build an OP.GG summoner profile URL.
   *   buildOpggUrl('euw', 'Big Name#EUW') -> https://op.gg/lol/summoners/euw/Big%20Name-EUW
   * Splits on the first '#', trims and URL-encodes game name and tag with
   * encodeURIComponent. Returns null if the region is unknown or the Riot ID
   * has no game name / tag (OP.GG needs both to resolve a profile).
   */
  function buildOpggUrl(region, riotId) {
    var regionMeta = ns.getRegion(region);
    if (!regionMeta || riotId === null || riotId === undefined) return null;

    var raw = String(riotId);
    var hashIdx = raw.indexOf('#');
    if (hashIdx < 0) return null;

    var gameName = raw.slice(0, hashIdx).replace(/\s+/g, ' ').trim();
    var tag = raw.slice(hashIdx + 1).replace(/[\s#]+/g, '');
    if (!gameName || !tag) return null;

    return (
      OPGG_BASE +
      encodeURIComponent(regionMeta.opgg) +
      '/' +
      encodeURIComponent(gameName) +
      '-' +
      encodeURIComponent(tag)
    );
  }

  /** Open an OP.GG profile in a new tab without leaking window.opener / referrer. */
  function openOpgg(region, riotId) {
    var url = buildOpggUrl(region, riotId);
    if (!url) return false;
    var win = window.open(url, '_blank', 'noopener,noreferrer');
    if (win) win.opener = null;
    return true;
  }

  /**
   * Markup for a "View on OP.GG" link-button. Uses a real anchor with
   * target="_blank" rel="noopener noreferrer". Returns '' when no URL can be built.
   */
  function opggButtonHtml(region, riotId, className) {
    var url = buildOpggUrl(region, riotId);
    if (!url) return '';
    var regionMeta = ns.getRegion(region);
    return (
      '<a class="' + (className || 'mini-btn opgg-btn') + '" href="' + ns.escapeHtml(url) + '"' +
      ' target="_blank" rel="noopener noreferrer"' +
      ' title="Open ' + ns.escapeHtml(riotId) + ' on OP.GG (' + ns.escapeHtml(regionMeta.label) + ')">' +
      OPGG_ICON +
      '<span>View on OP.GG</span>' +
      '</a>'
    );
  }

  /** Funny shareable one-liner for Discord / X. */
  function buildHarvestReceipt(data) {
    var templates = ns.RECEIPT_TEMPLATES || [];
    var tpl = templates[Math.floor(Math.random() * templates.length)] || '{name}: reaped. {url}';
    var regionMeta = ns.getRegion(data.region);
    var tokens = {
      name: data.riotId,
      crime: data.crime || ns.RECEIPT_NO_CRIME,
      ritual: data.ritual ? data.ritual.name : 'the Shadow Isles',
      tilt: data.tiltLevel !== undefined ? data.tiltLevel : '?',
      region: regionMeta ? regionMeta.label : '??',
      hours: (ns.SOUL_SHIELD && ns.SOUL_SHIELD.cooldownHours) || 1,
      url: ns.SITE_URL,
    };
    var line = tpl.replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(tokens, key) ? String(tokens[key]) : match;
    });
    if (data.ritual && data.ritual.id === 'karthus_requiem') {
      line = line.replace(/\b1x soul\b/i, '3x souls (+3 Karthus Requiem)');
    } else if (data.viegoDouble) {
      line = line.replace(/\b1x soul\b/i, '2x souls');
      var viegoSig = ' [RUINED ECHO \u00D72 \u2014 Signed by Viego, The Ruined King]';
      if (line.indexOf(ns.SITE_URL) >= 0) {
        line = line.replace(ns.SITE_URL, viegoSig.trim() + ' ' + ns.SITE_URL);
      } else {
        line += viegoSig;
      }
    }
    if (data.reaperRiotId) {
      var prefix = data.isRevenge ? ' [BLOOD FEUD REVENGE]' : '';
      var sig = ' — Claimed by ' + data.reaperRiotId + prefix;
      if (line.indexOf(ns.SITE_URL) >= 0) {
        line = line.replace(ns.SITE_URL, sig.trim() + ' ' + ns.SITE_URL);
      } else {
        line += sig;
      }
    }
    return line;
  }

  /** Copy text using the async Clipboard API with a legacy fallback. Resolves true on success. */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(text);
        }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  /** Guess a region from a Riot tag like "EUW", "NA1", "KR" (used for sample names). */
  var REGION_TAG_ALIASES = {
    eun: 'eune',
    eun1: 'eune',
    eune: 'eune',
    euw: 'euw',
    euw1: 'euw',
    na: 'na',
    na1: 'na',
    kr: 'kr',
    kr1: 'kr',
    br: 'br',
    br1: 'br',
    la1: 'lan',
    lan: 'lan',
    la2: 'las',
    las: 'las',
    oc1: 'oce',
    oce: 'oce',
    tr: 'tr',
    tr1: 'tr',
    jp: 'jp',
    jp1: 'jp',
    ru: 'ru',
    ru1: 'ru',
  };

  function guessRegionFromTag(tag) {
    var raw = String(tag || '').trim().toLowerCase();
    if (!raw) return null;
    if (REGION_TAG_ALIASES[raw] && ns.getRegion(REGION_TAG_ALIASES[raw])) {
      return REGION_TAG_ALIASES[raw];
    }
    var stripped = raw.replace(/\d+$/, '');
    if (REGION_TAG_ALIASES[stripped] && ns.getRegion(REGION_TAG_ALIASES[stripped])) {
      return REGION_TAG_ALIASES[stripped];
    }
    return ns.getRegion(stripped) ? stripped : null;
  }

  function getBaseShareUrl() {
    if (
      typeof window !== 'undefined' &&
      window.location &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
    ) {
      return window.location.origin + window.location.pathname;
    }
    return String(ns.SITE_URL || 'https://soulharvesting.pages.dev').replace(/\/+$/, '') + '/';
  }

  /**
   * Build a pre-filled Reap Link (e.g. /?target=Yasuo%23EUW&region=euw&crime=...&ritual=...).
   */
  function buildReapLink(opts) {
    var base = getBaseShareUrl();
    var params = new URLSearchParams();
    if (opts && opts.target) params.set('target', String(opts.target).trim());
    if (opts && opts.region && ns.getRegion(opts.region)) params.set('region', ns.getRegion(opts.region).id);
    if (opts && opts.crime) params.set('crime', String(opts.crime).trim());
    if (opts && opts.ritual) params.set('ritual', String(opts.ritual).trim().toLowerCase());
    var qs = params.toString();
    return qs ? base + '?' + qs : base;
  }

  /** Build a direct Profile Check Link (/?check=profile). */
  function buildProfileCheckLink() {
    return getBaseShareUrl() + '?check=profile';
  }

  ns.buildOpggUrl = buildOpggUrl;
  ns.openOpgg = openOpgg;
  ns.opggButtonHtml = opggButtonHtml;
  ns.buildHarvestReceipt = buildHarvestReceipt;
  ns.copyText = copyText;
  ns.guessRegionFromTag = guessRegionFromTag;
  ns.buildReapLink = buildReapLink;
  ns.buildProfileCheckLink = buildProfileCheckLink;
})((window.SoulHarvester = window.SoulHarvester || {}));
