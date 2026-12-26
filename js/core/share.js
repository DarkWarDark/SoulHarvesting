(function (ns) {
  'use strict';

  var OPGG_BASE = 'https://op.gg/lol/summoners/';
  var OPGG_ICON =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

  // Only non-trivial aliases needed; trailing digits are stripped automatically in guessRegionFromTag
  var REGION_TAG_ALIASES = { eun: 'eune', la1: 'lan', la2: 'las', oc1: 'oce' };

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

  function openOpgg(region, riotId) {
    var url = buildOpggUrl(region, riotId);
    if (!url) return false;
    var win = window.open(url, '_blank', 'noopener,noreferrer');
    if (win) win.opener = null;
    return true;
  }

  function opggButtonHtml(region, riotId, className) {
    var regionMeta = ns.getRegion(region);
    var url = regionMeta ? buildOpggUrl(region, riotId) : null;
    if (!url) return '';
    return (
      '<a class="' + ns.escapeHtml(className || 'mini-btn opgg-btn') + '" href="' + ns.escapeHtml(url) + '"' +
      ' target="_blank" rel="noopener noreferrer"' +
      ' title="Open ' + ns.escapeHtml(riotId) + ' on OP.GG (' + ns.escapeHtml(regionMeta.label) + ')">' +
      OPGG_ICON +
      '<span>View on OP.GG</span>' +
      '</a>'
    );
  }

  function insertBeforeSiteUrl(line, suffix) {
    var url = ns.SITE_URL;
    if (url && line.indexOf(url) >= 0) {
      return line.replace(url, function () {
        return suffix.trim() + ' ' + url;
      });
    }
    return line + suffix;
  }

  function buildHarvestReceipt(data) {
    var d = data || {};
    var templates = ns.RECEIPT_TEMPLATES || [];
    var tpl = templates[Math.floor(Math.random() * templates.length)] || '{name}: reaped. {url}';
    var regionMeta = ns.getRegion(d.region);
    var tokens = {
      name: d.riotId || 'Unknown',
      crime: d.crime || ns.RECEIPT_NO_CRIME,
      ritual: d.ritual ? d.ritual.name : 'the Shadow Isles',
      tilt: d.tiltLevel !== undefined ? d.tiltLevel : '?',
      region: regionMeta ? regionMeta.label : '??',
      hours: (ns.SOUL_SHIELD && ns.SOUL_SHIELD.cooldownHours) || 1,
      url: ns.SITE_URL,
    };

    var line = tpl.replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(tokens, key) ? String(tokens[key]) : match;
    });

    if (d.ritual && d.ritual.id === 'karthus_requiem') {
      if (/\b1x soul\b/i.test(line)) {
        line = line.replace(/\b1x soul\b/i, '3x souls (+3 Karthus Requiem)');
      } else {
        line = insertBeforeSiteUrl(line, ' [+3 SOULS — Karthus Requiem]');
      }
    } else if (d.viegoDouble) {
      line = line.replace(/\b1x soul\b/i, '2x souls');
      line = insertBeforeSiteUrl(line, ' [RUINED ECHO \u00D72 \u2014 Signed by Viego, The Ruined King]');
    } else if ((d.ritual && d.ritual.id === 'senna_absolution') || d.sennaAbsolution) {
      if (/\b1x soul\b/i.test(line)) {
        line = line.replace(/\b1x soul\b/i, '2x souls (+1 Senna Absolution)');
      } else {
        line = insertBeforeSiteUrl(line, ' [ABSOLUTION +1 BONUS SOUL \u2014 Senna, The Redeemer]');
      }
    } else if (d.ironCladReceipt && d.ritual && d.ritual.id === 'realm_of_death') {
      line = insertBeforeSiteUrl(line, ' [IRON STANDS ETERNAL]');
    }

    if (d.fiddleTerrified) {
      line = insertBeforeSiteUrl(line, ' [03:33 TERRIFIED]');
    }
    if (d.reaperRiotId) {
      line = insertBeforeSiteUrl(line, ' \u2014 Claimed by ' + d.reaperRiotId);
    }
    return line;
  }

  function legacyCopy(text) {
    var prevFocus = document.activeElement;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    try {
      ta.setSelectionRange(0, text.length);
    } catch (_err) {
      // ignore
    }
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try {
        prevFocus.focus();
      } catch (_err) {
        // ignore
      }
    }
    return ok;
  }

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

  function isCoarsePointer() {
    try {
      return Boolean(
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(pointer: coarse)').matches
      );
    } catch (_err) {
      return false;
    }
  }

  function shareOrCopyLink(opts) {
    var d = opts || {};
    var url = String(d.url || '');
    if (!url) return Promise.resolve({ ok: false, method: 'copy' });

    if (
      isCoarsePointer() &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      return navigator
        .share({
          title: d.title ? String(d.title) : 'Soul Harvester',
          text: d.text ? String(d.text) : '',
          url: url,
        })
        .then(
          function () {
            return { ok: true, method: 'share' };
          },
          function (err) {
            if (err && err.name === 'AbortError') {
              return { ok: false, cancelled: true };
            }
            return copyText(url).then(function (ok) {
              return { ok: ok, method: 'copy' };
            });
          }
        );
    }

    return copyText(url).then(function (ok) {
      return { ok: ok, method: 'copy' };
    });
  }

  function guessRegionFromTag(tag) {
    var raw = String(tag || '').trim().toLowerCase();
    if (!raw) return null;
    if (REGION_TAG_ALIASES[raw]) return REGION_TAG_ALIASES[raw];
    var stripped = raw.replace(/\d+$/, '');
    if (REGION_TAG_ALIASES[stripped]) return REGION_TAG_ALIASES[stripped];
    return ns.getRegion(stripped) ? stripped : null;
  }

  function getBaseShareUrl() {
    if (ns.utils && ns.utils.canUseRemoteHttp()) {
      return window.location.origin + window.location.pathname;
    }
    return String(ns.SITE_URL || 'https://soulharvester.org').replace(/\/+$/, '') + '/';
  }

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

  function buildProfileCheckLink() {
    return getBaseShareUrl() + '?check=profile';
  }

  ns.buildOpggUrl = buildOpggUrl;
  ns.openOpgg = openOpgg;
  ns.opggButtonHtml = opggButtonHtml;
  ns.buildHarvestReceipt = buildHarvestReceipt;
  ns.copyText = copyText;
  ns.shareOrCopyLink = shareOrCopyLink;
  ns.guessRegionFromTag = guessRegionFromTag;
  ns.buildReapLink = buildReapLink;
  ns.buildProfileCheckLink = buildProfileCheckLink;
})((window.SoulHarvester = window.SoulHarvester || {}));
