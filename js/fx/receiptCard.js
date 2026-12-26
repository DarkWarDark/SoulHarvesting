(function (ns) {
  'use strict';

  var CARD_W = 1200;
  var CARD_H = 630;
  var POSTER_W = 1080;
  var POSTER_H = 1920;

  var TILT_TIER_COLORS = {
    low: ['#2de2b3', '#5efce8'],
    mid: ['#f59e0b', '#fbbf24'],
    high: ['#f97316', '#ef4444'],
    max: ['#ef4444', '#fb7185'],
  };

  var SPECIAL_CHAMPION_BG = {
    karthus_requiem: { src: './img/champions/karthus-cutout.png', accent: '#16804a', mode: 'cutout' },
    kalista_save: { src: './img/champions/kalista-cutout.png', accent: '#17c3d1', mode: 'cutout' },
    viego_domination: { src: './img/champions/viego-cutout.webp', accent: '#0d6b54', mode: 'cutout' },
    kindred_respite: { src: './img/champions/kindred-cutout.png', accent: '#f8fafc', mode: 'cutout' },
    senna_absolution: { src: './img/champions/senna-cutout.png', accent: '#c89b3c', mode: 'cutout' },
    realm_of_death: { src: './img/champions/morde-glimpse.jpg', accent: '#769487', mode: 'cover' },
  };

  var CHAMPION_CALLOUTS = {
    karthus_requiem: 'KARTHUS APPEARED \u2014 REQUIEM DETONATED (+3 SOULS)',
    viego_domination: 'VIEGO APPEARED \u2014 SOVEREIGN\u2019S DOMINATION',
    realm_of_death: 'MORDEKAISER HAMMERED THEM INTO THE DEATH REALM',
    kalista_save: 'KALISTA INTERVENED \u2014 FATE\u2019S CALL (12H WARD)',
    kindred_respite: 'KINDRED INTERVENED \u2014 LAMB\u2019S RESPITE (+0 SOULS)',
    senna_absolution: 'SENNA APPEARED \u2014 ABSOLUTION (+1 BONUS SOUL)',
    lantern: 'THRESH SEALED THEIR SOUL IN THE LANTERN',
  };

  var POSTER_HEADLINES = {
    kalista_save: { main: 'SAVED', sub: 'BY KALISTA\u2019S FATE\u2019S CALL' },
    karthus_requiem: { main: 'MARKED', sub: 'BY KARTHUS\u2019S REQUIEM' },
    viego_domination: { main: 'POSSESSED', sub: 'BY THE RUINED KING' },
    kindred_respite: { main: 'SPARED', sub: 'BY KINDRED\u2019S LAMB\u2019S RESPITE' },
    senna_absolution: { main: 'ABSOLVED', sub: 'BY SENNA\u2019S RELIC LIGHT' },
    realm_of_death: { main: 'BANISHED', sub: 'BY MORDEKAISER\u2019S NIGHTFALL' },
  };

  var imageCache = {};

  function hexToRgba(hex, alpha) {
    var rgb = ns.utils.hexToRgb(hex);
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + alpha + ')';
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function truncateToWidth(ctx, text, maxWidth) {
    var str = String(text || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (str.length > 1 && ctx.measureText(str + '\u2026').width > maxWidth) {
      str = str.slice(0, -1).trim();
    }
    return str + '\u2026';
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var lines = [];
    var current = words[0];

    for (var i = 1; i < words.length; i++) {
      var candidate = current + ' ' + words[i];
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(truncateToWidth(ctx, current, maxWidth));
        current = words[i];
        if (lines.length === maxLines - 1) {
          var rest = [current].concat(words.slice(i + 1)).join(' ');
          lines.push(truncateToWidth(ctx, rest, maxWidth));
          return lines;
        }
      }
    }
    lines.push(truncateToWidth(ctx, current, maxWidth));
    return lines;
  }

  function fitFontSize(ctx, text, maxWidth, startSize, minSize, fontTemplate) {
    var size = startSize;
    while (size > minSize) {
      ctx.font = fontTemplate.replace('{size}', size);
      if (ctx.measureText(text).width <= maxWidth) return size;
      size -= 2;
    }
    ctx.font = fontTemplate.replace('{size}', minSize);
    return minSize;
  }

  function formatTimestamp(ts) {
    var d = new Date(ts || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ' \u00B7 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function slugifyFilename(riotId) {
    return (
      String(riotId || 'soul')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36) || 'soul'
    );
  }

  function normalizeCardData(data) {
    var d = data || {};
    var fallbackRitual = (ns.RITUALS && ns.RITUALS[0]) || { id: 'lantern', name: 'Banish to Lantern', accent: '#2de2b3', verdict: 'SOUL CLAIMED', calmQuote: '' };
    var ritual = d.ritual || fallbackRitual;
    var isSenna = Boolean(ritual.id === 'senna_absolution' || d.sennaAbsolution);
    var bgRitualId = d.viegoDouble ? 'viego_domination' : isSenna ? 'senna_absolution' : ritual.id;
    var accent =
      (isSenna ? '#c89b3c' : null) ||
      (ritual.id && SPECIAL_CHAMPION_BG[ritual.id] && (ritual.accent || SPECIAL_CHAMPION_BG[ritual.id].accent)) ||
      ritual.accent ||
      '#2de2b3';
    var regionMeta = ns.getRegion ? ns.getRegion(d.region) : null;
    return {
      raw: d,
      ritual: ritual,
      bgRitualId: bgRitualId,
      accent: accent,
      tilt: d.tilt || (ns.getTiltMeta ? ns.getTiltMeta(5) : { level: 5, label: 'Tilted', tier: 'mid' }),
      regionLabel: regionMeta ? regionMeta.label : d.region ? String(d.region).toUpperCase() : '',
      targetName: String(d.targetName || 'Unknown Summoner'),
      crimeText: String(d.offense || '').trim() || ns.RECEIPT_NO_CRIME || 'crimes too heinous to type',
      reaperRiotId: d.reaperRiotId ? String(d.reaperRiotId) : '',
      cooldownHours: (ns.SOUL_SHIELD && ns.SOUL_SHIELD.cooldownHours) || 1,
      isKalista: ritual.id === 'kalista_save',
      isKindred: ritual.id === 'kindred_respite',
      isSenna: isSenna,
      isSpecialChamp: Boolean(SPECIAL_CHAMPION_BG[ritual.id] || isSenna),
      viegoDouble: Boolean(d.viegoDouble),
      ironCladReceipt: Boolean(d.ironCladReceipt),
      fiddleTerrified: Boolean(d.fiddleTerrified || (ns.isFiddleTerrifiedSession && ns.isFiddleTerrifiedSession())),
      cosmeticBorder: d.cosmeticBorder && d.cosmeticBorder !== 'none' ? String(d.cosmeticBorder) : 'none',
      verdictText: String(d.verdict || ritual.verdict || 'SOUL CLAIMED').toUpperCase(),
      calmQuote: d.calmQuote || ritual.calmQuote || '',
      timestamp: d.timestamp,
      siteLabel: String(ns.SITE_URL || 'soulharvester.org').replace(/^https?:\/\//, ''),
    };
  }

  var imageLoadPromises = {};

  function loadChampionBgImage(ritualId) {
    var cfg = ritualId ? SPECIAL_CHAMPION_BG[ritualId] : null;
    if (!cfg || !cfg.src || typeof Image === 'undefined') return Promise.resolve(null);
    if (imageCache[ritualId]) return Promise.resolve(imageCache[ritualId]);
    if (imageLoadPromises[ritualId]) return imageLoadPromises[ritualId];

    var ver = ns.ASSET_VERSION ? '?v=' + ns.ASSET_VERSION : '';
    var p = new Promise(function (resolve) {
      var settled = false;
      var timerId = null;
      var done = function (img) {
        if (settled) return;
        settled = true;
        if (timerId) clearTimeout(timerId);
        delete imageLoadPromises[ritualId];
        if (img) imageCache[ritualId] = img;
        resolve(img);
      };
      var img = new Image();
      img.decoding = 'async';
      if (typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:') {
        img.crossOrigin = 'anonymous';
      }
      img.onload = function () { done(img.naturalWidth > 0 ? img : null); };
      img.onerror = function () { done(null); };
      timerId = setTimeout(function () { done(null); }, 1800);
      img.src = cfg.src + ver;
    });
    imageLoadPromises[ritualId] = p;
    return p;
  }

  /* ---- Shared Canvas Drawing Primitives ---- */

  function drawChampionBg(ctx, img, bgRitualId, accent, w, h, isPoster) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    var cfg = SPECIAL_CHAMPION_BG[bgRitualId] || { mode: 'cutout' };
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    if (cfg.mode === 'cover') {
      var scaleC = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      var dwC = img.naturalWidth * scaleC;
      var dhC = img.naturalHeight * scaleC;
      ctx.globalAlpha = isPoster ? 0.32 : 0.34;
      ctx.drawImage(img, (w - dwC) / 2, (h - dhC) / 2, dwC, dhC);
    } else if (isPoster) {
      var targetW = w * 1.08;
      var dhP = img.naturalHeight * (targetW / img.naturalWidth);
      ctx.globalAlpha = bgRitualId === 'kindred_respite' ? 0.62 : 0.46;
      ctx.drawImage(img, (w - targetW) / 2, 400, targetW, dhP);
    } else {
      var targetH = h * (bgRitualId === 'kindred_respite' ? 0.96 : 1.06);
      var dwL = img.naturalWidth * (targetH / img.naturalHeight);
      ctx.globalAlpha = bgRitualId === 'kindred_respite' ? 0.68 : 0.52;
      var drawX = bgRitualId === 'kindred_respite' ? w - dwL * 0.96 : w - dwL * 0.88;
      ctx.drawImage(img, drawX, h - targetH + 18, dwL, targetH);
    }

    var veil = isPoster ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, 0);
    if (isPoster) {
      veil.addColorStop(0, 'rgba(3, 8, 12, 0.84)');
      veil.addColorStop(0.22, 'rgba(3, 8, 12, 0.22)');
      veil.addColorStop(0.54, hexToRgba(accent, 0.06));
      veil.addColorStop(0.78, 'rgba(3, 8, 12, 0.62)');
      veil.addColorStop(1, 'rgba(2, 6, 9, 0.92)');
    } else {
      veil.addColorStop(0, 'rgba(4, 10, 14, 0.88)');
      veil.addColorStop(0.46, 'rgba(4, 10, 14, 0.56)');
      veil.addColorStop(0.72, 'rgba(4, 10, 14, 0.14)');
      veil.addColorStop(1, hexToRgba(accent, 0.08));
    }
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawCornerBracket(ctx, x, y, dx, dy, accent, arm, dotOffset, dotR, lineW) {
    ctx.save();
    ctx.strokeStyle = hexToRgba(accent, 0.75);
    ctx.lineWidth = lineW;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x, y + dy * arm);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * arm, y);
    ctx.stroke();

    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.beginPath();
    ctx.arc(x + dx * dotOffset, y + dy * dotOffset, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCosmeticBorderOverlay(ctx, w, h, borderId, isPoster) {
    if (!borderId || borderId === 'none') return;
    var palette = {
      obsidian_mist: { outer: '#64748b', inner: '#2de2b3', glow: 'rgba(45, 226, 179, 0.35)' },
      shadow_sovereign: { outer: '#a855f7', inner: '#fde047', glow: 'rgba(168, 85, 247, 0.4)' },
      crimson_ward: { outer: '#ef4444', inner: '#fca5a5', glow: 'rgba(239, 68, 68, 0.42)' },
    }[borderId];
    if (!palette) return;
    var pad = isPoster ? 20 : 10;
    var rad = isPoster ? 36 : 24;
    ctx.save();
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = isPoster ? 26 : 18;
    roundedRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, rad);
    ctx.lineWidth = isPoster ? 7 : 5;
    ctx.strokeStyle = palette.outer;
    ctx.stroke();
    ctx.shadowBlur = 0;
    roundedRectPath(ctx, pad + (isPoster ? 12 : 7), pad + (isPoster ? 12 : 7), w - (pad + (isPoster ? 12 : 7)) * 2, h - (pad + (isPoster ? 12 : 7)) * 2, Math.max(8, rad - 8));
    ctx.lineWidth = isPoster ? 2.5 : 1.6;
    ctx.strokeStyle = palette.inner;
    ctx.stroke();
    ctx.restore();
  }

  function drawDoubleFrame(ctx, w, h, padOut, padIn, radOut, radIn, accent, bracketCfg) {
    roundedRectPath(ctx, padOut, padOut, w - padOut * 2, h - padOut * 2, radOut);
    ctx.lineWidth = bracketCfg.frameW;
    ctx.strokeStyle = hexToRgba(accent, 0.44);
    ctx.stroke();

    roundedRectPath(ctx, padIn, padIn, w - padIn * 2, h - padIn * 2, radIn);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.085)';
    ctx.stroke();

    var corners = [[padOut, padOut, 1, 1], [w - padOut, padOut, -1, 1], [padOut, h - padOut, 1, -1], [w - padOut, h - padOut, -1, -1]];
    for (var i = 0; i < corners.length; i++) {
      drawCornerBracket(ctx, corners[i][0], corners[i][1], corners[i][2], corners[i][3], accent, bracketCfg.arm, bracketCfg.dotOffset, bracketCfg.dotR, bracketCfg.lineW);
    }
  }

  function drawEmbers(ctx, embers, accent) {
    for (var i = 0; i < embers.length; i++) {
      ctx.fillStyle = hexToRgba(accent, embers[i].a);
      ctx.beginPath();
      ctx.arc(embers[i].x, embers[i].y, embers[i].r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTiltBar(ctx, x, y, w, barH, barOffset, tickW, tilt, labelFont, valFont) {
    var tierColors = TILT_TIER_COLORS[tilt.tier] || TILT_TIER_COLORS.mid;
    var level = Math.max(1, Math.min(10, Number(tilt.level) || 5));

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = labelFont;
    ctx.fillText('TILT-O-METER', x, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = tierColors[1];
    ctx.font = valFont;
    ctx.fillText('TILT: ' + level + '/10 \u00B7 ' + String(tilt.label || 'Tilted').toUpperCase(), x + w, y);
    ctx.textAlign = 'left';

    var barY = y + barOffset;
    var rad = barH / 2;
    roundedRectPath(ctx, x, barY, w, barH, rad);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    var fillW = Math.max(barH * 1.5, (level / 10) * w);
    roundedRectPath(ctx, x, barY, fillW, barH, rad);
    var grad = ctx.createLinearGradient(x, barY, x + fillW, barY);
    grad.addColorStop(0, tierColors[0]);
    grad.addColorStop(1, tierColors[1]);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.fillStyle = 'rgba(4, 10, 14, 0.55)';
    for (var seg = 1; seg < 10; seg++) {
      ctx.fillRect(x + (w / 10) * seg - tickW / 2, barY, tickW, barH);
    }
    return barY;
  }

  function drawLanternEmblem(ctx, cx, cy, scale, accent) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    var halo = ctx.createRadialGradient(0, 8, 8, 0, 8, 128);
    halo.addColorStop(0, hexToRgba(accent, 0.28));
    halo.addColorStop(0.5, hexToRgba(accent, 0.08));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 8, 128, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(148, 184, 192, 0.26)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, -118, 6, 10, 0, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = hexToRgba(accent, 0.45);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -101, 5, 8, 0, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#0e1b21';
    ctx.strokeStyle = hexToRgba(accent, 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -88); ctx.lineTo(22, -66); ctx.lineTo(48, -56); ctx.lineTo(38, -44);
    ctx.lineTo(-38, -44); ctx.lineTo(-48, -56); ctx.lineTo(-22, -66);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = 'rgba(5, 18, 22, 0.88)';
    ctx.strokeStyle = hexToRgba(accent, 0.48);
    ctx.beginPath();
    ctx.moveTo(-38, -44); ctx.lineTo(-52, 12); ctx.lineTo(-40, 68);
    ctx.lineTo(40, 68); ctx.lineTo(52, 12); ctx.lineTo(38, -44);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    var core = ctx.createRadialGradient(0, 12, 4, 0, 12, 46);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.28, hexToRgba(accent, 0.92));
    core.addColorStop(0.7, hexToRgba(accent, 0.28));
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(0, 12, 46, 0, Math.PI * 2); ctx.fill();

    var wisps = [[-18, -10, 3.4], [20, -4, 2.8], [-12, 34, 2.6], [16, 30, 3.2]];
    ctx.fillStyle = hexToRgba(accent, 0.85);
    for (var i = 0; i < wisps.length; i++) {
      ctx.beginPath(); ctx.arc(wisps[i][0], wisps[i][1], wisps[i][2], 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = '#182a32';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-38, -44); ctx.quadraticCurveTo(-54, 12, -40, 68);
    ctx.moveTo(38, -44); ctx.quadraticCurveTo(54, 12, 40, 68);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -44); ctx.quadraticCurveTo(-22, 12, -16, 68);
    ctx.moveTo(16, -44); ctx.quadraticCurveTo(22, 12, 16, 68);
    ctx.stroke();

    ctx.fillStyle = '#0e1b21';
    ctx.strokeStyle = hexToRgba(accent, 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-44, 68); ctx.lineTo(44, 68); ctx.lineTo(32, 86); ctx.lineTo(-32, 86);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-22, 86); ctx.lineTo(22, 86); ctx.lineTo(0, 126);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(0, 77, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawViegoCrownCrest(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale || 1, scale || 1);
    ctx.shadowColor = 'rgba(19, 138, 107, 0.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(19, 138, 107, 0.28)';
    ctx.strokeStyle = '#42cfa8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -28); ctx.lineTo(12, 8); ctx.lineTo(44, -12); ctx.lineTo(28, 22);
    ctx.lineTo(-28, 22); ctx.lineTo(-44, -12); ctx.lineTo(-12, 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#a6f4de';
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(5, 2); ctx.lineTo(0, 14); ctx.lineTo(-5, 2);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = '#42cfa8';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(30, 30); ctx.stroke();
    ctx.restore();
  }

  function drawSennaAbsolutionStamp(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    if (scale) ctx.scale(scale, scale);
    ctx.rotate(-0.08);
    var w = 286;
    var h = 76;
    ctx.shadowColor = 'rgba(200, 155, 60, 0.44)';
    ctx.shadowBlur = 22;
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fillStyle = 'rgba(8, 9, 12, 0.96)';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#c89b3c';
    ctx.stroke();
    ctx.shadowBlur = 0;

    roundedRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 6);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(237, 227, 204, 0.42)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ede3cc';
    ctx.font = '800 19px "Cinzel", Georgia, serif';
    ctx.fillText('ABSOLUTION', 0, -11);
    ctx.fillStyle = '#c89b3c';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText('+1 BONUS SOUL \u00B7 SENNA', 0, 14);
    ctx.restore();
  }

  function drawViegoEchoStamp(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    if (scale) ctx.scale(scale, scale);
    ctx.rotate(-0.1);
    var w = 312;
    var h = 84;
    ctx.shadowColor = 'rgba(19, 138, 107, 0.6)';
    ctx.shadowBlur = 24;
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fillStyle = 'rgba(3, 11, 14, 0.96)';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#138a6b';
    ctx.stroke();
    ctx.shadowBlur = 0;

    roundedRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 6);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(66, 207, 168, 0.45)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c8efe4';
    ctx.font = '800 18px "Cinzel", Georgia, serif';
    ctx.fillText('RUINED ECHO  \u00D72 SOULS', 0, -13);
    ctx.fillStyle = '#42cfa8';
    ctx.font = 'italic 700 13px "Cinzel", Georgia, serif';
    ctx.fillText('\u2014 Viego, The Ruined King', 0, 15);
    ctx.restore();
  }

  function drawBrandSigil(ctx, x, y, accent) {
    ctx.save();
    roundedRectPath(ctx, x, y, 42, 42, 11);
    var bg = ctx.createLinearGradient(x, y, x + 42, y + 42);
    bg.addColorStop(0, hexToRgba(accent, 0.28));
    bg.addColorStop(1, 'rgba(6, 16, 20, 0.95)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(accent, 0.6);
    ctx.stroke();

    var cx = x + 21;
    var cy = y + 21;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 9, cy - 3); ctx.lineTo(cx + 9, cy + 6);
    ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 9, cy + 6); ctx.lineTo(cx - 9, cy - 3);
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(cx, cy + 1, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawDiamondDivider(ctx, cx, y, halfSpan, accent) {
    ctx.save();
    var leftGrad = ctx.createLinearGradient(cx - halfSpan, y, cx - 18, y);
    leftGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    leftGrad.addColorStop(1, hexToRgba(accent, 0.65));
    ctx.fillStyle = leftGrad;
    ctx.fillRect(cx - halfSpan, y - 1, halfSpan - 18, 2);

    var rightGrad = ctx.createLinearGradient(cx + 18, y, cx + halfSpan, y);
    rightGrad.addColorStop(0, hexToRgba(accent, 0.65));
    rightGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(cx + 18, y - 1, halfSpan - 18, 2);

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, y - 8); ctx.lineTo(cx + 8, y); ctx.lineTo(cx, y + 8); ctx.lineTo(cx - 8, y);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* ---- 1200x630 Landscape Soul Receipt Card ---- */

  function drawCard(canvas, rawData, champImg) {
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    var m = normalizeCardData(rawData);

    var bgGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    if (m.isSenna) {
      bgGrad.addColorStop(0, '#06070a');
      bgGrad.addColorStop(0.52, '#14120c');
      bgGrad.addColorStop(1, '#040507');
    } else {
      bgGrad.addColorStop(0, '#040a0e');
      bgGrad.addColorStop(0.52, '#071217');
      bgGrad.addColorStop(1, '#03070a');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    if (champImg) drawChampionBg(ctx, champImg, m.bgRitualId, m.accent, CARD_W, CARD_H, false);

    if (m.isSenna) {
      var sennaGlow = ctx.createRadialGradient(990, 260, 16, 990, 260, 420);
      sennaGlow.addColorStop(0, 'rgba(237, 227, 204, 0.14)');
      sennaGlow.addColorStop(0.5, 'rgba(200, 155, 60, 0.11)');
      sennaGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sennaGlow;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    }

    [[180, 120, 440, 0.16], [990, 320, 360, 0.2]].forEach(function (g) {
      var rg = ctx.createRadialGradient(g[0], g[1], 14, g[0], g[1], g[2]);
      rg.addColorStop(0, hexToRgba(m.accent, g[3]));
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    });

    drawEmbers(ctx, [
      { x: 110, y: 510, r: 2.2, a: 0.35 }, { x: 240, y: 185, r: 1.8, a: 0.25 },
      { x: 540, y: 98, r: 2.4, a: 0.3 }, { x: 760, y: 495, r: 2.0, a: 0.28 },
      { x: 870, y: 175, r: 2.6, a: 0.42 }, { x: 1090, y: 245, r: 2.2, a: 0.38 },
      { x: 1065, y: 465, r: 3.0, a: 0.32 }, { x: 920, y: 470, r: 1.9, a: 0.26 },
    ], m.accent);

    drawDoubleFrame(ctx, CARD_W, CARD_H, 22, 32, 20, 14, m.accent, { frameW: 2, arm: 26, dotOffset: 7, dotR: 2.4, lineW: 2.5 });
    drawCosmeticBorderOverlay(ctx, CARD_W, CARD_H, m.cosmeticBorder, false);
    drawLanternEmblem(ctx, 995, 316, 1.32, m.accent);
    drawBrandSigil(ctx, 64, 58, m.accent);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#eefaf6';
    ctx.font = '800 22px "Cinzel", Georgia, serif';
    ctx.fillText('SOUL HARVESTER', 120, 58);
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('SHADOW ISLES BOUNTY RECEIPT', 121, 86);

    ctx.font = '700 13px "JetBrains Mono", monospace';
    var verdictW = ctx.measureText(m.verdictText).width + (m.isSpecialChamp ? 32 : 38);
    var verdictX = CARD_W - 64 - verdictW;
    roundedRectPath(ctx, verdictX, 62, verdictW, 36, 18);
    ctx.fillStyle = hexToRgba(m.accent, 0.14); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = hexToRgba(m.accent, 0.62); ctx.stroke();
    if (!m.isSpecialChamp) {
      ctx.fillStyle = m.accent;
      ctx.beginPath(); ctx.arc(verdictX + 16, 80, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#eefaf6';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.verdictText, verdictX + (m.isSpecialChamp ? 16 : 27), 80);

    var divGrad = ctx.createLinearGradient(64, 120, 820, 120);
    divGrad.addColorStop(0, hexToRgba(m.accent, 0.45));
    divGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.08)');
    divGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = divGrad;
    ctx.fillRect(64, 118, 760, 1.5);

    var contentX = 64;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(m.isKindred ? 'SPARED SUMMONER' : 'HARVESTED SUMMONER', contentX, 142);

    var nameMaxW = m.regionLabel ? 650 : 760;
    var nameSize = fitFontSize(ctx, m.targetName, nameMaxW, 50, 28, '700 {size}px "JetBrains Mono", monospace');
    var displayTarget = truncateToWidth(ctx, m.targetName, nameMaxW);
    ctx.save();
    ctx.shadowColor = hexToRgba(m.accent, 0.32);
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f4fffc';
    ctx.font = '700 ' + nameSize + 'px "JetBrains Mono", monospace';
    ctx.fillText(displayTarget, contentX, 166);
    ctx.restore();

    if (m.regionLabel) {
      var nameWidth = ctx.measureText(displayTarget).width;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      var regW = ctx.measureText(m.regionLabel).width + 26;
      var regX = contentX + nameWidth + 16;
      var regY = 166 + Math.max(4, (nameSize - 32) / 2);
      roundedRectPath(ctx, regX, regY, regW, 32, 8);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = hexToRgba(m.accent, 0.45); ctx.stroke();
      ctx.fillStyle = '#dbeee8'; ctx.textBaseline = 'middle';
      ctx.fillText(m.regionLabel, regX + 13, regY + 16);
    }

    var champNote = m.viegoDouble ? 'RUINED ECHO (+2 SOULS) \u2014 SIGNED BY VIEGO' : CHAMPION_CALLOUTS[m.ritual.id] || '';
    var ritualLabel = champNote || 'Ritual: ' + m.ritual.name;
    ctx.textBaseline = 'top';
    ctx.fillStyle = m.accent;
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateToWidth(ctx, ritualLabel, 560), contentX, 232);
    var ritualW = Math.min(560, ctx.measureText(ritualLabel).width);
    ctx.fillStyle = '#6f8b86';
    ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      m.isKindred
        ? '  \u00B7  Soul Unwarded (+0 Souls)'
        : m.isKalista
          ? '  \u00B7  12h Oathsworn Ward'
          : '  \u00B7  ' + m.cooldownHours + 'h Soul Ward Sealed',
      contentX + ritualW,
      232
    );

    roundedRectPath(ctx, contentX, 272, 768, 122, 14);
    ctx.fillStyle = 'rgba(6, 17, 22, 0.88)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)'; ctx.stroke();
    roundedRectPath(ctx, contentX, 272, 5, 122, 3);
    ctx.fillStyle = m.accent; ctx.fill();

    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      m.isKindred ? 'ATTEMPTED CRIME (DENIED)' : m.isKalista ? 'ATTEMPTED CRIME (PREVENTED)' : 'CRIME AGAINST LP',
      contentX + 24,
      290
    );
    ctx.fillStyle = '#e6f7f2';
    ctx.font = '600 23px "Plus Jakarta Sans", system-ui, sans-serif';
    var quoteLines = wrapLines(ctx, '\u201C' + m.crimeText + '\u201D', 720, 2);
    for (var l = 0; l < quoteLines.length; l++) ctx.fillText(quoteLines[l], contentX + 24, 318 + l * 32);

    var barY = drawTiltBar(ctx, contentX, 420, 768, 16, 26, 2, m.tilt, '700 12px "Plus Jakarta Sans", system-ui, sans-serif', '700 13px "JetBrains Mono", monospace');
    ctx.fillStyle = '#8ea9a4';
    ctx.font = 'italic 500 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateToWidth(ctx, m.calmQuote, 768), contentX, barY + 28);

    if (m.viegoDouble) {
      drawViegoCrownCrest(ctx, CARD_W / 2, 46, 0.92);
      drawViegoEchoStamp(ctx, 965, 186, 1);
    } else if (m.isSenna) {
      drawSennaAbsolutionStamp(ctx, 965, 186, 1);
    } else if (m.ironCladReceipt) {
      ctx.save();
      ctx.strokeStyle = 'rgba(163, 188, 177, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48);
      ctx.translate(970, 186);
      ctx.rotate(-0.11);
      ctx.fillStyle = 'rgba(18, 25, 22, 0.92)';
      ctx.strokeStyle = '#9fb8ad';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-108, -24, 216, 48);
      ctx.strokeRect(-108, -24, 216, 48);
      ctx.fillStyle = '#e2efe9';
      ctx.font = '800 16px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IRON REVENANT', 0, 1);
      ctx.restore();
    }
    if (m.fiddleTerrified) {
      ctx.save();
      ctx.translate(968, m.viegoDouble || m.ironCladReceipt ? 250 : 186);
      ctx.rotate(0.08);
      ctx.fillStyle = 'rgba(28, 6, 8, 0.92)';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-114, -22, 228, 44);
      ctx.strokeRect(-114, -22, 228, 44);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '800 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('03:33 TERRIFIED', 0, 1);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.fillRect(64, 524, CARD_W - 128, 1);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    var footerPrefix = m.isKindred ? 'Denied for ' : 'Claimed by ';
    ctx.fillText(footerPrefix, 64, 560);
    var prefixW = ctx.measureText(footerPrefix).width;
    ctx.fillStyle = m.reaperRiotId ? '#eefaf6' : '#9bb5b0';
    ctx.font = m.reaperRiotId ? '700 17px "JetBrains Mono", monospace' : 'italic 600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateToWidth(ctx, m.reaperRiotId || 'Anonymous Reaper', 420), 64 + prefixW, 560);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(formatTimestamp(m.timestamp) + '   \u00B7   ' + m.siteLabel, CARD_W - 64, 560);
    ctx.textAlign = 'left';
  }

  /* ---- 1080x1920 Vertical 9:16 Wanted Story Poster ---- */

  function drawStoryPoster(canvas, rawData, champImg) {
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    var m = normalizeCardData(rawData);
    var cx = POSTER_W / 2;

    var bgGrad = ctx.createLinearGradient(0, 0, 0, POSTER_H);
    if (m.isSenna) {
      bgGrad.addColorStop(0, '#06070a');
      bgGrad.addColorStop(0.32, '#14120c');
      bgGrad.addColorStop(0.68, '#0c0b09');
      bgGrad.addColorStop(1, '#040507');
    } else {
      bgGrad.addColorStop(0, '#03080c');
      bgGrad.addColorStop(0.32, '#07141a');
      bgGrad.addColorStop(0.68, '#051015');
      bgGrad.addColorStop(1, '#020609');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    if (champImg) drawChampionBg(ctx, champImg, m.bgRitualId, m.accent, POSTER_W, POSTER_H, true);

    if (m.isSenna) {
      var sennaPosterGlow = ctx.createRadialGradient(cx, 540, 24, cx, 540, 520);
      sennaPosterGlow.addColorStop(0, 'rgba(237, 227, 204, 0.14)');
      sennaPosterGlow.addColorStop(0.5, 'rgba(200, 155, 60, 0.11)');
      sennaPosterGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sennaPosterGlow;
      ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    }

    [[250, 520, 0.2], [620, 480, 0.24], [1780, 540, 0.14]].forEach(function (g) {
      var rg = ctx.createRadialGradient(cx, g[0], 24, cx, g[0], g[1]);
      rg.addColorStop(0, hexToRgba(m.accent, g[2]));
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    });

    drawEmbers(ctx, [
      { x: 145, y: 240, r: 3.0, a: 0.36 }, { x: 925, y: 290, r: 2.6, a: 0.32 },
      { x: 210, y: 470, r: 3.4, a: 0.42 }, { x: 865, y: 520, r: 2.8, a: 0.38 },
      { x: 155, y: 740, r: 2.4, a: 0.3 }, { x: 930, y: 790, r: 3.6, a: 0.44 },
      { x: 280, y: 860, r: 2.2, a: 0.28 }, { x: 790, y: 880, r: 2.5, a: 0.32 },
      { x: 120, y: 1120, r: 3.2, a: 0.3 }, { x: 955, y: 1180, r: 2.6, a: 0.28 },
      { x: 165, y: 1450, r: 2.4, a: 0.26 }, { x: 915, y: 1520, r: 3.0, a: 0.34 },
      { x: 230, y: 1710, r: 2.8, a: 0.3 }, { x: 845, y: 1740, r: 2.5, a: 0.32 },
    ], m.accent);

    drawDoubleFrame(ctx, POSTER_W, POSTER_H, 44, 58, 28, 20, m.accent, { frameW: 2.5, arm: 42, dotOffset: 12, dotR: 3.6, lineW: 3.5 });
    drawCosmeticBorderOverlay(ctx, POSTER_W, POSTER_H, m.cosmeticBorder, true);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#8aa8a2';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('SOUL HARVESTER  \u00B7  SHADOW ISLES SANCTUM', cx, 112);

    var heads = POSTER_HEADLINES[m.ritual.id] || { main: 'WANTED', sub: 'BY THE BLACK MIST' };
    ctx.save();
    ctx.shadowColor = hexToRgba(m.accent, 0.45);
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#f2fffb';
    ctx.font = '800 112px "Cinzel", Georgia, serif';
    ctx.fillText(heads.main, cx, 158);
    ctx.restore();

    ctx.fillStyle = m.accent;
    ctx.font = '700 28px "Cinzel", Georgia, serif';
    ctx.fillText(heads.sub, cx, 282);
    drawDiamondDivider(ctx, cx, 342, 340, m.accent);
    drawLanternEmblem(ctx, cx, 610, 2.02, m.accent);

    if (m.viegoDouble) {
      drawViegoCrownCrest(ctx, cx, 78, 1.15);
      drawViegoEchoStamp(ctx, 765, 470, 1.08);
    } else if (m.isSenna) {
      drawSennaAbsolutionStamp(ctx, 765, 470, 1.08);
    } else if (m.ironCladReceipt) {
      ctx.save();
      ctx.strokeStyle = 'rgba(163, 188, 177, 0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(30, 30, POSTER_W - 60, POSTER_H - 60);
      ctx.translate(765, 470);
      ctx.rotate(-0.1);
      ctx.fillStyle = 'rgba(18, 25, 22, 0.92)';
      ctx.strokeStyle = '#9fb8ad';
      ctx.lineWidth = 3;
      ctx.fillRect(-124, -28, 248, 56);
      ctx.strokeRect(-124, -28, 248, 56);
      ctx.fillStyle = '#e2efe9';
      ctx.font = '800 18px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IRON REVENANT', 0, 1);
      ctx.restore();
    }
    if (m.fiddleTerrified) {
      ctx.save();
      ctx.translate(765, m.viegoDouble || m.ironCladReceipt ? 548 : 470);
      ctx.rotate(0.08);
      ctx.fillStyle = 'rgba(28, 6, 8, 0.92)';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.fillRect(-130, -26, 260, 52);
      ctx.strokeRect(-130, -26, 260, 52);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '800 17px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('03:33 TERRIFIED', 0, 1);
      ctx.restore();
    }

    ctx.font = '700 20px "JetBrains Mono", monospace';
    var verdictW = Math.min(860, ctx.measureText(m.verdictText).width + (m.isSpecialChamp ? 52 : 64));
    var verdictX = cx - verdictW / 2;
    roundedRectPath(ctx, verdictX, 890, verdictW, 52, 26);
    ctx.fillStyle = hexToRgba(m.accent, 0.16); ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = hexToRgba(m.accent, 0.68); ctx.stroke();
    if (!m.isSpecialChamp) {
      ctx.fillStyle = m.accent;
      ctx.beginPath(); ctx.arc(verdictX + 24, 916, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#eefaf6';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateToWidth(ctx, m.verdictText, verdictW - (m.isSpecialChamp ? 40 : 56)), cx + (m.isSpecialChamp ? 0 : 8), 916);

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(m.isKindred ? 'SPARED SUMMONER' : 'HARVESTED SUMMONER', cx, 982);

    var nameSize = fitFontSize(ctx, m.targetName, 880, 68, 36, '700 {size}px "JetBrains Mono", monospace');
    ctx.save();
    ctx.shadowColor = hexToRgba(m.accent, 0.36);
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#f4fffc';
    ctx.font = '700 ' + nameSize + 'px "JetBrains Mono", monospace';
    ctx.fillText(truncateToWidth(ctx, m.targetName, 880), cx, 1018);
    ctx.restore();

    var pillY = 1018 + nameSize + 24;
    var pills = [];
    if (m.regionLabel) pills.push({ text: m.regionLabel, accent: true });
    pills.push({ text: m.ritual.name, accent: false });
    pills.push({
      text: m.isKindred ? 'Soul Unwarded (+0)' : m.isKalista ? '12h Oathsworn Ward' : m.cooldownHours + 'h Soul Ward',
      accent: false,
    });

    ctx.font = '700 18px "JetBrains Mono", monospace';
    var widths = pills.map(function (p) { return ctx.measureText(p.text).width + 34; });
    var totalW = widths.reduce(function (a, b) { return a + b; }, 0) + 14 * (pills.length - 1);
    var curX = cx - totalW / 2;
    ctx.textBaseline = 'middle';
    for (var p = 0; p < pills.length; p++) {
      roundedRectPath(ctx, curX, pillY, widths[p], 40, 12);
      ctx.fillStyle = pills[p].accent ? hexToRgba(m.accent, 0.16) : 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = pills[p].accent ? hexToRgba(m.accent, 0.6) : 'rgba(255, 255, 255, 0.14)';
      ctx.stroke();
      ctx.fillStyle = pills[p].accent ? '#f2fffb' : '#cde4de';
      ctx.fillText(pills[p].text, curX + widths[p] / 2, pillY + 20);
      curX += widths[p] + 14;
    }

    var plaqueX = cx - 440;
    roundedRectPath(ctx, plaqueX, 1196, 880, 216, 20);
    ctx.fillStyle = 'rgba(6, 17, 22, 0.9)'; ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'; ctx.stroke();
    roundedRectPath(ctx, plaqueX + 32, 1196, 816, 4, 2);
    ctx.fillStyle = m.accent; ctx.fill();

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      m.isKindred ? 'ATTEMPTED CRIME (DENIED)' : m.isKalista ? 'ATTEMPTED CRIME (PREVENTED)' : 'CRIME AGAINST LP',
      cx,
      1222
    );

    ctx.fillStyle = '#e8f9f4';
    ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
    var crimeLines = wrapLines(ctx, '\u201C' + m.crimeText + '\u201D', 796, 3);
    var startY = 1260 + Math.max(0, ((3 - crimeLines.length) * 44) / 2);
    for (var l = 0; l < crimeLines.length; l++) ctx.fillText(crimeLines[l], cx, startY + l * 44);

    var barY = drawTiltBar(ctx, plaqueX, 1456, 880, 22, 34, 3, m.tilt, '700 16px "Plus Jakarta Sans", system-ui, sans-serif', '700 17px "JetBrains Mono", monospace');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8faaa4';
    ctx.font = 'italic 500 20px "Plus Jakarta Sans", system-ui, sans-serif';
    var calmLines = wrapLines(ctx, m.calmQuote, 856, 2);
    for (var c = 0; c < calmLines.length; c++) ctx.fillText(calmLines[c], cx, barY + 40 + c * 28);

    drawDiamondDivider(ctx, cx, 1650, 380, m.accent);
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 19px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(m.isKindred ? 'Denied for' : 'Claimed by', cx, 1678);
    ctx.fillStyle = m.reaperRiotId ? '#eefaf6' : '#a8c2bc';
    ctx.font = m.reaperRiotId ? '700 24px "JetBrains Mono", monospace' : 'italic 600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateToWidth(ctx, m.reaperRiotId || 'Anonymous Reaper', 760), cx, 1708);
    ctx.fillStyle = '#6f8b86';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(formatTimestamp(m.timestamp), cx, 1746);

    ctx.font = '700 18px "JetBrains Mono", monospace';
    var urlW = ctx.measureText(m.siteLabel).width + 48;
    roundedRectPath(ctx, cx - urlW / 2, 1784, urlW, 40, 20);
    ctx.fillStyle = hexToRgba(m.accent, 0.12); ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = hexToRgba(m.accent, 0.48); ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2f8f2';
    ctx.fillText(m.siteLabel, cx, 1804);
    ctx.textAlign = 'left';
  }

  /* ---- Export & Share Pipeline ---- */

  var fontsReady = false;

  function waitForFonts() {
    if (fontsReady || !document.fonts || !document.fonts.ready) return Promise.resolve();
    var readyPromise = document.fonts.ready.then(function () { fontsReady = true; });
    return Promise.race([readyPromise, new Promise(function (r) { setTimeout(r, 600); })]);
  }

  function canvasToPngBlob(canvas) {
    return new Promise(function (resolve, reject) {
      var release = function () {
        canvas.width = 0;
        canvas.height = 0;
      };
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          release();
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode PNG blob'));
        }, 'image/png');
      } else {
        try {
          var bin = atob(canvas.toDataURL('image/png').split(',')[1]);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          release();
          resolve(new Blob([bytes], { type: 'image/png' }));
        } catch (err) {
          release();
          reject(err);
        }
      }
    });
  }

  function renderVariantBlob(variant, reapData) {
    var isPoster = variant === 'poster';
    var drawFn = isPoster ? drawStoryPoster : drawCard;
    var w = isPoster ? POSTER_W : CARD_W;
    var h = isPoster ? POSTER_H : CARD_H;
    var bgId = reapData && reapData.viegoDouble
      ? 'viego_domination'
      : reapData && (reapData.sennaAbsolution || (reapData.ritual && reapData.ritual.id === 'senna_absolution'))
        ? 'senna_absolution'
        : reapData && reapData.ritual && reapData.ritual.id;

    var render = function (skipBg) {
      return Promise.all([waitForFonts(), skipBg ? Promise.resolve(null) : loadChampionBgImage(bgId)])
        .then(function (res) {
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          drawFn(canvas, reapData || {}, res[1]);
          return canvasToPngBlob(canvas);
        });
    };

    return render(false).catch(function () { return render(true); });
  }

  function triggerBlobDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function downloadReceiptCard(reapData) {
    var filename = 'soul-receipt-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    return renderVariantBlob('card', reapData).then(function (blob) {
      triggerBlobDownload(blob, filename);
      return true;
    });
  }

  function downloadStoryPoster(reapData) {
    var filename = 'wanted-poster-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    return renderVariantBlob('poster', reapData).then(function (blob) {
      triggerBlobDownload(blob, filename);
      return true;
    });
  }

  function isMobileShareContext() {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    var coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    return coarse || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  }

  function shareOrDownloadStoryPoster(reapData) {
    var filename = 'wanted-poster-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    return renderVariantBlob('poster', reapData).then(function (blob) {
      var canShare =
        isMobileShareContext() &&
        typeof File !== 'undefined' &&
        navigator.share &&
        typeof navigator.canShare === 'function';
      if (canShare) {
        try {
          var file = new File([blob], filename, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            return navigator
              .share({
                files: [file],
                title: 'Wanted by the Black Mist',
                text: reapData && reapData.targetName
                  ? reapData.targetName + ' \u2014 sealed in the Soul Lantern'
                  : 'Sealed in the Soul Lantern',
              })
              .then(function () { return { ok: true, method: 'share' }; })
              .catch(function (err) {
                if (err && err.name === 'AbortError') return { ok: true, method: 'cancelled' };
                triggerBlobDownload(blob, filename);
                return { ok: true, method: 'download' };
              });
          }
        } catch (_err) {
          // Fall through to direct download
        }
      }
      triggerBlobDownload(blob, filename);
      return { ok: true, method: 'download' };
    });
  }

  function writeResolvedBlobOrDownload(blobPromise, filename) {
    return blobPromise
      .then(function (blob) {
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(
          function () { return { ok: true, method: 'clipboard' }; },
          function () {
            triggerBlobDownload(blob, filename);
            return { ok: true, method: 'download' };
          }
        );
      })
      .catch(function () { return { ok: false, method: 'error' }; });
  }

  function copyReceiptCard(reapData) {
    var filename = 'soul-receipt-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    var canWriteImage =
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      window.isSecureContext;

    var blobPromise = renderVariantBlob('card', reapData);
    if (!canWriteImage) {
      return blobPromise
        .then(function (blob) {
          triggerBlobDownload(blob, filename);
          return { ok: true, method: 'download' };
        })
        .catch(function () { return { ok: false, method: 'error' }; });
    }

    try {
      return navigator.clipboard
        .write([new ClipboardItem({ 'image/png': blobPromise })])
        .then(function () { return { ok: true, method: 'clipboard' }; })
        .catch(function () { return writeResolvedBlobOrDownload(blobPromise, filename); });
    } catch (_syncErr) {
      return writeResolvedBlobOrDownload(blobPromise, filename);
    }
  }

  ns.downloadReceiptCard = downloadReceiptCard;
  ns.copyReceiptCard = copyReceiptCard;
  ns.downloadStoryPoster = downloadStoryPoster;
  ns.shareOrDownloadStoryPoster = shareOrDownloadStoryPoster;
})((window.SoulHarvester = window.SoulHarvester || {}));
