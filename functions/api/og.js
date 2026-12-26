/**
 * Cloudflare Pages Function: GET /api/og
 * Stateless 600x315 PNG generator for dynamic Discord / OpenGraph Bounty cards.
 * Zero DB/KV reads, zero external dependencies, CDN-cached for 24h.
 */

import {
  sanitizeText,
  resolvePublicSin,
  RITUAL_COLORS,
  VALID_REGIONS,
} from './_shared.js';

const WIDTH = 600;
const HEIGHT = 315;

const RITUAL_LABELS = {
  lantern: 'Banish to Lantern',
  shatter: 'Soul Shatter',
  iron_curse: 'Iron IV Curse',
  perma_mute: 'Perma-Mute Seal',
  realm_of_death: 'Realm of Death',
};

// Minimal 5x7 uppercase ASCII bitmap font (each row is 5 bits, MSB left)
const FONT_5X7 = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 18, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  '#': [10, 10, 31, 10, 31, 10, 10],
  '-': [0, 0, 0, 31, 0, 0, 0],
  '_': [0, 0, 0, 0, 0, 0, 31],
  ':': [0, 4, 4, 0, 4, 4, 0],
  '.': [0, 0, 0, 0, 0, 12, 12],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '[': [14, 8, 8, 8, 8, 8, 14],
  ']': [14, 2, 2, 2, 2, 2, 14],
  '|': [4, 4, 4, 4, 4, 4, 4],
  '@': [14, 17, 23, 21, 23, 16, 14],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 6, 4, 0, 4],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  "'": [4, 4, 8, 0, 0, 0, 0],
};

function parseHexRgb(hex, fallback = [45, 226, 179]) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

// Precomputed CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU32(arr, offset, val) {
  arr[offset] = (val >>> 24) & 0xff;
  arr[offset + 1] = (val >>> 16) & 0xff;
  arr[offset + 2] = (val >>> 8) & 0xff;
  arr[offset + 3] = val & 0xff;
}

function pngChunk(type, data) {
  const chunk = new Uint8Array(12 + data.length);
  writeU32(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  writeU32(chunk, 8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

async function deflateZlib(raw) {
  const compressed = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(compressed).arrayBuffer());
}

function blendPixel(buf, x, y, rgb, alpha) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT || alpha <= 0) return;
  const idx = (y * WIDTH + x) * 4;
  if (alpha >= 1) {
    buf[idx] = rgb[0];
    buf[idx + 1] = rgb[1];
    buf[idx + 2] = rgb[2];
    buf[idx + 3] = 255;
    return;
  }
  const inv = 1 - alpha;
  buf[idx] = Math.round(buf[idx] * inv + rgb[0] * alpha);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + rgb[1] * alpha);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + rgb[2] * alpha);
  buf[idx + 3] = 255;
}

function fillRect(buf, x, y, w, h, rgb, alpha = 1) {
  const x0 = Math.max(0, x | 0);
  const y0 = Math.max(0, y | 0);
  const x1 = Math.min(WIDTH, (x + w) | 0);
  const y1 = Math.min(HEIGHT, (y + h) | 0);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      blendPixel(buf, px, py, rgb, alpha);
    }
  }
}

function strokeRect(buf, x, y, w, h, rgb, alpha = 1, t = 1) {
  fillRect(buf, x, y, w, t, rgb, alpha);
  fillRect(buf, x, y + h - t, w, t, rgb, alpha);
  fillRect(buf, x, y, t, h, rgb, alpha);
  fillRect(buf, x + w - t, y, t, h, rgb, alpha);
}

function cleanCardText(raw, maxLen) {
  const up = String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 #\-_:./|@!?+()']/g, '');
  if (up.length <= maxLen) return up;
  return `${up.slice(0, Math.max(1, maxLen - 3))}...`;
}

export function formatCardTarget(rawTarget, regionTag = '', maxLen = 28) {
  const trimmed = String(rawTarget || '').trim();
  if (!trimmed) return 'SOUL HARVESTER';

  let normalized = '';
  const hashIdx = trimmed.indexOf('#');
  if (hashIdx >= 0) {
    const rawName = trimmed.slice(0, hashIdx).trim();
    const rawTag = trimmed.slice(hashIdx + 1).trim();
    const cleanedName = cleanCardText(rawName, Math.max(4, maxLen - 6)).trim();
    const cleanedTag = cleanCardText(rawTag, 6).replace(/[^A-Z0-9]/g, '');
    const safeName = /[A-Z0-9]/.test(cleanedName) ? cleanedName : 'SUMMONER';
    normalized = cleanedTag ? `${safeName}#${cleanedTag}` : safeName;
  } else {
    const cleaned = cleanCardText(trimmed, maxLen).trim();
    normalized = /[A-Z0-9]/.test(cleaned) ? cleaned : 'SHADOW ISLES BOUNTY';
  }

  return cleanCardText(`${normalized}${regionTag || ''}`, maxLen);
}

function drawText(buf, text, x, y, scale, rgb, alpha = 1) {
  const s = Math.max(1, scale | 0);
  const step = 6 * s;
  let cx = x | 0;
  for (let i = 0; i < text.length; i++) {
    const glyph = FONT_5X7[text[i]] || FONT_5X7[' '];
    for (let r = 0; r < 7; r++) {
      const row = glyph[r];
      if (!row) continue;
      for (let c = 0; c < 5; c++) {
        if ((row >> (4 - c)) & 1) {
          fillRect(buf, cx + c * s, y + r * s, s, s, rgb, alpha);
        }
      }
    }
    cx += step;
    if (cx > WIDTH - 20) break;
  }
}

