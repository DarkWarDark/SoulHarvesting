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

  function hexToRgba(hex, alpha) {
    var clean = String(hex || '#2de2b3').replace('#', '').trim();
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var num = parseInt(clean, 16);
    if (isNaN(num)) return 'rgba(45, 226, 179, ' + alpha + ')';
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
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
        lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) {
          var rest = [current].concat(words.slice(i + 1)).join(' ');
          while (rest.length > 3 && ctx.measureText(rest + '…').width > maxWidth) {
            rest = rest.slice(0, -1).trim();
          }
          lines.push(ctx.measureText(rest).width > maxWidth ? rest + '…' : rest);
          return lines;
        }
      }
    }
    lines.push(current);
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

  function truncateToWidth(ctx, text, maxWidth) {
    var str = String(text || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (str.length > 3 && ctx.measureText(str + '…').width > maxWidth) {
      str = str.slice(0, -1);
    }
    return str + '…';
  }

  function formatTimestamp(ts) {
    var d = new Date(ts || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ' · ' + hh + ':' + mm;
  }

  var SPECIAL_CHAMPION_BG = {
    karthus_requiem: {
      src: './img/champions/karthus-cutout.png',
      accent: '#16804a',
      mode: 'cutout',
    },
    kalista_save: {
      src: './img/champions/kalista-cutout.png',
      accent: '#17c3d1',
      mode: 'cutout',
    },
    viego_domination: {
      src: './img/champions/viego-cutout.png',
      accent: '#138a6b',
      mode: 'cutout',
    },
    realm_of_death: {
      src: './img/champions/morde-glimpse.jpg',
      accent: '#769487',
      mode: 'cover',
    },
  };

  function resolveRitualAccent(ritual) {
    if (ritual && ritual.id && SPECIAL_CHAMPION_BG[ritual.id]) {
      return ritual.accent || SPECIAL_CHAMPION_BG[ritual.id].accent;
    }
    return (ritual && ritual.accent) || '#2de2b3';
  }

  function loadChampionBgImage(ritualId) {
    var cfg = ritualId ? SPECIAL_CHAMPION_BG[ritualId] : null;
    if (!cfg || !cfg.src || typeof Image === 'undefined') {
      return Promise.resolve(null);
    }
    return new Promise(function (resolve) {
      var settled = false;
      var done = function (img) {
        if (settled) return;
        settled = true;
        resolve(img);
      };
      var img = new Image();
      img.onload = function () {
        done(img.naturalWidth > 0 ? img : null);
      };
      img.onerror = function () {
        done(null);
      };
      setTimeout(function () {
        done(null);
      }, 1500);
      img.src = cfg.src;
    });
  }

  function drawChampionBgOnCard(ctx, img, ritualId, accent) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    var cfg = SPECIAL_CHAMPION_BG[ritualId] || { mode: 'cutout' };
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    if (cfg.mode === 'cover') {
      var scaleC = Math.max(CARD_W / img.naturalWidth, CARD_H / img.naturalHeight);
      var dwC = img.naturalWidth * scaleC;
      var dhC = img.naturalHeight * scaleC;
      ctx.globalAlpha = 0.34;
      ctx.drawImage(img, (CARD_W - dwC) / 2, (CARD_H - dhC) / 2, dwC, dhC);
    } else {
      var targetH = CARD_H * 1.06;
      var scale = targetH / img.naturalHeight;
      var dw = img.naturalWidth * scale;
      var dh = targetH;
      var dx = CARD_W - dw * 0.88;
      var dy = CARD_H - dh + 18;
      ctx.globalAlpha = 0.52;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Soft left-side obsidian veil so all typography stays razor-sharp while champion pops on the right
    var veil = ctx.createLinearGradient(0, 0, CARD_W, 0);
    veil.addColorStop(0, 'rgba(4, 10, 14, 0.88)');
    veil.addColorStop(0.46, 'rgba(4, 10, 14, 0.56)');
    veil.addColorStop(0.72, 'rgba(4, 10, 14, 0.14)');
    veil.addColorStop(1, hexToRgba(accent, 0.08));
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ctx.restore();
  }

  function drawChampionBgOnPoster(ctx, img, ritualId, accent) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    var cfg = SPECIAL_CHAMPION_BG[ritualId] || { mode: 'cutout' };
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    if (cfg.mode === 'cover') {
      var scaleC = Math.max(POSTER_W / img.naturalWidth, POSTER_H / img.naturalHeight);
      var dwC = img.naturalWidth * scaleC;
      var dhC = img.naturalHeight * scaleC;
      ctx.globalAlpha = 0.32;
      ctx.drawImage(img, (POSTER_W - dwC) / 2, (POSTER_H - dhC) / 2, dwC, dhC);
    } else {
      var targetW = POSTER_W * 1.08;
      var scale = targetW / img.naturalWidth;
      var dw = targetW;
      var dh = img.naturalHeight * scale;
      var dx = (POSTER_W - dw) / 2;
      var dy = 400;
      ctx.globalAlpha = 0.46;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Top & bottom obsidian vignette masks so headlines & crime plaque stay crisp
    var vMask = ctx.createLinearGradient(0, 0, 0, POSTER_H);
    vMask.addColorStop(0, 'rgba(3, 8, 12, 0.84)');
    vMask.addColorStop(0.22, 'rgba(3, 8, 12, 0.22)');
    vMask.addColorStop(0.54, hexToRgba(accent, 0.06));
    vMask.addColorStop(0.78, 'rgba(3, 8, 12, 0.62)');
    vMask.addColorStop(1, 'rgba(2, 6, 9, 0.92)');
    ctx.fillStyle = vMask;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    ctx.restore();
  }

  function getChampionCallout(ritualId) {
    switch (ritualId) {
      case 'karthus_requiem':
        return 'KARTHUS APPEARED — REQUIEM DETONATED (+3 SOULS)';
      case 'viego_domination':
        return 'VIEGO APPEARED — SOVEREIGN\u2019S DOMINATION';
      case 'realm_of_death':
        return 'MORDEKAISER HAMMERED THEM INTO THE DEATH REALM';
      case 'kalista_save':
        return 'KALISTA INTERVENED — FATE\u2019S CALL (12H WARD)';
      case 'lantern':
        return 'THRESH SEALED THEIR SOUL IN THE LANTERN';
      default:
        return '';
    }
  }

  function getPosterHeadlines(ritualId) {
    if (ritualId === 'kalista_save') {
      return { main: 'SAVED', sub: 'BY KALISTA\u2019S FATE\u2019S CALL' };
    }
    if (ritualId === 'karthus_requiem') {
      return { main: 'MARKED', sub: 'BY KARTHUS\u2019S REQUIEM' };
    }
    if (ritualId === 'viego_domination') {
      return { main: 'POSSESSED', sub: 'BY THE RUINED KING' };
    }
    if (ritualId === 'realm_of_death') {
      return { main: 'BANISHED', sub: 'BY MORDEKAISER\u2019S NIGHTFALL' };
    }
    return { main: 'WANTED', sub: 'BY THE BLACK MIST' };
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

  function drawCornerBracket(ctx, x, y, dx, dy, accent) {
    ctx.save();
    ctx.strokeStyle = hexToRgba(accent, 0.72);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x, y + dy * 26);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * 26, y);
    ctx.stroke();

    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.beginPath();
    ctx.arc(x + dx * 7, y + dy * 7, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLanternEmblem(ctx, cx, cy, scale, accent) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Outer ambient halo
    var halo = ctx.createRadialGradient(0, 8, 8, 0, 8, 128);
    halo.addColorStop(0, hexToRgba(accent, 0.28));
    halo.addColorStop(0.5, hexToRgba(accent, 0.08));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 8, 128, 0, Math.PI * 2);
    ctx.fill();

    // Hanging chain
    ctx.strokeStyle = 'rgba(148, 184, 192, 0.26)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, -118, 6, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(accent, 0.45);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -101, 5, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Crown cap
    ctx.fillStyle = '#0e1b21';
    ctx.strokeStyle = hexToRgba(accent, 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(22, -66);
    ctx.lineTo(48, -56);
    ctx.lineTo(38, -44);
    ctx.lineTo(-38, -44);
    ctx.lineTo(-48, -56);
    ctx.lineTo(-22, -66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glass chamber
    ctx.fillStyle = 'rgba(5, 18, 22, 0.88)';
    ctx.strokeStyle = hexToRgba(accent, 0.48);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-38, -44);
    ctx.lineTo(-52, 12);
    ctx.lineTo(-40, 68);
    ctx.lineTo(40, 68);
    ctx.lineTo(52, 12);
    ctx.lineTo(38, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Core soul orb
    var core = ctx.createRadialGradient(0, 12, 4, 0, 12, 46);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.28, hexToRgba(accent, 0.92));
    core.addColorStop(0.7, hexToRgba(accent, 0.28));
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 12, 46, 0, Math.PI * 2);
    ctx.fill();

    // Floating soul wisps inside chamber
    var wisps = [
      { x: -18, y: -10, r: 3.4 },
      { x: 20, y: -4, r: 2.8 },
      { x: -12, y: 34, r: 2.6 },
      { x: 16, y: 30, r: 3.2 },
    ];
    for (var i = 0; i < wisps.length; i++) {
      ctx.fillStyle = hexToRgba(accent, 0.85);
      ctx.beginPath();
      ctx.arc(wisps[i].x, wisps[i].y, wisps[i].r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iron ribs
    ctx.strokeStyle = '#182a32';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-38, -44);
    ctx.quadraticCurveTo(-54, 12, -40, 68);
    ctx.moveTo(38, -44);
    ctx.quadraticCurveTo(54, 12, 40, 68);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -44);
    ctx.quadraticCurveTo(-22, 12, -16, 68);
    ctx.moveTo(16, -44);
    ctx.quadraticCurveTo(22, 12, 16, 68);
    ctx.stroke();

    // Bottom base & spike
    ctx.fillStyle = '#0e1b21';
    ctx.strokeStyle = hexToRgba(accent, 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-44, 68);
    ctx.lineTo(44, 68);
    ctx.lineTo(32, 86);
    ctx.lineTo(-32, 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-22, 86);
    ctx.lineTo(22, 86);
    ctx.lineTo(0, 126);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gem
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 77, 4.2, 0, Math.PI * 2);
    ctx.fill();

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
    ctx.lineJoin = 'miter';

    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(12, 8);
    ctx.lineTo(44, -12);
    ctx.lineTo(28, 22);
    ctx.lineTo(-28, 22);
    ctx.lineTo(-44, -12);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#a6f4de';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(5, 2);
    ctx.lineTo(0, 14);
    ctx.lineTo(-5, 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#42cfa8';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30, 30);
    ctx.lineTo(30, 30);
    ctx.stroke();

    ctx.restore();
  }

  function drawViegoEchoStamp(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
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
    ctx.fillText('RUINED ECHO  ×2 SOULS', 0, -13);

    ctx.fillStyle = '#42cfa8';
    ctx.font = 'italic 700 13px "Cinzel", Georgia, serif';
    ctx.fillText('— Viego, The Ruined King', 0, 15);

    ctx.restore();
  }

  function drawRevengeStamp(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.14);

    var w = 278;
    var h = 76;

    // Crimson glow
    ctx.shadowColor = 'rgba(239, 68, 68, 0.55)';
    ctx.shadowBlur = 24;

    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fillStyle = 'rgba(42, 7, 12, 0.92)';
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();

    ctx.shadowBlur = 0;

    // Inner dashed/hairline frame
    roundedRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 6);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(252, 165, 165, 0.55)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fecaca';
    ctx.font = '800 20px "Cinzel", Georgia, serif';
    ctx.fillText('BLOOD FEUD', 0, -11);

    ctx.fillStyle = '#f87171';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('★  REVENGE CLAIMED  ★', 0, 14);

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

    // Mini diamond lantern flame
    var cx = x + 21;
    var cy = y + 21;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx + 9, cy - 3);
    ctx.lineTo(cx + 9, cy + 6);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx - 9, cy + 6);
    ctx.lineTo(cx - 9, cy - 3);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCard(canvas, data, champImg) {
    var ctx = canvas.getContext('2d');
    var ritual = data.ritual || ns.RITUALS[0];
    var accent = resolveRitualAccent(ritual);
    var tilt = data.tilt || ns.getTiltMeta(5);
    var regionMeta = ns.getRegion ? ns.getRegion(data.region) : null;
    var regionLabel = regionMeta ? regionMeta.label : (data.region ? String(data.region).toUpperCase() : '');
    var targetName = String(data.targetName || 'Unknown Summoner');
    var crimeText = String(data.offense || '').trim() || ns.RECEIPT_NO_CRIME || 'crimes too heinous to type';
    var isRevenge = Boolean(data.isRevenge);
    var reaperRiotId = data.reaperRiotId ? String(data.reaperRiotId) : '';
    var cooldownHours = (ns.SOUL_SHIELD && ns.SOUL_SHIELD.cooldownHours) || 1;

    // 1. Deep Obsidian Background
    var bgGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    bgGrad.addColorStop(0, '#040a0e');
    bgGrad.addColorStop(0.52, '#071217');
    bgGrad.addColorStop(1, '#03070a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    // Special encounter champion background art (Karthus / Kalista / Mordekaiser)
    if (champImg) {
      drawChampionBgOnCard(ctx, champImg, ritual.id, accent);
    }

    // Ambient spectral radial glows
    var topLeftGlow = ctx.createRadialGradient(180, 120, 10, 180, 120, 440);
    topLeftGlow.addColorStop(0, hexToRgba(accent, 0.16));
    topLeftGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topLeftGlow;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    var rightGlow = ctx.createRadialGradient(990, 320, 20, 990, 320, 360);
    rightGlow.addColorStop(0, hexToRgba(accent, 0.2));
    rightGlow.addColorStop(0.6, hexToRgba(accent, 0.05));
    rightGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rightGlow;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    if (isRevenge) {
      var bloodGlow = ctx.createRadialGradient(960, 140, 10, 960, 140, 300);
      bloodGlow.addColorStop(0, 'rgba(239, 68, 68, 0.18)');
      bloodGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bloodGlow;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    }

    // Subtle mist particles
    var embers = [
      { x: 110, y: 510, r: 2.2, a: 0.35 },
      { x: 240, y: 185, r: 1.8, a: 0.25 },
      { x: 540, y: 98, r: 2.4, a: 0.3 },
      { x: 760, y: 495, r: 2.0, a: 0.28 },
      { x: 870, y: 175, r: 2.6, a: 0.42 },
      { x: 1090, y: 245, r: 2.2, a: 0.38 },
      { x: 1065, y: 465, r: 3.0, a: 0.32 },
      { x: 920, y: 470, r: 1.9, a: 0.26 },
    ];
    for (var i = 0; i < embers.length; i++) {
      ctx.fillStyle = hexToRgba(accent, embers[i].a);
      ctx.beginPath();
      ctx.arc(embers[i].x, embers[i].y, embers[i].r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Gothic Double Spectral Frame
    roundedRectPath(ctx, 22, 22, CARD_W - 44, CARD_H - 44, 20);
    ctx.lineWidth = 2;
    ctx.strokeStyle = hexToRgba(accent, 0.42);
    ctx.stroke();

    roundedRectPath(ctx, 32, 32, CARD_W - 64, CARD_H - 64, 14);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.stroke();

    drawCornerBracket(ctx, 22, 22, 1, 1, accent);
    drawCornerBracket(ctx, CARD_W - 22, 22, -1, 1, accent);
    drawCornerBracket(ctx, 22, CARD_H - 22, 1, -1, accent);
    drawCornerBracket(ctx, CARD_W - 22, CARD_H - 22, -1, -1, accent);

    // 3. Right-side Lantern Emblem
    drawLanternEmblem(ctx, 995, 316, 1.32, accent);

    // 4. Header Row
    drawBrandSigil(ctx, 64, 58, accent);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#eefaf6';
    ctx.font = '800 22px "Cinzel", Georgia, serif';
    ctx.fillText('SOUL HARVESTER', 120, 58);

    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('SHADOW ISLES BOUNTY RECEIPT', 121, 86);

    // Verdict pill (top right)
    var isSpecialChamp = Boolean(SPECIAL_CHAMPION_BG[ritual.id]);
    var verdictText = String(data.verdict || ritual.verdict || 'SOUL CLAIMED').toUpperCase();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    var verdictW = ctx.measureText(verdictText).width + (isSpecialChamp ? 32 : 38);
    var verdictX = CARD_W - 64 - verdictW;
    var verdictY = 62;

    roundedRectPath(ctx, verdictX, verdictY, verdictW, 36, 18);
    ctx.fillStyle = hexToRgba(accent, 0.14);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(accent, 0.62);
    ctx.stroke();

    if (!isSpecialChamp) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(verdictX + 16, verdictY + 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#eefaf6';
    ctx.textBaseline = 'middle';
    ctx.fillText(verdictText, verdictX + (isSpecialChamp ? 16 : 27), verdictY + 18);

    // Header subtle divider
    var divGrad = ctx.createLinearGradient(64, 120, 820, 120);
    divGrad.addColorStop(0, hexToRgba(accent, 0.45));
    divGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.08)');
    divGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = divGrad;
    ctx.fillRect(64, 118, 760, 1.5);

    // 5. Target Riot ID + Region + Ritual Row
    var contentX = 64;
    var contentMaxW = 760;

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('HARVESTED SUMMONER', contentX, 142);

    // Target name (auto-scaled)
    var nameMaxW = regionLabel ? contentMaxW - 110 : contentMaxW;
    var nameSize = fitFontSize(
      ctx,
      targetName,
      nameMaxW,
      50,
      28,
      '700 {size}px "JetBrains Mono", monospace'
    );
    var displayTarget = truncateToWidth(ctx, targetName, nameMaxW);

    ctx.save();
    ctx.shadowColor = hexToRgba(accent, 0.32);
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f4fffc';
    ctx.font = '700 ' + nameSize + 'px "JetBrains Mono", monospace';
    ctx.fillText(displayTarget, contentX, 166);
    ctx.restore();

    var nameWidth = ctx.measureText(displayTarget).width;
    if (regionLabel) {
      ctx.font = '700 15px "JetBrains Mono", monospace';
      var regW = ctx.measureText(regionLabel).width + 26;
      var regX = contentX + nameWidth + 16;
      var regY = 166 + Math.max(4, (nameSize - 32) / 2);

      roundedRectPath(ctx, regX, regY, regW, 32, 8);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = hexToRgba(accent, 0.45);
      ctx.stroke();

      ctx.fillStyle = '#dbeee8';
      ctx.textBaseline = 'middle';
      ctx.fillText(regionLabel, regX + 13, regY + 16);
    }

    // Ritual subtitle line + Champion Cameo Callout
    var isKalistaCard = ritual.id === 'kalista_save';
    var championNote = data.viegoDouble
      ? 'RUINED ECHO (+2 SOULS) — SIGNED BY VIEGO'
      : getChampionCallout(ritual.id);
    ctx.textBaseline = 'top';
    ctx.fillStyle = accent;
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    var ritualLabel = championNote || ('Ritual: ' + ritual.name);
    ctx.fillText(truncateToWidth(ctx, ritualLabel, 560), contentX, 232);

    var ritualW = Math.min(560, ctx.measureText(ritualLabel).width);
    ctx.fillStyle = '#6f8b86';
    ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
    var wardSuffix = isKalistaCard
      ? '  ·  12h Oathsworn Ward'
      : '  ·  ' + cooldownHours + 'h Soul Ward Sealed';
    ctx.fillText(wardSuffix, contentX + ritualW, 232);

    // 6. Crime Quote Box
    var quoteY = 272;
    var quoteH = 122;
    var quoteW = 768;

    roundedRectPath(ctx, contentX, quoteY, quoteW, quoteH, 14);
    ctx.fillStyle = 'rgba(6, 17, 22, 0.88)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.stroke();

    // Left accent stripe
    roundedRectPath(ctx, contentX, quoteY, 5, quoteH, 3);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(isKalistaCard ? 'ATTEMPTED CRIME (PREVENTED)' : 'CRIME AGAINST LP', contentX + 24, quoteY + 18);

    ctx.fillStyle = '#e6f7f2';
    ctx.font = '600 23px "Plus Jakarta Sans", system-ui, sans-serif';
    var quoteLines = wrapLines(ctx, '“' + crimeText + '”', quoteW - 48, 2);
    for (var l = 0; l < quoteLines.length; l++) {
      ctx.fillText(quoteLines[l], contentX + 24, quoteY + 46 + l * 32);
    }

    // 7. Tilt-O-Meter Bar
    var tiltY = 420;
    var tiltW = 768;
    var tierColors = TILT_TIER_COLORS[tilt.tier] || TILT_TIER_COLORS.mid;
    var level = Math.max(1, Math.min(10, Number(tilt.level) || 5));

    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TILT-O-METER', contentX, tiltY);

    var tiltSummary = 'TILT: ' + level + '/10 · ' + String(tilt.label || 'Tilted').toUpperCase();
    ctx.textAlign = 'right';
    ctx.fillStyle = tierColors[1];
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(tiltSummary, contentX + tiltW, tiltY);
    ctx.textAlign = 'left';

    // Track
    var barY = tiltY + 26;
    var barH = 16;
    roundedRectPath(ctx, contentX, barY, tiltW, barH, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    // Fill
    var fillW = Math.max(24, (level / 10) * tiltW);
    roundedRectPath(ctx, contentX, barY, fillW, barH, 8);
    var barGrad = ctx.createLinearGradient(contentX, barY, contentX + fillW, barY);
    barGrad.addColorStop(0, tierColors[0]);
    barGrad.addColorStop(1, tierColors[1]);
    ctx.fillStyle = barGrad;
    ctx.fill();

    // Segment ticks (1..9)
    ctx.fillStyle = 'rgba(4, 10, 14, 0.55)';
    for (var seg = 1; seg < 10; seg++) {
      var segX = contentX + (tiltW / 10) * seg;
      ctx.fillRect(segX - 1, barY, 2, barH);
    }

    // Calm quote subtle whisper
    ctx.fillStyle = '#8ea9a4';
    ctx.font = 'italic 500 14px "Plus Jakarta Sans", system-ui, sans-serif';
    var calmText = truncateToWidth(ctx, data.calmQuote || ritual.calmQuote || '', tiltW);
    ctx.fillText(calmText, contentX, barY + 28);

    // 8. Blood Feud Revenge Stamp or Viego Ruined Echo Signature Stamp + Top Crown (ONLY on double reap)
    if (isRevenge) {
      drawRevengeStamp(ctx, 985, 190);
    } else if (data.viegoDouble) {
      drawViegoCrownCrest(ctx, CARD_W / 2, 46, 0.92);
      drawViegoEchoStamp(ctx, 965, 186);
    }

    // 9. Footer / Signature Bar
    var footerTop = 524;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.fillRect(64, footerTop, CARD_W - 128, 1);

    ctx.textBaseline = 'middle';
    var footerMidY = footerTop + 36;

    // Signature on left
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    var claimedPrefix = 'Claimed by ';
    ctx.fillText(claimedPrefix, 64, footerMidY);
    var prefixW = ctx.measureText(claimedPrefix).width;

    var sigName = reaperRiotId || 'Anonymous Reaper';
    ctx.fillStyle = reaperRiotId ? '#eefaf6' : '#9bb5b0';
    ctx.font = reaperRiotId
      ? '700 17px "JetBrains Mono", monospace'
      : 'italic 600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateToWidth(ctx, sigName, 420), 64 + prefixW, footerMidY);

    // Timestamp + site URL on right
    var siteLabel = String(ns.SITE_URL || 'soulharvesting.pages.dev').replace(/^https?:\/\//, '');
    var rightMeta = formatTimestamp(data.timestamp) + '   ·   ' + siteLabel;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(rightMeta, CARD_W - 64, footerMidY);
    ctx.textAlign = 'left';
  }

  function drawPosterCornerBracket(ctx, x, y, dx, dy, accent) {
    ctx.save();
    ctx.strokeStyle = hexToRgba(accent, 0.78);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x, y + dy * 42);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * 42, y);
    ctx.stroke();

    ctx.fillStyle = hexToRgba(accent, 0.92);
    ctx.beginPath();
    ctx.arc(x + dx * 12, y + dy * 12, 3.6, 0, Math.PI * 2);
    ctx.fill();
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
    ctx.moveTo(cx, y - 8);
    ctx.lineTo(cx + 8, y);
    ctx.lineTo(cx, y + 8);
    ctx.lineTo(cx - 8, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** Draws the 1080x1920 vertical 9:16 "WANTED BY THE BLACK MIST" story poster. */
  function drawStoryPoster(canvas, data, champImg) {
    var ctx = canvas.getContext('2d');
    var ritual = data.ritual || ns.RITUALS[0];
    var accent = resolveRitualAccent(ritual);
    var tilt = data.tilt || ns.getTiltMeta(5);
    var regionMeta = ns.getRegion ? ns.getRegion(data.region) : null;
    var regionLabel = regionMeta ? regionMeta.label : (data.region ? String(data.region).toUpperCase() : '');
    var targetName = String(data.targetName || 'Unknown Summoner');
    var crimeText = String(data.offense || '').trim() || ns.RECEIPT_NO_CRIME || 'crimes too heinous to type';
    var isRevenge = Boolean(data.isRevenge);
    var reaperRiotId = data.reaperRiotId ? String(data.reaperRiotId) : '';
    var cooldownHours = (ns.SOUL_SHIELD && ns.SOUL_SHIELD.cooldownHours) || 1;
    var cx = POSTER_W / 2;

    // 1. Deep Shadow Isles Vertical Obsidian Gradient
    var bgGrad = ctx.createLinearGradient(0, 0, 0, POSTER_H);
    bgGrad.addColorStop(0, '#03080c');
    bgGrad.addColorStop(0.32, '#07141a');
    bgGrad.addColorStop(0.68, '#051015');
    bgGrad.addColorStop(1, '#020609');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    // Special encounter champion background art (Karthus / Kalista / Mordekaiser)
    if (champImg) {
      drawChampionBgOnPoster(ctx, champImg, ritual.id, accent);
    }

    // Top crown ambient glow
    var topGlow = ctx.createRadialGradient(cx, 250, 20, cx, 250, 520);
    topGlow.addColorStop(0, hexToRgba(accent, 0.2));
    topGlow.addColorStop(0.55, hexToRgba(accent, 0.05));
    topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    // Center lantern spotlight
    var midGlow = ctx.createRadialGradient(cx, 620, 30, cx, 620, 480);
    midGlow.addColorStop(0, hexToRgba(accent, 0.24));
    midGlow.addColorStop(0.55, hexToRgba(accent, 0.07));
    midGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = midGlow;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    // Subtle bottom mist pool
    var botGlow = ctx.createRadialGradient(cx, 1780, 20, cx, 1780, 540);
    botGlow.addColorStop(0, hexToRgba(accent, 0.14));
    botGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = botGlow;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    if (isRevenge) {
      var bloodGlow = ctx.createRadialGradient(780, 480, 20, 780, 480, 380);
      bloodGlow.addColorStop(0, 'rgba(239, 68, 68, 0.22)');
      bloodGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bloodGlow;
      ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    }

    // Floating spectral embers
    var embers = [
      { x: 145, y: 240, r: 3.0, a: 0.36 },
      { x: 925, y: 290, r: 2.6, a: 0.32 },
      { x: 210, y: 470, r: 3.4, a: 0.42 },
      { x: 865, y: 520, r: 2.8, a: 0.38 },
      { x: 155, y: 740, r: 2.4, a: 0.3 },
      { x: 930, y: 790, r: 3.6, a: 0.44 },
      { x: 280, y: 860, r: 2.2, a: 0.28 },
      { x: 790, y: 880, r: 2.5, a: 0.32 },
      { x: 120, y: 1120, r: 3.2, a: 0.3 },
      { x: 955, y: 1180, r: 2.6, a: 0.28 },
      { x: 165, y: 1450, r: 2.4, a: 0.26 },
      { x: 915, y: 1520, r: 3.0, a: 0.34 },
      { x: 230, y: 1710, r: 2.8, a: 0.3 },
      { x: 845, y: 1740, r: 2.5, a: 0.32 },
    ];
    for (var i = 0; i < embers.length; i++) {
      ctx.fillStyle = hexToRgba(accent, embers[i].a);
      ctx.beginPath();
      ctx.arc(embers[i].x, embers[i].y, embers[i].r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Gothic Double Frame
    var padOuter = 44;
    var padInner = 58;
    roundedRectPath(ctx, padOuter, padOuter, POSTER_W - padOuter * 2, POSTER_H - padOuter * 2, 28);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = hexToRgba(accent, 0.46);
    ctx.stroke();

    roundedRectPath(ctx, padInner, padInner, POSTER_W - padInner * 2, POSTER_H - padInner * 2, 20);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.stroke();

    drawPosterCornerBracket(ctx, padOuter, padOuter, 1, 1, accent);
    drawPosterCornerBracket(ctx, POSTER_W - padOuter, padOuter, -1, 1, accent);
    drawPosterCornerBracket(ctx, padOuter, POSTER_H - padOuter, 1, -1, accent);
    drawPosterCornerBracket(ctx, POSTER_W - padOuter, POSTER_H - padOuter, -1, -1, accent);

    // 3. Top Header (respects IG / TikTok safe top zone)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#8aa8a2';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('SOUL HARVESTER  ·  SHADOW ISLES SANCTUM', cx, 112);

    // Poster headline (dynamic for Kalista / Karthus / Mordekaiser / standard)
    var posterHeads = getPosterHeadlines(ritual.id);
    ctx.save();
    ctx.shadowColor = hexToRgba(accent, 0.45);
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#f2fffb';
    ctx.font = '800 112px "Cinzel", Georgia, serif';
    ctx.fillText(posterHeads.main, cx, 158);
    ctx.restore();

    // Subtitle
    ctx.fillStyle = accent;
    ctx.font = '700 28px "Cinzel", Georgia, serif';
    ctx.fillText(posterHeads.sub, cx, 282);

    drawDiamondDivider(ctx, cx, 342, 340, accent);

    // 4. Centerpiece Lantern Emblem
    drawLanternEmblem(ctx, cx, 610, 2.02, accent);

    // Blood Feud revenge stamp or Viego Ruined Echo signature stamp (angled top-right of lantern)
    if (isRevenge) {
      ctx.save();
      ctx.translate(785, 470);
      ctx.scale(1.12, 1.12);
      drawRevengeStamp(ctx, 0, 0);
      ctx.restore();
    } else if (data.viegoDouble) {
      drawViegoCrownCrest(ctx, cx, 78, 1.15);
      ctx.save();
      ctx.translate(765, 470);
      ctx.scale(1.08, 1.08);
      drawViegoEchoStamp(ctx, 0, 0);
      ctx.restore();
    }

    // 5. Verdict Pill
    var isSpecialPoster = Boolean(SPECIAL_CHAMPION_BG[ritual.id]);
    var verdictText = String(data.verdict || ritual.verdict || 'SOUL CLAIMED').toUpperCase();
    ctx.font = '700 20px "JetBrains Mono", monospace';
    var verdictW = Math.min(860, ctx.measureText(verdictText).width + (isSpecialPoster ? 52 : 64));
    var verdictX = cx - verdictW / 2;
    var verdictY = 890;

    roundedRectPath(ctx, verdictX, verdictY, verdictW, 52, 26);
    ctx.fillStyle = hexToRgba(accent, 0.16);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = hexToRgba(accent, 0.68);
    ctx.stroke();

    if (!isSpecialPoster) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(verdictX + 24, verdictY + 26, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#eefaf6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      truncateToWidth(ctx, verdictText, verdictW - (isSpecialPoster ? 40 : 56)),
      cx + (isSpecialPoster ? 0 : 8),
      verdictY + 26
    );

    // 6. Harvested Summoner Target Block
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('HARVESTED SUMMONER', cx, 982);

    var targetMaxW = 880;
    var nameSize = fitFontSize(
      ctx,
      targetName,
      targetMaxW,
      68,
      36,
      '700 {size}px "JetBrains Mono", monospace'
    );
    var displayTarget = truncateToWidth(ctx, targetName, targetMaxW);

    ctx.save();
    ctx.shadowColor = hexToRgba(accent, 0.36);
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#f4fffc';
    ctx.font = '700 ' + nameSize + 'px "JetBrains Mono", monospace';
    ctx.fillText(displayTarget, cx, 1018);
    ctx.restore();

    // Region + Ritual + Soul Ward meta pills row
    var pillY = 1018 + nameSize + 24;
    var pills = [];
    if (regionLabel) {
      pills.push({ text: regionLabel, accent: true });
    }
    pills.push({ text: ritual.name, accent: false });
    pills.push({ text: cooldownHours + 'h Soul Ward', accent: false });

    ctx.font = '700 18px "JetBrains Mono", monospace';
    var pillGap = 14;
    var pillWidths = [];
    var totalPillW = 0;
    for (var p = 0; p < pills.length; p++) {
      var pw = ctx.measureText(pills[p].text).width + 34;
      pillWidths.push(pw);
      totalPillW += pw;
    }
    totalPillW += pillGap * (pills.length - 1);

    var curPillX = cx - totalPillW / 2;
    ctx.textBaseline = 'middle';
    for (var p2 = 0; p2 < pills.length; p2++) {
      var w2 = pillWidths[p2];
      roundedRectPath(ctx, curPillX, pillY, w2, 40, 12);
      ctx.fillStyle = pills[p2].accent ? hexToRgba(accent, 0.16) : 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = pills[p2].accent ? hexToRgba(accent, 0.6) : 'rgba(255, 255, 255, 0.14)';
      ctx.stroke();

      ctx.fillStyle = pills[p2].accent ? '#f2fffb' : '#cde4de';
      ctx.fillText(pills[p2].text, curPillX + w2 / 2, pillY + 20);
      curPillX += w2 + pillGap;
    }

    // 7. Crime Against LP Plaque
    var plaqueW = 880;
    var plaqueX = cx - plaqueW / 2;
    var plaqueY = 1196;
    var plaqueH = 216;

    roundedRectPath(ctx, plaqueX, plaqueY, plaqueW, plaqueH, 20);
    ctx.fillStyle = 'rgba(6, 17, 22, 0.9)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.stroke();

    // Top accent bar inside plaque
    roundedRectPath(ctx, plaqueX + 32, plaqueY, plaqueW - 64, 4, 2);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      ritual.id === 'kalista_save' ? 'ATTEMPTED CRIME (PREVENTED)' : 'CRIME AGAINST LP',
      cx,
      plaqueY + 26
    );

    ctx.fillStyle = '#e8f9f4';
    ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
    var crimeLines = wrapLines(ctx, '“' + crimeText + '”', plaqueW - 84, 3);
    var lineH = 44;
    var blockStartY = plaqueY + 64 + Math.max(0, ((3 - crimeLines.length) * lineH) / 2);
    for (var l = 0; l < crimeLines.length; l++) {
      ctx.fillText(crimeLines[l], cx, blockStartY + l * lineH);
    }

    // 8. Tilt-O-Meter Impact Bar
    var tiltY = 1456;
    var tiltW = 880;
    var tiltX = cx - tiltW / 2;
    var tierColors = TILT_TIER_COLORS[tilt.tier] || TILT_TIER_COLORS.mid;
    var level = Math.max(1, Math.min(10, Number(tilt.level) || 5));

    ctx.textAlign = 'left';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TILT-O-METER', tiltX, tiltY);

    var tiltSummary = 'TILT: ' + level + '/10 · ' + String(tilt.label || 'Tilted').toUpperCase();
    ctx.textAlign = 'right';
    ctx.fillStyle = tierColors[1];
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText(tiltSummary, tiltX + tiltW, tiltY);

    var barY = tiltY + 34;
    var barH = 22;
    roundedRectPath(ctx, tiltX, barY, tiltW, barH, 11);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    var fillW = Math.max(32, (level / 10) * tiltW);
    roundedRectPath(ctx, tiltX, barY, fillW, barH, 11);
    var barGrad = ctx.createLinearGradient(tiltX, barY, tiltX + fillW, barY);
    barGrad.addColorStop(0, tierColors[0]);
    barGrad.addColorStop(1, tierColors[1]);
    ctx.fillStyle = barGrad;
    ctx.fill();

    // Segment ticks (1..9)
    ctx.fillStyle = 'rgba(4, 10, 14, 0.55)';
    for (var seg = 1; seg < 10; seg++) {
      var segX = tiltX + (tiltW / 10) * seg;
      ctx.fillRect(segX - 1.5, barY, 3, barH);
    }

    // Calm quote whisper (centered, up to 2 lines)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8faaa4';
    ctx.font = 'italic 500 20px "Plus Jakarta Sans", system-ui, sans-serif';
    var calmLines = wrapLines(ctx, data.calmQuote || ritual.calmQuote || '', tiltW - 24, 2);
    for (var c = 0; c < calmLines.length; c++) {
      ctx.fillText(calmLines[c], cx, barY + 40 + c * 28);
    }

    // 9. Footer / Signature & Site URL Pill
    drawDiamondDivider(ctx, cx, 1650, 380, accent);

    var sigName = reaperRiotId || 'Anonymous Reaper';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7f9d98';
    ctx.font = '600 19px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Claimed by', cx, 1678);

    ctx.fillStyle = reaperRiotId ? '#eefaf6' : '#a8c2bc';
    ctx.font = reaperRiotId
      ? '700 24px "JetBrains Mono", monospace'
      : 'italic 600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateToWidth(ctx, sigName, 760), cx, 1708);

    ctx.fillStyle = '#6f8b86';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(formatTimestamp(data.timestamp), cx, 1746);

    // Bottom glowing URL pill
    var siteLabel = String(ns.SITE_URL || 'soulharvesting.pages.dev').replace(/^https?:\/\//, '');
    ctx.font = '700 18px "JetBrains Mono", monospace';
    var urlW = ctx.measureText(siteLabel).width + 48;
    var urlX = cx - urlW / 2;
    var urlY = 1784;

    roundedRectPath(ctx, urlX, urlY, urlW, 40, 20);
    ctx.fillStyle = hexToRgba(accent, 0.12);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = hexToRgba(accent, 0.48);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2f8f2';
    ctx.fillText(siteLabel, cx, urlY + 20);
    ctx.textAlign = 'left';
  }

  function waitForFonts() {
    if (!document.fonts || !document.fonts.ready) {
      return Promise.resolve();
    }
    return Promise.race([
      document.fonts.ready,
      new Promise(function (resolve) {
        setTimeout(resolve, 600);
      }),
    ]);
  }

  function canvasToPngBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode PNG blob'));
        }, 'image/png');
      } else {
        try {
          var dataUrl = canvas.toDataURL('image/png');
          var bin = atob(dataUrl.split(',')[1]);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve(new Blob([bytes], { type: 'image/png' }));
        } catch (err) {
          reject(err);
        }
      }
    });
  }

  /** Render the 1200x630 Soul Receipt card onto an offscreen canvas. */
  function renderReceiptCard(reapData, skipChampionBg) {
    var ritualId = (reapData && reapData.viegoDouble)
      ? 'viego_domination'
      : (reapData && reapData.ritual && reapData.ritual.id);
    return Promise.all([
      waitForFonts(),
      skipChampionBg ? Promise.resolve(null) : loadChampionBgImage(ritualId),
    ]).then(function (results) {
      var champImg = results[1];
      var canvas = document.createElement('canvas');
      canvas.width = CARD_W;
      canvas.height = CARD_H;
      drawCard(canvas, reapData || {}, champImg);
      return canvas;
    });
  }

  /** Render the 1080x1920 vertical 9:16 Wanted Story Poster onto an offscreen canvas. */
  function renderStoryPoster(reapData, skipChampionBg) {
    var ritualId = (reapData && reapData.viegoDouble)
      ? 'viego_domination'
      : (reapData && reapData.ritual && reapData.ritual.id);
    return Promise.all([
      waitForFonts(),
      skipChampionBg ? Promise.resolve(null) : loadChampionBgImage(ritualId),
    ]).then(function (results) {
      var champImg = results[1];
      var canvas = document.createElement('canvas');
      canvas.width = POSTER_W;
      canvas.height = POSTER_H;
      drawStoryPoster(canvas, reapData || {}, champImg);
      return canvas;
    });
  }

  /** Render and encode the Soul Receipt card as a PNG Blob (with file:// taint fallback). */
  function receiptCardToBlob(reapData) {
    return renderReceiptCard(reapData, false)
      .then(canvasToPngBlob)
      .catch(function () {
        return renderReceiptCard(reapData, true).then(canvasToPngBlob);
      });
  }

  /** Render and encode the 9:16 Wanted Story Poster as a PNG Blob (with file:// taint fallback). */
  function storyPosterToBlob(reapData) {
    return renderStoryPoster(reapData, false)
      .then(canvasToPngBlob)
      .catch(function () {
        return renderStoryPoster(reapData, true).then(canvasToPngBlob);
      });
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
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  /** Trigger a browser download of the generated 1200x630 PNG card. */
  function downloadReceiptCard(reapData) {
    var filename = 'soul-receipt-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    return receiptCardToBlob(reapData).then(function (blob) {
      triggerBlobDownload(blob, filename);
      return true;
    });
  }

  /** Trigger a browser download of the generated 1080x1920 9:16 Wanted Story Poster PNG. */
  function downloadStoryPoster(reapData) {
    var filename = 'wanted-poster-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    return storyPosterToBlob(reapData).then(function (blob) {
      triggerBlobDownload(blob, filename);
      return true;
    });
  }

  function isMobileShareContext() {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    var coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    var mobileUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    return coarse || mobileUa;
  }

  /**
   * On mobile devices that support Web Share Level 2 file sharing, opens the native
   * share sheet (Instagram Stories, TikTok, Discord, etc.) with the 9:16 PNG poster.
   * Falls back seamlessly to a direct PNG download on desktop or unsupported browsers.
   * Resolves to { ok: boolean, method: 'share' | 'download' | 'cancelled' }.
   */
  function shareOrDownloadStoryPoster(reapData) {
    var filename = 'wanted-poster-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    return storyPosterToBlob(reapData).then(function (blob) {
      var canNativeShare =
        isMobileShareContext() &&
        typeof File !== 'undefined' &&
        navigator.share &&
        typeof navigator.canShare === 'function';

      if (canNativeShare) {
        try {
          var file = new File([blob], filename, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            return navigator
              .share({
                files: [file],
                title: 'Wanted by the Black Mist',
                text: reapData && reapData.targetName
                  ? reapData.targetName + ' — sealed in the Soul Lantern'
                  : 'Sealed in the Soul Lantern',
              })
              .then(function () {
                return { ok: true, method: 'share' };
              })
              .catch(function (err) {
                if (err && err.name === 'AbortError') {
                  return { ok: true, method: 'cancelled' };
                }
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

  /**
   * Copy the PNG card to the system clipboard via ClipboardItem.
   * Automatically falls back to downloading the PNG when clipboard image write
   * is unsupported or blocked.
   * Resolves to { ok: boolean, method: 'clipboard' | 'download' | 'error' }.
   */
  function copyReceiptCard(reapData) {
    var filename = 'soul-receipt-' + slugifyFilename(reapData && reapData.targetName) + '.png';
    var canWriteImage =
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      window.isSecureContext;

    if (!canWriteImage) {
      return receiptCardToBlob(reapData)
        .then(function (blob) {
          triggerBlobDownload(blob, filename);
          return { ok: true, method: 'download' };
        })
        .catch(function () {
          return { ok: false, method: 'error' };
        });
    }

    var blobPromise = receiptCardToBlob(reapData);

    // Call navigator.clipboard.write synchronously with Promise<Blob> so Safari/Chromium
    // preserve the user-gesture activation token.
    try {
      var item = new ClipboardItem({ 'image/png': blobPromise });
      return navigator.clipboard
        .write([item])
        .then(function () {
          return { ok: true, method: 'clipboard' };
        })
        .catch(function () {
          // Fallback: try resolved blob or download
          return blobPromise
            .then(function (blob) {
              return navigator.clipboard
                .write([new ClipboardItem({ 'image/png': blob })])
                .then(
                  function () {
                    return { ok: true, method: 'clipboard' };
                  },
                  function () {
                    triggerBlobDownload(blob, filename);
                    return { ok: true, method: 'download' };
                  }
                );
            })
            .catch(function () {
              return { ok: false, method: 'error' };
            });
        });
    } catch (_syncErr) {
      return blobPromise
        .then(function (blob) {
          return navigator.clipboard
            .write([new ClipboardItem({ 'image/png': blob })])
            .then(
              function () {
                return { ok: true, method: 'clipboard' };
              },
              function () {
                triggerBlobDownload(blob, filename);
                return { ok: true, method: 'download' };
              }
            );
        })
        .catch(function () {
          return { ok: false, method: 'error' };
        });
    }
  }

  ns.renderReceiptCard = renderReceiptCard;
  ns.receiptCardToBlob = receiptCardToBlob;
  ns.downloadReceiptCard = downloadReceiptCard;
  ns.copyReceiptCard = copyReceiptCard;
  ns.renderStoryPoster = renderStoryPoster;
  ns.storyPosterToBlob = storyPosterToBlob;
  ns.downloadStoryPoster = downloadStoryPoster;
  ns.shareOrDownloadStoryPoster = shareOrDownloadStoryPoster;
})((window.SoulHarvester = window.SoulHarvester || {}));