function drawTextCentered(buf, text, y, scale, rgb, alpha = 1) {
  const s = Math.max(1, scale | 0);
  const totalW = Math.max(0, text.length * 6 * s - s);
  const x = Math.round((WIDTH - totalW) / 2);
  drawText(buf, text, x, y, s, rgb, alpha);
}

async function encodePng(rgba) {
  const stride = WIDTH * 4 + 1;
  const raw = new Uint8Array(stride * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    raw[y * stride] = 0; // filter type: None
    raw.set(rgba.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), y * stride + 1);
  }
  const idatData = await deflateZlib(raw);

  const ihdr = new Uint8Array(13);
  writeU32(ihdr, 0, WIDTH);
  writeU32(ihdr, 4, HEIGHT);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const cIHDR = pngChunk('IHDR', ihdr);
  const cIDAT = pngChunk('IDAT', idatData);
  const cIEND = pngChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(sig.length + cIHDR.length + cIDAT.length + cIEND.length);
  let off = 0;
  out.set(sig, off); off += sig.length;
  out.set(cIHDR, off); off += cIHDR.length;
  out.set(cIDAT, off); off += cIDAT.length;
  out.set(cIEND, off);
  return out;
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const target = sanitizeText(url.searchParams.get('target'), 36, '', true);
  const regionKey = sanitizeText(url.searchParams.get('region'), 10, '', true).toLowerCase();
  const regionTag = VALID_REGIONS.has(regionKey) ? ` [${regionKey.toUpperCase()}]` : '';
  const ritualKey = sanitizeText(url.searchParams.get('ritual'), 24, '', true).toLowerCase();
  const ritualLabel = RITUAL_LABELS[ritualKey] || '';
  const publicSin = resolvePublicSin(url.searchParams.get('crime'));
  const accentRgb = parseHexRgb(RITUAL_COLORS[ritualKey] || '#2de2b3');

  const bgTop = [6, 13, 18];
  const bgBot = [10, 24, 30];
  const white = [242, 250, 248];
  const muted = [148, 178, 176];

  const rgba = new Uint8Array(WIDTH * HEIGHT * 4);
  const cx = WIDTH * 0.5;
  const cy = HEIGHT * 0.42;
  for (let y = 0; y < HEIGHT; y++) {
    const base = mixRgb(bgTop, bgBot, y / (HEIGHT - 1));
    const dy = (y - cy) / 210;
    for (let x = 0; x < WIDTH; x++) {
      const dx = (x - cx) / 340;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const glow = Math.max(0, 1 - dist) * 0.22;
      const idx = (y * WIDTH + x) * 4;
      rgba[idx] = Math.round(base[0] * (1 - glow) + accentRgb[0] * glow);
      rgba[idx + 1] = Math.round(base[1] * (1 - glow) + accentRgb[1] * glow);
      rgba[idx + 2] = Math.round(base[2] * (1 - glow) + accentRgb[2] * glow);
      rgba[idx + 3] = 255;
    }
  }

  // Outer & inner Shadow Isles frames
  strokeRect(rgba, 12, 12, WIDTH - 24, HEIGHT - 24, accentRgb, 0.55, 2);
  strokeRect(rgba, 20, 20, WIDTH - 40, HEIGHT - 40, accentRgb, 0.22, 1);

  // Corner accent ticks
  fillRect(rgba, 12, 12, 28, 3, accentRgb, 0.9);
  fillRect(rgba, 12, 12, 3, 28, accentRgb, 0.9);
  fillRect(rgba, WIDTH - 40, 12, 28, 3, accentRgb, 0.9);
  fillRect(rgba, WIDTH - 15, 12, 3, 28, accentRgb, 0.9);
  fillRect(rgba, 12, HEIGHT - 15, 28, 3, accentRgb, 0.9);
  fillRect(rgba, 12, HEIGHT - 40, 3, 28, accentRgb, 0.9);
  fillRect(rgba, WIDTH - 40, HEIGHT - 15, 28, 3, accentRgb, 0.9);
  fillRect(rgba, WIDTH - 15, HEIGHT - 40, 3, 28, accentRgb, 0.9);

  // Header
  drawTextCentered(rgba, 'SOUL HARVESTER // SHADOW ISLES BOUNTY', 42, 2, accentRgb, 0.95);
  fillRect(rgba, 90, 68, WIDTH - 180, 1, accentRgb, 0.45);

  // Target line
  const displayTarget = formatCardTarget(target, regionTag, 28);
  const targetScale = displayTarget.length <= 16 ? 4 : displayTarget.length <= 22 ? 3 : 2;
  const targetY = targetScale === 4 ? 106 : targetScale === 3 ? 112 : 118;
  drawTextCentered(rgba, displayTarget, targetY, targetScale, white, 1);

  // Ritual & Crime badges
  let infoY = 166;
  if (ritualLabel) {
    const rText = cleanCardText(`RITUAL: ${ritualLabel}`, 34);
    drawTextCentered(rgba, rText, infoY, 2, accentRgb, 0.95);
    infoY += 28;
  }
  if (publicSin) {
    const cText = cleanCardText(`CRIME: ${publicSin}`, 36);
    drawTextCentered(rgba, cText, infoY, 2, muted, 0.95);
    infoY += 28;
  }
  if (!ritualLabel && !publicSin) {
    drawTextCentered(rgba, 'SEAL THEIR SOUL IN THE LANTERN', 176, 2, muted, 0.9);
  }

  // Bottom bar
  fillRect(rgba, 60, 244, WIDTH - 120, 1, accentRgb, 0.3);
  drawTextCentered(rgba, 'SOULHARVESTER.ORG  |  CLAIM THIS BOUNTY', 262, 2, muted, 0.85);

  const pngBytes = await encodePng(rgba);
  return new Response(pngBytes, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
