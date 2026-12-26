#!/usr/bin/env node
/**
 * Soul Harvester — Zero-Dependency Verification & Integration Test Suite
 * Run: node scripts/verify.mjs
 *
 * Verifies:
 *  1. Frontend classic JS & Cloudflare Pages Functions ESM syntax
 *  2. HTML/CSS/JS asset links, orphan assets & DOM ID cross-references
 *  3. CSS brace balance, unique/defined @keyframes & stray !important checks
 *  4. Frontend core unit tests (utils, data, share, soulStore, soulShield)
 *  5. Backend Cloudflare Pages Functions integration tests with MockKV
 *     (/api/auth, /api/souls, /api/souls/[key], /api/daily, /api/feed, /api/leaderboard, /api/reaps)
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function pass(label) {
  passed += 1;
  console.log(`  [PASS] ${label}`);
}

function fail(label, err) {
  failed += 1;
  console.error(`  [FAIL] ${label}${err ? `\n         ${err.stack || err.message || err}` : ''}`);
}

async function test(label, fn) {
  try {
    await fn();
    pass(label);
  } catch (err) {
    fail(label, err);
  }
}

function walk(dir, extFilter) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, extFilter));
    else if (!extFilter || extFilter.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

// ============================================================================
// Suite 1: Syntax & Structural Integrity
// ============================================================================
console.log('\n1. Syntax & Structural Integrity');

const jsFiles = walk(path.join(ROOT, 'js'), ['.js']);
const fnFiles = walk(path.join(ROOT, 'functions'), ['.js']);
const cssFiles = walk(path.join(ROOT, 'css'), ['.css']);
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const notFoundHtml = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
const allJsText = jsFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

await test(`Frontend JS syntax (${jsFiles.length} modules)`, () => {
  assert.ok(jsFiles.length > 0, 'No frontend JS files found');
  for (const f of jsFiles) {
    new vm.Script(fs.readFileSync(f, 'utf8'), { filename: path.relative(ROOT, f) });
  }
});

await test(`Backend Cloudflare Functions ESM syntax (${fnFiles.length} modules)`, () => {
  assert.ok(fnFiles.length > 0, 'No backend function files found');
  for (const f of fnFiles) {
    const code = fs.readFileSync(f, 'utf8');
    execFileSync(process.execPath, ['--input-type=module', '--check'], {
      input: code,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  }
});

await test('HTML stacking context & lazy-loaded champion cutouts', () => {
  const canvasIdx = indexHtml.indexOf('<canvas id="mist-canvas"');
  const shellIdx = indexHtml.indexOf('<div class="app-shell">');
  assert.ok(canvasIdx > 0 && shellIdx > canvasIdx, '<canvas id="mist-canvas"> must appear before .app-shell');
  assert.ok(
    indexHtml.includes('data-src="./img/champions/morde-cutout.webp'),
    'Mordekaiser presence cutout should use lazy data-src'
  );
  assert.ok(
    indexHtml.includes('data-src="./img/champions/viego-cutout.webp'),
    'Viego presence cutout should use lazy data-src'
  );
});

// ============================================================================
// Suite 2: Asset, Link, Orphan & DOM ID Integrity
// ============================================================================
console.log('\n2. Asset, Link & DOM Integrity');

const referencedFiles = new Set();

function collectRelativeRefs(sourceText, baseDir, label, regex) {
  let count = 0;
  for (const m of sourceText.matchAll(regex)) {
    const raw = m[1];
    if (!raw || raw.startsWith('http') || raw.startsWith('data:') || raw.startsWith('#')) continue;
    const clean = raw.split('?')[0].split('#')[0];
    const resolved = path.resolve(baseDir, clean);
    assert.ok(fs.existsSync(resolved), `Broken reference in ${label}: "${raw}" -> ${resolved}`);
    referencedFiles.add(path.normalize(resolved).toLowerCase());
    count += 1;
  }
  return count;
}

await test('All relative href/src/data-src links in index.html & 404.html resolve', () => {
  const count =
    collectRelativeRefs(indexHtml, ROOT, 'index.html', /(?:href|src|data-src)="(\.[^"]+)"/g) +
    collectRelativeRefs(notFoundHtml, ROOT, '404.html', /(?:href|src)="(\.[^"]+)"/g);
  assert.ok(count >= 25, `Expected >=25 HTML refs, got ${count}`);
});

await test('All JS ./audio/ and ./img/ asset references resolve', () => {
  const count = collectRelativeRefs(allJsText, ROOT, 'js/**/*.js', /['"](\.\/(?:audio|img)\/[^'"]+)['"]/g);
  assert.ok(count >= 50, `Expected >=50 JS asset refs, got ${count}`);
});

await test('Every CSS url() resolves and no audio/img assets are orphaned', () => {
  for (const f of cssFiles) {
    const noComments = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    collectRelativeRefs(noComments, path.dirname(f), path.relative(ROOT, f), /url\(['"]?([^'")]+)['"]?\)/g);
  }
  // Also mark manifest.json icons as referenced
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  for (const icon of manifest.icons || []) {
    if (icon.src) {
      const resolved = path.resolve(ROOT, icon.src.replace(/^\//, ''));
      referencedFiles.add(path.normalize(resolved).toLowerCase());
    }
  }

  const allAssets = [...walk(path.join(ROOT, 'audio')), ...walk(path.join(ROOT, 'img'))];
  const orphans = allAssets.filter((f) => !referencedFiles.has(path.normalize(f).toLowerCase()));
  assert.deepEqual(
    orphans.map((f) => path.relative(ROOT, f)),
    [],
    `Found unreferenced assets: ${orphans.map((f) => path.relative(ROOT, f)).join(', ')}`
  );
});

await test('All getElementById() calls match an ID in index.html or dynamic templates', () => {
  const allIds = new Set();
  for (const m of indexHtml.matchAll(/\bid="([^"]+)"/g)) allIds.add(m[1]);
  for (const m of allJsText.matchAll(/\bid="([^"]+)"/g)) allIds.add(m[1]);

  const missing = [];
  for (const m of allJsText.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    if (!allIds.has(m[1])) missing.push(m[1]);
  }
  assert.deepEqual([...new Set(missing)], [], `Missing DOM IDs: ${missing.join(', ')}`);
});

// ============================================================================
// Suite 3: CSS Static Analysis
// ============================================================================
console.log('\n3. CSS Static Analysis');

await test(`Balanced braces, unique & defined @keyframes, zero stray !important (${cssFiles.length} stylesheets)`, () => {
  const keyframesMap = new Map();
  const usedAnimations = [];
  const cssKeywords = new Set([
    'none', 'normal', 'reverse', 'alternate', 'alternate-reverse', 'infinite', 'forwards', 'backwards', 'both',
    'ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear', 'step-start', 'step-end', 'running', 'paused',
    'inherit', 'initial', 'unset',
  ]);

  for (const f of cssFiles) {
    const rel = path.relative(ROOT, f);
    const noComments = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

    const opens = (noComments.match(/\{/g) || []).length;
    const closes = (noComments.match(/\}/g) || []).length;
    assert.equal(opens, closes, `Unbalanced braces in ${rel}: ${opens} '{' vs ${closes} '}'`);

    for (const m of noComments.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/g)) {
      const name = m[1];
      assert.ok(!keyframesMap.has(name), `Duplicate @keyframes "${name}" in ${rel} (also in ${keyframesMap.get(name)})`);
      keyframesMap.set(name, rel);
    }

    for (const m of noComments.matchAll(/animation(?:-name)?\s*:\s*([^;]+);/g)) {
      const val = m[1].replace(/cubic-bezier\([^)]*\)/g, '').replace(/var\([^)]*\)/g, '');
      for (const part of val.split(',')) {
        for (const tok of part.trim().split(/\s+/)) {
          if (!tok || /^[\d.]+m?s$/.test(tok) || /^\d+$/.test(tok) || cssKeywords.has(tok) || tok === '!important') continue;
          usedAnimations.push({ name: tok, file: rel });
        }
      }
    }

    const withoutReduced = noComments.replace(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/g, '');
    const withoutHidden = withoutReduced.replace(/\.hidden\s*\{\s*display:\s*none\s*!important;\s*\}/g, '');
    assert.equal(withoutHidden.match(/!important/g), null, `Unexpected !important found in ${rel}`);
  }

  for (const ref of usedAnimations) {
    assert.ok(keyframesMap.has(ref.name), `Undefined animation keyframe "${ref.name}" referenced in ${ref.file}`);
  }
});

// ============================================================================
// Suite 4: Frontend Core Unit Tests (VM Sandbox)
// ============================================================================
console.log('\n4. Frontend Core Unit Tests');

function createFrontendEnv() {
  const storageMap = new Map();
  const sandbox = {
    window: null,
    document: { createElement: () => ({}), addEventListener: () => {} },
    location: { protocol: 'file:', hostname: '', origin: 'null', href: 'file:///index.html', search: '' },
    navigator: {},
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k),
    },
    console, Date, Math, JSON, Promise, setTimeout, clearTimeout,
    RegExp, Array, Object, Number, String, Boolean, Error, URLSearchParams,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const scriptPath of [
    'js/core/utils.js',
    'js/core/data.js',
    'js/core/soulStore.js',
    'js/core/soulShield.js',
    'js/core/share.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, scriptPath), 'utf8'), sandbox, { filename: scriptPath });
  }
  return { ns: sandbox.SoulHarvester, storageMap };
}

await test('utils.js: escaping, sanitization, colors, decks & weighted pick', () => {
  const { ns } = createFrontendEnv();
  assert.equal(ns.escapeHtml('<img src="x" onerror=\'1&2\'>'), '&lt;img src=&quot;x&quot; onerror=&#39;1&amp;2&#39;&gt;');
  assert.equal(ns.utils.sanitizeText('  hello\x00\tworld\n<b>!</b>  ', 15), 'hello world !');
  assert.equal(ns.utils.sanitizeText('  hello\x00\tworld\n<b>!</b>  ', 12), 'hello world');
  assert.equal(ns.utils.sanitizeText('visit https://evil.test', 40, 'fb', true), 'fb');
  assert.deepEqual({ ...ns.utils.hexToRgb('#2de2b3') }, { r: 45, g: 226, b: 179 });
  assert.equal(ns.utils.mixWithWhite('#2de2b3', 0.5), 'rgb(150, 241, 217)');

  const deck = ns.utils.createShuffledDeck(['A', 'B', 'C']);
  let prev = null;
  for (let i = 0; i < 18; i++) {
    const val = deck.next();
    assert.notEqual(val, prev, 'Shuffled deck repeated immediately');
    prev = val;
  }
});

await test('data.js: ritual metadata, icons, tilt tiers & midnight-crossing UTC windows', () => {
  const { ns } = createFrontendEnv();
  for (const id of ['lantern', 'shatter', 'iron_curse', 'perma_mute', 'realm_of_death', 'kalista_save', 'karthus_requiem', 'viego_domination', 'viego_echo']) {
    const meta = ns.getRitualMeta(id);
    assert.equal(meta.id, id);
    assert.ok(ns.getRitualIconSvg(id, 16).includes('<svg'), `Missing SVG icon for ${id}`);
  }
  assert.equal(ns.getTiltMeta(1).tier, 'low');
  assert.equal(ns.getTiltMeta(5).tier, 'mid');
  assert.equal(ns.getTiltMeta(8).tier, 'high');
  assert.equal(ns.getTiltMeta(10).tier, 'max');

  const morde = ns.getRitualMeta('realm_of_death');
  assert.equal(ns.getRitualWindowState(morde, Date.UTC(2026, 5, 10, 21, 30, 0)).unlocked, true);
  assert.equal(ns.getRitualWindowState(morde, Date.UTC(2026, 5, 10, 18, 0, 0)).unlocked, true);
  assert.equal(ns.getRitualWindowState(morde, Date.UTC(2026, 5, 10, 17, 59, 0)).unlocked, false);
  assert.equal(ns.getRitualWindowState(morde, Date.UTC(2026, 5, 11, 0, 0, 0)).unlocked, false);
  assert.equal(ns.isBlackMistSurgeActive(Date.UTC(2026, 5, 10, 17, 59, 0)), false);
  assert.equal(ns.isBlackMistSurgeActive(Date.UTC(2026, 5, 10, 18, 0, 0)), true);
  assert.equal(ns.isBlackMistSurgeActive(Date.UTC(2026, 5, 10, 23, 59, 0)), true);
  assert.equal(ns.isBlackMistSurgeActive(Date.UTC(2026, 5, 11, 0, 0, 0)), false);
  assert.equal(ns.DAILY_HARVEST.resetHourUtc, 0, 'Expected daily reset at 00:00 UTC');

  const wrap = { utcWindow: { startHourUtc: 22, endHourUtc: 2 } };
  assert.equal(ns.getRitualWindowState(wrap, Date.UTC(2026, 5, 10, 23, 0, 0)).unlocked, true);
  assert.equal(ns.getRitualWindowState(wrap, Date.UTC(2026, 5, 10, 1, 0, 0)).unlocked, true);
  assert.equal(ns.getRitualWindowState(wrap, Date.UTC(2026, 5, 10, 12, 0, 0)).unlocked, false);

  // Kindred Gold achievement (Lamb's Denial) metadata & +1 hourly reap cap bonus (v2.4.0 cleanup)
  const lambsMeta = ns.getAchievementMeta('lambs_denial');
  assert.ok(lambsMeta, 'Expected lambs_denial achievement in data.js');
  assert.equal(lambsMeta.tier, 'gold');
  const lambsBonuses = ns.computeAchievementBonuses({ lambs_denial: Date.now() }, {});
  assert.equal(lambsBonuses.hourlyLimitBonus, 1);
  assert.equal(lambsBonuses.compendium.kindred, true);
  const witnessBonuses = ns.computeAchievementBonuses({}, { kindredWitnessed: true });
  assert.equal(witnessBonuses.hourlyLimitBonus, 0);
  assert.equal(witnessBonuses.compendium.kindred, true);

  // Fiddlesticks Mythic achievement (Harbinger of 03:33): +0.1% rare chance & Compendium + badges
  const harbMeta = ns.getAchievementMeta('harbinger_0333');
  assert.ok(harbMeta, 'Expected harbinger_0333 achievement in data.js');
  const harbBonuses = ns.computeAchievementBonuses({ harbinger_0333: Date.now() }, {});
  assert.equal(harbBonuses.hourlyLimitBonus, 0);
  assert.equal(harbBonuses.rareChanceBonus, 0.001);
  assert.equal(harbBonuses.compendium.fiddlesticks, true);

  // All 3 Mythic achievements sum to +0.3% rare encounter chance
  const mythicBonuses = ns.computeAchievementBonuses(
    {
      encore_deathsinger: Date.now(),
      dark_sovereigns_chosen: Date.now(),
      harbinger_0333: Date.now(),
    },
    {}
  );
  assert.equal(mythicBonuses.rareChanceBonus, 0.003);

  // Badge & Lore Bronze achievements have empty reward copy
  assert.equal(ns.getAchievementMeta('whisper_lantern').reward, '');
  assert.equal(ns.getAchievementMeta('chain_apprentice').reward, '');
  assert.equal(ns.getAchievementMeta('wisping').reward, '');

  // Bronze & trimmed Silver achievements grant zero gameplay bonuses
  const trimmedBonuses = ns.computeAchievementBonuses(
    {
      whisper_lantern: Date.now(),
      chain_apprentice: Date.now(),
      world_reaper: Date.now(),
      wisping: Date.now(),
      oathsworn_piercer: Date.now(),
      chorus_deathsinger: Date.now(),
      sovereigns_dominion: Date.now(),
      streak_7_days: Date.now(),
    },
    {}
  );
  assert.equal(trimmedBonuses.rareChanceBonus, 0);
  assert.equal(trimmedBonuses.hourlyLimitBonus, 0);
  assert.equal(trimmedBonuses.shieldReductionMs, 0);
  assert.equal(trimmedBonuses.viegoEchoBonus, 0);
});

await test('share.js: $-safe receipts, Karthus +3, Viego +2, OP.GG URLs & region inference', () => {
  const { ns } = createFrontendEnv();
  const dollarName = 'Cash$$$&King#EUW';
  const r = ns.buildHarvestReceipt({
    riotId: dollarName,
    region: 'euw',
    ritual: ns.getRitualMeta('lantern'),
    crime: 'Stole $& cannon',
    tiltLevel: 9,
  });
  assert.ok(r.includes(dollarName), `Receipt mangled $ in name: ${r}`);
  assert.ok(r.includes('Stole $& cannon'), `Receipt mangled $ in crime: ${r}`);

  for (let i = 0; i < 16; i++) {
    const kr = ns.buildHarvestReceipt({
      riotId: 'IntLord#NA1',
      region: 'na',
      ritual: ns.getRitualMeta('karthus_requiem'),
      crime: '0/10 Powerspike',
      tiltLevel: 8,
    });
    assert.ok(/\+3\b/i.test(kr), `Missing +3 in Karthus receipt: ${kr}`);
  }

  const vr = ns.buildHarvestReceipt({
    riotId: 'SoloBolo#KR',
    region: 'kr',
    ritual: ns.getRitualMeta('lantern'),
    crime: 'Blames Jungler',
    tiltLevel: 7,
    viegoDouble: true,
  });
  assert.ok(vr.includes('RUINED ECHO'), `Missing Viego double tag: ${vr}`);

  assert.equal(ns.buildOpggUrl('euw', 'Hide on bush #KR1'), 'https://op.gg/lol/summoners/euw/Hide%20on%20bush-KR1');
  assert.equal(ns.guessRegionFromTag('EUW1'), 'euw');
  assert.equal(ns.guessRegionFromTag('LA1'), 'lan');
  assert.equal(ns.guessRegionFromTag('LA2'), 'las');
  assert.equal(ns.guessRegionFromTag('EUN1'), 'eune');

  const fr = ns.buildHarvestReceipt({
    riotId: 'CrowVictim#EUW',
    region: 'euw',
    ritual: ns.getRitualMeta('lantern'),
    crime: '0/10 Powerspike',
    tiltLevel: 8,
    fiddleTerrified: true,
  });
  assert.ok(fr.includes('[03:33 TERRIFIED]'), `Missing 03:33 TERRIFIED stamp: ${fr}`);
});

await test('fiddlesticks.js: Witching Hour window, piecewise & post-unlock curves, pauses & Kindred Gaze mutual exclusion', () => {
  const storageMap = new Map();
  const bodyClasses = new Set();
  const mockDoc = {
    visibilityState: 'visible',
    hidden: false,
    body: {
      classList: {
        add: (c) => bodyClasses.add(c),
        remove: (c) => bodyClasses.delete(c),
        contains: (c) => bodyClasses.has(c),
        toggle: (c, force) => (force === undefined ? (bodyClasses.has(c) ? bodyClasses.delete(c) : bodyClasses.add(c)) : force ? bodyClasses.add(c) : bodyClasses.delete(c)),
      },
    },
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({}),
    addEventListener: () => {},
  };
  const sandbox = {
    window: null,
    document: mockDoc,
    location: { protocol: 'file:', hostname: '', origin: 'null', href: 'file:///index.html', search: '' },
    navigator: {},
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k),
    },
    sessionStorage: {
      getItem: (k) => (storageMap.has('sess:' + k) ? storageMap.get('sess:' + k) : null),
      setItem: (k, v) => storageMap.set('sess:' + k, String(v)),
    },
    console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval, clearInterval,
    RegExp, Array, Object, Number, String, Boolean, Error, URLSearchParams,
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = () => {};
  vm.createContext(sandbox);

  for (const scriptPath of [
    'js/core/utils.js',
    'js/core/data.js',
    'js/ui/eventsHud.js',
    'js/ui/fiddlesticks.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, scriptPath), 'utf8'), sandbox, { filename: scriptPath });
  }
  const ns = sandbox.SoulHarvester;

  // 1. Witching Hour window: 03:33 (213) to 04:44 (284) local time
  assert.equal(ns.isWitchingHour(new Date(2026, 11, 13, 3, 32, 59)), false);
  assert.equal(ns.isWitchingHour(new Date(2026, 11, 13, 3, 33, 0)), true);
  assert.equal(ns.isWitchingHour(new Date(2026, 11, 13, 4, 44, 59)), true);
  assert.equal(ns.isWitchingHour(new Date(2026, 11, 13, 4, 45, 0)), false);
  assert.equal(ns.getFiddlesticksNightKey(new Date(2026, 11, 13, 3, 33, 0)), 'sh_fiddle_ambush_2026-12-13');

  // 2. First Discovery piecewise curve (Case B — not unlocked)
  let st = { activeSeconds: 0, currentChance: 0 };
  for (let s = 1; s <= 30; s++) {
    st = ns.advanceFiddlesticksState(st, false);
    assert.equal(st.canRoll, false, `Should not roll at second ${s}`);
    assert.equal(st.currentChance, 0, `Chance must be 0 at second ${s}`);
  }
  for (let s = 31; s <= 50; s++) st = ns.advanceFiddlesticksState(st, false);
  assert.equal(st.activeSeconds, 50);
  assert.equal(st.currentChance, 0.1, 'Expected 20s * 0.005 = 0.10 at second 50');

  for (let s = 51; s <= 110; s++) st = ns.advanceFiddlesticksState(st, false);
  assert.equal(st.activeSeconds, 110);
  assert.equal(st.currentChance, 0.34, 'Expected 0.10 + 60s * 0.004 = 0.34 at second 110');

  for (let s = 111; s <= 120; s++) st = ns.advanceFiddlesticksState(st, false);
  assert.equal(st.activeSeconds, 120);
  assert.equal(st.currentChance, 0.46, 'Expected 0.34 + 10s * 0.012 = 0.46 at second 120');

  for (let s = 121; s <= 130; s++) st = ns.advanceFiddlesticksState(st, false);
  assert.equal(st.activeSeconds, 130);
  assert.equal(st.currentChance, 0.482, 'Expected 0.46 + 10s * 0.0022 = 0.482 at second 130');

  // Cap at 1.0
  for (let s = 131; s <= 500; s++) st = ns.advanceFiddlesticksState(st, false);
  assert.equal(st.currentChance, 1.0, 'First-discovery curve must cap at 1.0');

  // 3. Repeat Encounter curve (Case A — already unlocked in Compendium)
  let stRep = { activeSeconds: 0, currentChance: 0 };
  stRep = ns.advanceFiddlesticksState(stRep, true);
  assert.equal(stRep.canRoll, true, 'Repeat mode skips 30s delay');
  assert.equal(stRep.currentChance, 0.0025, 'Expected +0.0025 at second 1');
  for (let s = 2; s <= 400; s++) stRep = ns.advanceFiddlesticksState(stRep, true);
  assert.equal(stRep.currentChance, 1.0, 'Repeat curve must cap at 1.0 after 400s');

  // 4. Pause conditions & bidirectional Kindred's Gaze mutual exclusion
  let modalOpen = false;
  let reaping = false;
  let kindredPokesReset = 0;
  let appearCalls = 0;
  let leaveCalls = 0;
  let musicStartCalls = 0;
  let musicStopCalls = 0;
  let whispersInjected = [];
  ns.audio = {
    playFiddlesticksAppear: () => { appearCalls++; return 'voice-1.mp3'; },
    playFiddlesticksLeave: () => { leaveCalls++; return 'voice-2.mp3'; },
    startFiddlesticksMusic: () => { musicStartCalls++; },
    stopFiddlesticksMusic: () => { musicStopCalls++; },
    playKindredGazeArrival: () => {},
  };

  let fiddleCtrl = null;
  const hud = new ns.EventsHudController({
    getState: () => ({ isReaping: reaping }),
    getReapStage: () => ({ isOpen: () => false }),
    getFiddlesticks: () => fiddleCtrl,
  });

  fiddleCtrl = new ns.FiddlesticksController({
    eventsHud: hud,
    lantern: { resetKindredPokes: () => { kindredPokesReset++; } },
    mistFeed: { injectLocalWhisper: (w) => whispersInjected.push(w) },
    isPaused: () => modalOpen || reaping,
  });

  const witchingTime = new Date(2026, 11, 13, 3, 45, 0);

  // Modal open pauses Fiddlesticks
  modalOpen = true;
  assert.equal(fiddleCtrl.tick(witchingTime, () => 0.99).ticked, false);
  assert.equal(fiddleCtrl.activeSeconds, 0);
  modalOpen = false;

  // Hidden tab pauses Fiddlesticks
  mockDoc.visibilityState = 'hidden';
  assert.equal(fiddleCtrl.tick(witchingTime, () => 0.99).ticked, false);
  assert.equal(fiddleCtrl.activeSeconds, 0);
  mockDoc.visibilityState = 'visible';

  // Active harvest/encounter pauses Fiddlesticks AND blocks Kindred's Gaze
  reaping = true;
  assert.equal(fiddleCtrl.tick(witchingTime, () => 0.99).ticked, false);
  assert.equal(hud.triggerKindredGaze(5000), false, "Kindred's Gaze must not manifest during active harvest");
  reaping = false;

  // Pin wall-clock Date.now inside sandbox outside Mordekaiser's 18:00-00:00 UTC window so test is time-independent
  const pinnedNow = Date.UTC(2026, 11, 13, 14, 0, 0);
  const origDateNow = Date.now;
  Date.now = () => pinnedNow;
  try {
    // Kindred's Gaze lingering does NOT pause Fiddlesticks
    assert.equal(hud.triggerKindredGaze(60000), true);
    assert.equal(hud.isKindredGazeActive(), true);
  } finally {
    Date.now = origDateNow;
  }
  for (let i = 0; i < 30; i++) {
    const res = fiddleCtrl.tick(witchingTime, () => 0.0);
    assert.equal(res.ticked, true);
    assert.equal(res.triggered, false, 'Must not trigger during initial 30s delay');
  }
  assert.equal(fiddleCtrl.activeSeconds, 30);

  // Second 31 triggers ambush (roll 0.0 < 0.005), clears Kindred's Gaze immediately, writes one-per-night lock
  const trig = fiddleCtrl.tick(witchingTime, () => 0.0);
  assert.equal(trig.triggered, true);
  assert.equal(fiddleCtrl.isAmbushActive(), true);
  assert.equal(hud.isKindredGazeActive(), false, "Fiddlesticks must immediately dismiss Kindred's Gaze");
  assert.equal(kindredPokesReset, 1, 'Must reset Kindred 6-click lantern dialogue state');
  assert.equal(storageMap.get('sh_fiddle_ambush_2026-12-13'), '1', 'Must persist one-per-night lock');
  assert.equal(ns.isFiddlesticksLocalUnlocked(), true, 'Must unlock Fiddlesticks in Compendium locally');
  assert.equal(ns.isHarbingerLocalUnlocked(), true, 'Must unlock Harbinger of 03:33 locally');
  assert.equal(ns.isFiddleTerrifiedSession(), true, 'Must enable 03:33 TERRIFIED session stamp');
  assert.equal(whispersInjected.length, 1, 'Must inject Mist Feed mimicry whisper locally');
  assert.equal(appearCalls, 1, 'Must play appearance voiceline');
  assert.equal(musicStartCalls, 1, 'Must fade in looping ambient music on ambush start');

  // Kindred's Gaze CANNOT manifest while Fiddlesticks is on screen
  assert.equal(hud.triggerKindredGaze(5000), false, "Kindred's Gaze blocked while Fiddlesticks is active");
  assert.equal(hud.maybeRollKindredGaze(1.0), false, "Kindred's Gaze roll blocked while Fiddlesticks is active");

  // 3 clicks banishes Fiddlesticks, fades out music, and plays leave voiceline
  fiddleCtrl.handleScarecrowClick();
  fiddleCtrl.handleScarecrowClick();
  assert.equal(fiddleCtrl.isAmbushActive(), true);
  fiddleCtrl.handleScarecrowClick();
  assert.equal(fiddleCtrl.isAmbushActive(), false);
  assert.equal(leaveCalls, 1, 'Must play leave voiceline on banish');
  assert.equal(musicStopCalls, 1, 'Must fade out ambient music on banish');
  if (fiddleCtrl.cleanupTimerId) clearTimeout(fiddleCtrl.cleanupTimerId);

  // One-per-night lock prevents re-triggering tonight
  assert.equal(fiddleCtrl.canTick(witchingTime), false, 'One-per-night lock must block further ticks tonight');
});

await test('soulShield.js: ward protection, zero quota/limiter burn on shield/Kalista, preview Viego', async () => {
  const { ns } = createFrontendEnv();
  assert.equal(ns.cleanLeagueChatPaste('Faker #KR1 joined the lobby'), 'Faker#KR1');

  const store = new ns.SoulStoreService({ preferRemote: false });
  const shield = new ns.SoulShieldRegistry({ store });

  const origRandom = Math.random;
  Math.random = () => 0.99;
  try {
    const r1 = await shield.tryReap('YasuoMain#EUW', 'lantern', '0/10 Powerspike', 'euw');
    assert.equal(r1.ok, true);
    assert.equal(shield.getHourlyQuotaStatus().used, 1);

    // Simulate minGapMs elapsing, then re-reap warded soul -> must NOT consume quota or limiter
    shield.reapLimiter.timestamps = [];
    const r2 = await shield.tryReap('yasuomain#euw', 'shatter', '', 'euw');
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, 'shielded');
    assert.equal(shield.getHourlyQuotaStatus().used, 1);
    assert.equal(shield.reapLimiter.timestamps.length, 0);

    // Immediately force Kalista save on new soul -> must NOT consume quota or limiter
    ns._forceNextKalista = true;
    const r3 = await shield.tryReap('VayneTop#NA1', 'lantern', '', 'na');
    assert.equal(r3.ok, false);
    assert.equal(r3.reason, 'kalista_saved');
    assert.equal(shield.getHourlyQuotaStatus().used, 1);
    assert.equal(shield.reapLimiter.timestamps.length, 0);
    assert.equal(r3.status.record.shieldType, 'kalista');
  } finally {
    Math.random = origRandom;
  }

  // Non-destructive Viego preview
  assert.equal(shield.getViegoState().active, false);
  const hq = shield.getHourlyQuotaStatus();
  shield.setPreviewViegoState({ active: true, hourBucket: hq.hourBucket, resetAt: hq.resetAt });
  assert.equal(shield.getViegoState().active, true);
  shield.setPreviewViegoState(null);
  assert.equal(shield.getViegoState().active, false);
});

await test('reap timing & GPU-safe keyframes: 1.5s–2.0s standard rituals, preserved rare pacing, no filter/box-shadow in @keyframes', () => {
  const { ns } = createFrontendEnv();
  for (const id of ['lantern', 'shatter', 'iron_curse', 'perma_mute', 'realm_of_death']) {
    const meta = ns.getRitualMeta(id);
    assert.ok(meta.durationMs >= 1500 && meta.durationMs <= 2000, `${id} durationMs ${meta.durationMs} outside 1500–2000ms`);
  }
  assert.equal(ns.KALISTA_EVENT.durationMs, 3900, 'Kalista duration preserved');
  assert.equal(ns.KARTHUS_EVENT.durationMs, 5200, 'Karthus duration preserved');
  assert.equal(ns.VIEGO_EVENT.durationMs, 6350, 'Viego duration preserved');
  assert.equal(ns.KINDRED_EVENT.durationMs, 4500, 'Kindred duration preserved');
  assert.equal(ns.FIDDLESTICKS_EVENT.durationMs, 25000, 'Fiddlesticks duration preserved');

  const ritualsCss = fs.readFileSync(path.join(ROOT, 'css/rituals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const kfMatches = [...ritualsCss.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)\s*\{([\s\S]*?\n\})/g)];
  assert.ok(kfMatches.length > 0, 'Expected @keyframes in css/rituals.css');
  for (const [, name, body] of kfMatches) {
    assert.ok(!/\bfilter\s*:/i.test(body), `Keyframe "${name}" in css/rituals.css animates filter`);
    assert.ok(!/\bbox-shadow\s*:/i.test(body), `Keyframe "${name}" in css/rituals.css animates box-shadow`);
  }
});

await test('Universal Skip & first-time champion encounter lock (reapStage, fiddlesticks & discovery helpers)', async () => {
  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add: (...cs) => cs.forEach((c) => set.add(c)),
      remove: (...cs) => cs.forEach((c) => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        const next = force === undefined ? !set.has(c) : Boolean(force);
        if (next) set.add(c);
        else set.delete(c);
        return next;
      },
    };
  }
  function makeEl(id, initialClasses = []) {
    return {
      id,
      className: '',
      innerHTML: '',
      textContent: '',
      disabled: false,
      style: { setProperty: () => {}, width: '' },
      classList: makeClassList(initialClasses),
      setAttribute: () => {},
      getAttribute: () => '',
      addEventListener: () => {},
      querySelector: () => null,
      appendChild: () => {},
      focus: () => {},
      offsetWidth: 0,
    };
  }

  const els = {
    'reap-overlay': makeEl('reap-overlay', ['hidden']),
    'reap-backdrop': makeEl('reap-backdrop'),
    'reap-screen-fx': makeEl('reap-screen-fx'),
    'reap-stage-card': makeEl('reap-stage-card'),
    'viego-double-crown': makeEl('viego-double-crown', ['hidden']),
    'stage-skip-btn': makeEl('stage-skip-btn', ['hidden']),
    'fiddle-ambush-stage': makeEl('fiddle-ambush-stage', ['hidden']),
    'fiddle-skip-btn': makeEl('fiddle-skip-btn', ['hidden']),
  };
  const storageMap = new Map();
  let audioStopAllCalls = 0;
  let standardSkipCalls = 0;
  let calmExhaleCalls = 0;
  let skipStingCalls = [];

  const sandbox = {
    window: null,
    document: {
      body: { classList: makeClassList() },
      activeElement: null,
      visibilityState: 'visible',
      hidden: false,
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      createElement: () => makeEl('dyn'),
      addEventListener: () => {},
      contains: () => false,
    },
    location: { protocol: 'file:', hostname: '', origin: 'null', href: 'file:///index.html', search: '' },
    navigator: {},
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
    },
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval, clearInterval,
    RegExp, Array, Object, Number, String, Boolean, Error, URLSearchParams,
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = () => {};
  vm.createContext(sandbox);

  for (const scriptPath of [
    'js/core/utils.js',
    'js/core/data.js',
    'js/core/soulStore.js',
    'js/core/soulShield.js',
    'js/ui/reapStage.js',
    'js/ui/fiddlesticks.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, scriptPath), 'utf8'), sandbox, { filename: scriptPath });
  }
  const ns = sandbox.SoulHarvester;
  ns.audio = {
    stopAllSequenceAudio: () => { audioStopAllCalls += 1; },
    stopVoiceLine: () => {},
    playStandardSkipAudio: () => { standardSkipCalls += 1; calmExhaleCalls += 1; },
    playCalmExhale: () => { calmExhaleCalls += 1; },
    playChampionSkipSting: (id) => { skipStingCalls.push(id); },
    playFiddlesticksAppear: () => 'v1.mp3',
    playFiddlesticksLeave: () => 'v2.mp3',
    startFiddlesticksMusic: () => {},
    stopFiddlesticksMusic: () => {},
  };

  let skipUnlocked = false;
  const stage = new ns.ReapStageController({ isSkipUnlocked: () => skipUnlocked });
  const store = new ns.SoulStoreService({ preferRemote: false });
  const shield = new ns.SoulShieldRegistry({ store });

  const origRandom = Math.random;
  Math.random = () => 0.99;
  try {
    // 1. First reap locks Skip
    const r1 = await shield.tryReap('FirstVictim#EUW', 'lantern', '0/10 Powerspike', 'euw');
    assert.equal(r1.ok, true);
    stage.start({
      targetName: r1.record.riotId,
      ritual: ns.getRitualMeta('lantern'),
      isFirstHarvest: true,
      skipLocked: true,
    });
    assert.equal(stage.canSkipCurrent(), false, 'First reap must lock Skip');
    assert.equal(els['stage-skip-btn'].classList.contains('hidden'), true, 'Skip button hidden on first reap');
    assert.equal(stage.skip(), false, 'skip() must refuse while locked');
    stage.close();

    // 2. Subsequent normal reap unlocks Skip and settles cleanly without altering quota
    skipUnlocked = true;
    const quotaBefore = shield.getHourlyQuotaStatus().used;
    stage.start({
      targetName: 'SecondVictim#EUW',
      ritual: ns.getRitualMeta('shatter'),
      isFirstHarvest: false,
      skipLocked: false,
    });
    assert.equal(stage.canSkipCurrent(), true, 'Skip must be enabled after first reap');
    assert.equal(els['stage-skip-btn'].classList.contains('hidden'), false, 'Skip button visible during repeat ritual');
    assert.ok(els['reap-screen-fx'].innerHTML.includes('screen-slash-cut'), 'Shatter must render full-screen cuts');
    assert.ok(els['reap-screen-fx'].innerHTML.includes('screen-blood-pop'), 'Shatter must render screen blood pops');
    const exhaleBefore = calmExhaleCalls;
    assert.equal(stage.skip(), true, 'skip() must succeed');
    assert.equal(stage.phase, 'calm', 'skip() must jump straight to calm receipt');
    assert.equal(stage.timerId, null, 'skip() must clear pending ritual timeout');
    assert.equal(els['reap-screen-fx'].innerHTML, '', 'skip() must clear full-screen ritual FX');
    assert.equal(standardSkipCalls, 1, 'normal ritual skip must call playStandardSkipAudio()');
    assert.equal(audioStopAllCalls, 0, 'normal ritual skip must preserve Thresh voiceline instead of stopAllSequenceAudio()');
    assert.equal(calmExhaleCalls, exhaleBefore + 1, 'skip() must play the post-ritual calm sound');
    assert.equal(skipStingCalls.length, 0, 'normal ritual skip must not play a champion skip sting');
    assert.equal(shield.getHourlyQuotaStatus().used, quotaBefore, 'skip() must not alter hourly quota');
    stage.close();

    // Check screen-wide FX HTML for lantern, iron_curse, perma_mute
    stage.start({ targetName: 'ChainVictim#EUW', ritual: ns.getRitualMeta('lantern'), skipLocked: false });
    assert.ok(els['reap-screen-fx'].innerHTML.includes('screen-chain-corner top-right'), 'Lantern must render top-right chains');
    assert.ok(els['reap-screen-fx'].innerHTML.includes('screen-chain-corner bottom-left'), 'Lantern must render bottom-left chains');
    stage.close();
    stage.start({ targetName: 'IronVictim#EUW', ritual: ns.getRitualMeta('iron_curse'), skipLocked: false });
    assert.ok(els['reap-screen-fx'].innerHTML.includes('screen-lp-drop'), 'Iron curse must render falling LP numbers');
    stage.close();
    stage.start({ targetName: 'MuteVictim#EUW', ritual: ns.getRitualMeta('perma_mute'), skipLocked: false });
    assert.ok(els['reap-screen-fx'].innerHTML.includes('screen-mute-ping'), 'Perma-mute must render screen-wide ? pings');
    stage.close();

    // 3. Undiscovered Karthus encounter locks Skip once, then repeat unlocks Skip
    const mockProfile = { discoveredChampions: {}, achievements: {}, stats: {} };
    assert.equal(ns.isChampionDiscovered('karthus', mockProfile), false);
    stage.startKarthusRequiem({
      targetName: 'ThirdVictim#EUW',
      ritual: ns.getRitualMeta('lantern'),
      skipLocked: !ns.isChampionDiscovered('karthus', mockProfile),
    });
    ns.markChampionDiscovered('karthus', mockProfile);
    assert.equal(stage.canSkipCurrent(), false, 'First Karthus encounter must lock Skip');
    assert.equal(els['stage-skip-btn'].classList.contains('hidden'), true);
    assert.equal(stage.skip(), false);
    stage.close();

    assert.equal(ns.isChampionDiscovered('karthus', mockProfile), true);
    stage.startKarthusRequiem({
      targetName: 'FourthVictim#EUW',
      ritual: ns.getRitualMeta('lantern'),
      skipLocked: !ns.isChampionDiscovered('karthus', mockProfile),
    });
    assert.equal(stage.canSkipCurrent(), true, 'Repeat Karthus encounter must unlock Skip');
    assert.equal(stage.skip(), true);
    assert.equal(stage.phase, 'calm');
    assert.equal(skipStingCalls[skipStingCalls.length - 1], 'karthus', 'Karthus skip must play Karthus sting');
    stage.close();

    // 3b. Shop-unlocked Senna still locks Skip on first encounter, then repeat unlocks Skip & fires onSennaBlast once
    const sennaProfile = {
      unlockedSenna: true,
      shop: { unlockedSenna: true },
      bonuses: { compendium: { senna: true } },
      discoveredChampions: {},
      achievements: {},
      stats: { sennaWitnessed: false },
    };
    assert.equal(
      ns.isChampionDiscovered('senna', sennaProfile),
      false,
      'Shop-unlocked Senna must still lock Skip until first encounter'
    );
    let sennaBlastCalls = 0;
    stage.startSennaAbsolution({
      targetName: 'SennaFirst#EUW',
      ritual: ns.getRitualMeta('lantern'),
      skipLocked: !ns.isChampionDiscovered('senna', sennaProfile),
      onSennaBlast: () => { sennaBlastCalls += 1; },
    });
    assert.equal(stage.canSkipCurrent(), false, 'First Senna encounter must lock Skip');
    assert.equal(els['stage-skip-btn'].classList.contains('hidden'), true);
    assert.equal(stage.skip(), false);
    stage.close();

    sennaProfile.stats.sennaWitnessed = true;
    assert.equal(ns.isChampionDiscovered('senna', sennaProfile), true, 'Senna becomes discovered once witnessed');
    sennaBlastCalls = 0;
    const skipLenBeforeSenna = skipStingCalls.length;
    stage.startSennaAbsolution({
      targetName: 'SennaRepeat#EUW',
      ritual: ns.getRitualMeta('lantern'),
      skipLocked: !ns.isChampionDiscovered('senna', sennaProfile),
      onSennaBlast: () => { sennaBlastCalls += 1; },
    });
    assert.equal(stage.canSkipCurrent(), true, 'Repeat Senna encounter must unlock Skip');
    assert.equal(stage.skip(), true);
    assert.equal(stage.phase, 'calm');
    assert.equal(stage.sennaTimers.length, 0, 'Senna skip must clear pending timers');
    assert.equal(els['reap-overlay'].classList.contains('senna-apparition-active'), false);
    assert.equal(els['reap-overlay'].classList.contains('senna-pose-aim'), false);
    assert.equal(els['reap-overlay'].classList.contains('senna-blast-active'), false);
    assert.equal(els['reap-overlay'].classList.contains('senna-card-impact'), false);
    assert.equal(sandbox.document.body.classList.contains('senna-intervening'), false);
    assert.equal(sennaBlastCalls, 1, 'Senna skip must trigger onSennaBlast exactly once');
    assert.equal(skipStingCalls.length, skipLenBeforeSenna + 1, 'Senna skip must trigger skip sting once');
    assert.equal(skipStingCalls[skipStingCalls.length - 1], 'senna', 'Senna skip must play Senna sting');
    stage.close();

    // 4. Undiscovered Kindred encounter locks Skip once, then repeat jumps to kindred_denied
    assert.equal(ns.isChampionDiscovered('kindred', mockProfile), false);
    stage.startKindredRespite({
      interrupted: 'karthus',
      targetName: 'FifthVictim#EUW',
      ritual: ns.getRitualMeta('lantern'),
      skipLocked: !ns.isChampionDiscovered('kindred', mockProfile),
    });
    ns.markChampionDiscovered('kindred', mockProfile);
    assert.equal(stage.canSkipCurrent(), false, 'First Kindred encounter must lock Skip');
    assert.equal(stage.skip(), false);
    stage.close();

    assert.equal(ns.isChampionDiscovered('kindred', mockProfile), true);
    stage.startKindredRespite({
      interrupted: 'karthus',
      targetName: 'SixthVictim#EUW',
      ritual: ns.getRitualMeta('lantern'),
      skipLocked: !ns.isChampionDiscovered('kindred', mockProfile),
    });
    assert.equal(stage.phase, 'karthus_requiem', 'Kindred fake-out must preserve rival phase until arrival so rAF apparition renders');
    assert.equal(stage.getActiveSkipChampion(), 'kindred', 'Skip target must still resolve to kindred during fake-out');
    assert.equal(stage.canSkipCurrent(), true, 'Repeat Kindred encounter must unlock Skip');
    assert.equal(stage.skip(), true);
    assert.equal(stage.phase, 'kindred_denied');
    assert.equal(skipStingCalls[skipStingCalls.length - 1], 'kindred', 'Kindred skip must play Kindred sting');
    assert.equal(stage.kindredTimers.length, 0);
    stage.close();

    // 5. Undiscovered Fiddlesticks ambush locks Skip once, then repeat skips cleanly
    const fiddle = new ns.FiddlesticksController({ isSkipUnlocked: () => skipUnlocked });
    fiddle.triggerAmbush({ preview: true });
    assert.equal(fiddle.canSkip(), false, 'First Fiddlesticks ambush must lock Skip');
    assert.equal(els['fiddle-skip-btn'].classList.contains('hidden'), true);
    assert.equal(fiddle.skip(), false);
    fiddle.endAmbush();
    if (fiddle.cleanupTimerId) clearTimeout(fiddle.cleanupTimerId);

    const stingsBefore = skipStingCalls.length;
    fiddle.triggerAmbush({ preview: true });
    assert.equal(fiddle.canSkip(), true, 'Repeat Fiddlesticks ambush must unlock Skip');
    assert.equal(els['fiddle-skip-btn'].classList.contains('hidden'), false);
    assert.equal(fiddle.skip(), true);
    assert.equal(fiddle.isAmbushActive(), false);
    assert.equal(skipStingCalls.length, stingsBefore + 1, 'Fiddlesticks skip() must invoke playChampionSkipSting');
    assert.equal(skipStingCalls[skipStingCalls.length - 1], 'fiddlesticks', 'Fiddlesticks skip must play Fiddlesticks sting');
  } finally {
    Math.random = origRandom;
  }
});

await test('audio.js: Thresh never overlaps himself; encountered champions override Thresh', () => {
  const createdEls = [];
  function MockAudio(src) {
    this.src = src;
    this.preload = '';
    this.volume = 1;
    this.currentTime = 0;
    this.paused = true;
    this.ended = false;
    this.onended = null;
    this.play = () => { this.paused = false; return Promise.resolve(); };
    this.pause = () => { this.paused = true; };
    createdEls.push(this);
  }
  const sandbox = {
    window: null,
    Audio: MockAudio,
    document: { createElement: () => ({}), addEventListener: () => {} },
    location: { protocol: 'file:', hostname: '', origin: 'null', href: 'file:///index.html', search: '' },
    navigator: {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval, clearInterval,
    RegExp, Array, Object, Number, String, Boolean, Error, URLSearchParams,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const scriptPath of ['js/core/utils.js', 'js/fx/audio.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, scriptPath), 'utf8'), sandbox, { filename: scriptPath });
  }
  const audio = sandbox.SoulHarvester.audio;

  // 1. Thresh starts speaking
  audio.playVoiceClip('./audio/thresh/voice-this-way.mp3', 0, null, null, 'thresh');
  assert.equal(audio.activeVoiceSpeaker, 'thresh');
  const firstEl = audio.activeVoiceEl;
  assert.ok(firstEl && !firstEl.paused, 'First Thresh voiceline should be playing');

  // 2. Second Thresh voiceline while first is still playing -> ignored (no overlap)
  audio.playVoiceClip('./audio/thresh/voice-screaming.mp3', 0, null, null, 'thresh');
  assert.equal(audio.activeVoiceEl, firstEl, 'Second Thresh voiceline must NOT interrupt active Thresh line');
  assert.equal(firstEl.paused, false);

  // 3. Karthus encountered/skipped while Thresh is speaking -> overrides Thresh cleanly
  audio.playChampionSkipSting('karthus');
  assert.equal(firstEl.paused, true, 'Thresh voiceline must pause when Karthus overrides');
  assert.equal(audio.activeVoiceSpeaker, 'karthus', 'Karthus must take over activeVoiceSpeaker');

  // 4. Web Audio future-scheduled voice node is NOT treated as actively playing and flushes on skip
  let stoppedFuture = false;
  audio.ctx = { currentTime: 10.0 };
  audio.activeVoiceEl = null;
  audio.activeVoiceNode = { stop: () => { stoppedFuture = true; } };
  audio.activeVoiceSpeaker = 'karthus';
  audio.activeVoiceStartAt = 10.68;
  audio.pendingVoiceOpts = { src: './audio/karthus/karthus-voice-song.mp3', isVoice: true, speaker: 'karthus', delaySec: 0.03 };
  assert.equal(audio.isVoiceActivelyPlaying(), false, 'Future-scheduled Web Audio voice must not report actively playing');
  assert.equal(audio.flushPendingVoice('karthus'), true, 'flushPendingVoice must flush future-scheduled Web Audio voice');
  assert.equal(stoppedFuture, true, 'Future-scheduled node must be stopped before immediate replay');
});

// ============================================================================
// Suite 5: Backend Cloudflare Pages Functions Integration Tests (MockKV)
// ============================================================================
console.log('\n5. Backend API Integration Tests (Mock SOUL_KV)');

class MockKV {
  constructor() {
    this.map = new Map();
  }
  async get(key, type = 'text') {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    return type === 'json' ? JSON.parse(entry.value) : entry.value;
  }
  async put(key, value, opts = {}) {
    const expiresAt = opts.expirationTtl ? Date.now() + opts.expirationTtl * 1000 : null;
    this.map.set(key, { value: String(value), expiresAt });
  }
  async delete(key) {
    this.map.delete(key);
  }
}

// Recursive in-memory ESM loader (rewrites relative imports to data: URLs so no package.json is needed)
const esmDataUrlCache = new Map();
function buildEsmDataUrl(filePath) {
  const abs = path.resolve(filePath);
  if (esmDataUrlCache.has(abs)) return esmDataUrlCache.get(abs);
  let src = fs.readFileSync(abs, 'utf8');
  src = src.replace(/(\bfrom\s+['"])(\.[^'"]+)(['"])/g, (_m, pre, rel, post) => {
    const target = path.resolve(path.dirname(abs), rel);
    return `${pre}${buildEsmDataUrl(target)}${post}`;
  });
  const url = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
  esmDataUrlCache.set(abs, url);
  return url;
}

async function importFn(relPath) {
  return import(buildEsmDataUrl(path.join(ROOT, relPath)));
}

const ORIGIN = 'https://soulharvester.org';
function makeReq(urlPath, { method = 'GET', body, origin = ORIGIN, cookie, ip = '203.0.113.10' } = {}) {
  const headers = new Headers({ 'CF-Connecting-IP': ip });
  if (origin) headers.set('Origin', origin);
  if (cookie) headers.set('Cookie', cookie);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  return new Request(ORIGIN + urlPath, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function extractCookie(res) {
  const setCookie = res.headers.get('Set-Cookie') || '';
  return setCookie.split(';')[0] || '';
}

const sharedApi = await importFn('functions/api/_shared.js');
const middlewareApi = await importFn('functions/_middleware.js');
const authApi = await importFn('functions/api/auth.js');
const discordAuthApi = await importFn('functions/api/auth/discord.js');
const discordCallbackApi = await importFn('functions/api/auth/discord/callback.js');
const achievementsApi = await importFn('functions/api/achievements.js');
const soulsApi = await importFn('functions/api/souls.js');
const soulsKeyApi = await importFn('functions/api/souls/[key].js');
const dailyApi = await importFn('functions/api/daily.js');
const feedApi = await importFn('functions/api/feed.js');
const leaderboardApi = await importFn('functions/api/leaderboard.js');
const reapsApi = await importFn('functions/api/reaps.js');

await test('_shared.js: toPublicSoulRecord strips private fields & preserves protectedAt', () => {
  const pub = sharedApi.toPublicSoulRecord({
    key: 'yasuo#euw',
    riotId: 'Yasuo#EUW',
    region: 'euw',
    reapCount: 7,
    reapedAt: 1000,
    shieldUntil: 5000,
    protectedAt: 2000,
    shieldType: 'kalista',
    protectedBy: 'kalista',
    lastRitual: 'lantern',
    lastCrime: 'PRIVATE CRIME',
    lastReaperRiotId: 'PrivateReaper',
    lastReaperKey: 'privatereaper',
  });
  assert.equal('lastCrime' in pub, false);
  assert.equal('lastReaperRiotId' in pub, false);
  assert.equal('lastReaperKey' in pub, false);
  assert.equal('reapCount' in pub, false);
  assert.equal(pub.protectedAt, 2000);
  assert.equal(pub.shieldType, 'kalista');
  assert.equal(sharedApi.getHarvestDayKey(Date.UTC(2026, 5, 9, 23, 59, 0)), '2026-06-09');
  assert.equal(sharedApi.getHarvestDayKey(Date.UTC(2026, 5, 10, 0, 0, 0)), '2026-06-10');
  assert.equal(sharedApi.getNextResetAt(Date.UTC(2026, 5, 10, 12, 0, 0)), Date.UTC(2026, 5, 11, 0, 0, 0));
});

function findCookie(res, name) {
  const list = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('Set-Cookie') || ''];
  for (const c of list) {
    const pair = c.split(';')[0] || '';
    if (pair.startsWith(`${name}=`) || pair.startsWith(`__Host-${name}=`)) return pair;
  }
  return '';
}

async function signInWithDiscord(env, profile) {
  const oauthEnv = {
    DISCORD_CLIENT_ID: '123456789012345678',
    DISCORD_CLIENT_SECRET: 'test-discord-secret',
    ...env,
  };
  const startRes = await discordAuthApi.onRequestGet({ request: makeReq('/api/auth/discord'), env: oauthEnv });
  const state = new URL(startRes.headers.get('Location')).searchParams.get('state');
  const stateCookie = findCookie(startRes, 'sh_discord_state');

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (targetUrl) => {
    const u = String(targetUrl);
    if (u.includes('/oauth2/token')) {
      return new Response(JSON.stringify({ access_token: 'mock-access-token' }), { status: 200 });
    }
    if (u.includes('/users/@me')) {
      return new Response(JSON.stringify(profile), { status: 200 });
    }
    throw new Error(`Unexpected fetch URL: ${u}`);
  };
  try {
    const cbRes = await discordCallbackApi.onRequestGet({
      request: makeReq(`/api/auth/discord/callback?code=valid_code&state=${state}`, { cookie: stateCookie }),
      env: oauthEnv,
    });
    return { cbRes, cookie: findCookie(cbRes, 'sh_session') };
  } finally {
    globalThis.fetch = origFetch;
  }
}

await test('/api/auth: Discord-only session verify, password actions removed, legacy rejection, CSRF & revoke_sessions', async () => {
  const kv = new MockKV();
  const env = {
    SOUL_KV: kv,
    DISCORD_CLIENT_ID: '123456789012345678',
    DISCORD_CLIENT_SECRET: 'test-discord-secret',
  };

  // Password register/login actions are permanently removed
  for (const removedAction of ['register', 'login', 'change_password', 'unlink_discord']) {
    const res = await authApi.onRequestPost({
      request: makeReq('/api/auth', { method: 'POST', body: { action: removedAction, username: 'MistWarden', password: 'password123' } }),
      env,
    });
    assert.equal(res.status, 400, `Expected 400 for removed action "${removedAction}"`);
  }

  // Cross-site Sec-Fetch-Site rejected on POST
  const csrfReq = new Request('https://soulharvester.org/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site' },
    body: JSON.stringify({ action: 'logout' }),
  });
  assert.equal((await authApi.onRequestPost({ request: csrfReq, env })).status, 403);

  // Sign in via Discord on 2 devices
  const d1 = await signInWithDiscord(env, { id: '998877665544332211', username: 'MistWarden', avatar: 'a_bc1234def' });
  assert.equal(d1.cbRes.status, 302);
  assert.ok(d1.cbRes.headers.get('Location').includes('auth_notice=discord_created'));
  assert.ok(d1.cookie.startsWith('__Host-sh_session=') || d1.cookie.startsWith('sh_session='));

  const d2 = await signInWithDiscord(env, { id: '998877665544332211', username: 'MistWarden', avatar: 'a_bc1234def' });
  assert.ok(d2.cbRes.headers.get('Location').includes('auth_notice=discord_signed_in'));

  // Malformed cookie does not crash
  const badCookieRes = await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie: 'sh_session=%E0%A4%A' }), env });
  assert.equal(badCookieRes.status, 200);
  assert.equal((await badCookieRes.json()).authenticated, false);

  // Revoke other sessions invalidates device 1 while issuing a fresh valid session for device 2
  const revokeRes = await authApi.onRequestPost({
    request: makeReq('/api/auth', { method: 'POST', cookie: d2.cookie, body: { action: 'revoke_sessions' } }),
    env,
  });
  assert.equal(revokeRes.status, 200);
  const d2Fresh = findCookie(revokeRes, 'sh_session');
  assert.equal((await (await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie: d1.cookie }), env })).json()).authenticated, false);
  assert.equal((await (await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie: d2Fresh }), env })).json()).authenticated, true);

  // Logout clears session
  const outRes = await authApi.onRequestPost({
    request: makeReq('/api/auth', { method: 'POST', cookie: d2Fresh, body: { action: 'logout' } }),
    env,
  });
  assert.equal(outRes.status, 200);
  assert.equal((await (await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie: d2Fresh }), env })).json()).authenticated, false);

  // Legacy non-Discord user record in KV is rejected even if a session exists
  await kv.put('user:legacyuser', JSON.stringify({ username: 'LegacyUser', usernameKey: 'legacyuser', passwordHash: 'abc' }));
  const legacyTokenHash = await authApi.hashSessionToken('legacy-raw-token');
  await kv.put(`session:${legacyTokenHash}`, JSON.stringify({ usernameKey: 'legacyuser', sessionVersion: 1 }));
  const legacyMe = await (await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie: 'sh_session=legacy-raw-token' }), env })).json();
  assert.equal(legacyMe.authenticated, false);
});

await test('/api/souls & /api/souls/[key]: same-origin guard, sanitized public records & 1h shield 409', async () => {
  const env = { SOUL_KV: new MockKV() };

  // Cross-origin PUT blocked
  const badOrigin = await soulsKeyApi.onRequestPut({
    request: makeReq('/api/souls/yasuo%23euw', {
      method: 'PUT',
      origin: 'https://evil.example',
      body: { riotId: 'Yasuo#EUW', region: 'euw', lastRitual: 'lantern', lastCrime: 'Secret' },
    }),
    env,
    params: { key: 'yasuo%23euw' },
  });
  assert.equal(badOrigin.status, 403);

  // Valid PUT succeeds with sanitized public record (no private fields leaked)
  const putRes = await soulsKeyApi.onRequestPut({
    request: makeReq('/api/souls/yasuo%23euw', {
      method: 'PUT',
      body: {
        riotId: 'Yasuo#EUW',
        region: 'euw',
        lastRitual: 'lantern',
        lastCrime: 'Secret crime should never leak',
        lastReaperRiotId: 'SecretReaper',
      },
    }),
    env,
    params: { key: 'yasuo%23euw' },
  });
  assert.equal(putRes.status, 200);
  const putData = await putRes.json();
  assert.equal('lastCrime' in putData.record, false);
  assert.equal('lastReaperRiotId' in putData.record, false);
  assert.equal('reapCount' in putData.record, false);

  // Re-reap inside 1h shield -> 409 shielded, still sanitized
  const shieldedRes = await soulsKeyApi.onRequestPut({
    request: makeReq('/api/souls/yasuo%23euw', {
      method: 'PUT',
      body: { riotId: 'Yasuo#EUW', region: 'euw', lastRitual: 'shatter' },
    }),
    env,
    params: { key: 'yasuo%23euw' },
  });
  assert.equal(shieldedRes.status, 409);
  const shieldedData = await shieldedRes.json();
  assert.equal(shieldedData.error, 'shielded');
  assert.equal('lastCrime' in shieldedData.record, false);

  // GET /api/souls/:key returns sanitized public record
  const getRes = await soulsKeyApi.onRequestGet({
    request: makeReq('/api/souls/yasuo%23euw'),
    env,
    params: { key: 'yasuo%23euw' },
  });
  assert.equal(getRes.status, 200);
  const getData = await getRes.json();
  assert.equal(getData.record.riotId, 'Yasuo#EUW');
  assert.equal('lastCrime' in getData.record, false);
});

await test('/api/daily, /api/feed, /api/leaderboard & /api/reaps: privacy, preset sins & session auth', async () => {
  const env = { SOUL_KV: new MockKV() };

  // Sign in via Discord to test session-verified endpoints
  const { cookie } = await signInWithDiscord(env, { id: '223344556677889900', username: 'ThreshMain', avatar: null });

  // Daily counter
  const d0 = await (await dailyApi.onRequestGet({ request: makeReq('/api/daily'), env })).json();
  assert.equal(d0.count, 0);
  const d1 = await (await dailyApi.onRequestPost({ request: makeReq('/api/daily', { method: 'POST', body: { amount: 3 } }), env })).json();
  assert.equal(d1.count, 3);

  // Feed strips non-preset custom text & keeps official preset sins
  await feedApi.onRequestPost({
    request: makeReq('/api/feed', { method: 'POST', body: { region: 'euw', ritualId: 'lantern', crime: 'Custom insult text' } }),
    env,
  });
  await feedApi.onRequestPost({
    request: makeReq('/api/feed', { method: 'POST', body: { region: 'na', ritualId: 'shatter', crime: '0/10 powerspike' } }),
    env,
  });
  const feedData = await (await feedApi.onRequestGet({ request: makeReq('/api/feed'), env })).json();
  assert.equal(feedData.items.length, 2);
  assert.equal(feedData.items[0].crime, '0/10 Powerspike');
  assert.equal(feedData.items[1].crime, '');

  // Leaderboard ignores spoofed warden names & custom sins; credits verified account username
  await leaderboardApi.onRequestPost({
    request: makeReq('/api/leaderboard', {
      method: 'POST',
      body: { warden: 'SpoofedName', crime: 'Custom non-preset sin', amount: 1 },
    }),
    env,
  });
  await leaderboardApi.onRequestPost({
    request: makeReq('/api/leaderboard', { method: 'POST', cookie, body: { crime: 'Blames Jungler', amount: 3 } }),
    env,
  });
  const lbData = await (await leaderboardApi.onRequestGet({ request: makeReq('/api/leaderboard'), env })).json();
  assert.equal(lbData.harvesters.length, 2);
  assert.equal(lbData.harvesters[0].name, 'ThreshMain');
  assert.equal(lbData.harvesters[0].count, 3);
  assert.equal(lbData.harvesters[1].name, 'Anonymous Warden');
  assert.equal(lbData.harvesters[1].count, 1);
  assert.equal(lbData.sins.length, 1);
  assert.equal(lbData.sins[0].name, 'Blames Jungler');

  // Reaps history requires matching session cookie to read outgoing harvests
  const reapPost = await reapsApi.onRequestPost({
    request: makeReq('/api/reaps', {
      method: 'POST',
      cookie,
      body: { targetKey: 'yasuo#euw', targetRiotId: 'Yasuo#EUW', targetRegion: 'euw', ritualId: 'lantern', crime: '0/10 Powerspike' },
    }),
    env,
  });
  assert.equal(reapPost.status, 200);

  const anonReaps = await (await reapsApi.onRequestGet({ request: makeReq('/api/reaps?account=threshmain'), env })).json();
  assert.equal(anonReaps.outgoing.length, 0, 'Unauthenticated request should not read private outgoing history');

  const authReaps = await (await reapsApi.onRequestGet({ request: makeReq('/api/reaps?account=threshmain', { cookie }), env })).json();
  assert.equal(authReaps.outgoing.length, 1);
  assert.equal(authReaps.outgoing[0].targetRiotId, 'Yasuo#EUW');
});

await test('/api/auth/discord & callback: OAuth config check, state CSRF & account creation', async () => {
  const kv = new MockKV();
  const env = {
    SOUL_KV: kv,
    DISCORD_CLIENT_ID: '123456789012345678',
    DISCORD_CLIENT_SECRET: 'test-discord-secret',
  };

  const offAuth = await (await authApi.onRequestGet({ request: makeReq('/api/auth'), env: { SOUL_KV: kv } })).json();
  assert.equal(offAuth.discordEnabled, false);
  const onAuth = await (await authApi.onRequestGet({ request: makeReq('/api/auth'), env })).json();
  assert.equal(onAuth.discordEnabled, true);

  const startRes = await discordAuthApi.onRequestGet({ request: makeReq('/api/auth/discord'), env });
  assert.equal(startRes.status, 302);
  const authLoc = new URL(startRes.headers.get('Location'));
  assert.equal(authLoc.origin, 'https://discord.com');
  assert.equal(authLoc.searchParams.get('scope'), 'identify');
  const state = authLoc.searchParams.get('state');
  const stateCookie = findCookie(startRes, 'sh_discord_state');
  assert.ok(state && stateCookie.includes(state), 'Expected matching CSRF state cookie');

  // Mismatched state rejected
  const csrfRes = await discordCallbackApi.onRequestGet({
    request: makeReq('/api/auth/discord/callback?code=abc&state=wrong_state', { cookie: stateCookie }),
    env,
  });
  assert.equal(csrfRes.status, 302);
  assert.ok(csrfRes.headers.get('Location').includes('auth_error=discord_invalid_state'));
});

await test('/api/achievements & /api/souls bonuses: Whisper (+0.1%), Oathsworn (55m shield) & Chorus (15/hr cap)', async () => {
  const env = { SOUL_KV: new MockKV() };
  const { cookie } = await signInWithDiscord(env, { id: '334455667788990011', username: 'AchWarden', avatar: null });

  // Unauthenticated claim rejected
  const unauthAch = await achievementsApi.onRequestPost({
    request: makeReq('/api/achievements', { method: 'POST', body: { id: 'whisper_lantern' } }),
    env,
  });
  assert.equal(unauthAch.status, 401);

  // Client cannot self-claim server-only encounter achievements
  const forbiddenAch = await achievementsApi.onRequestPost({
    request: makeReq('/api/achievements', { method: 'POST', cookie, body: { id: 'chorus_deathsinger' } }),
    env,
  });
  assert.equal(forbiddenAch.status, 403);

  // Whisper in the Lantern unlocks with v2.4.0 passive cleanup (no rare chance bonus)
  const whisperRes = await achievementsApi.onRequestPost({
    request: makeReq('/api/achievements', { method: 'POST', cookie, body: { id: 'whisper_lantern' } }),
    env,
  });
  assert.equal(whisperRes.status, 200);
  const whisperData = await whisperRes.json();
  assert.deepEqual(whisperData.newlyUnlocked, ['whisper_lantern']);
  assert.equal(whisperData.user.bonuses.rareChanceBonus, 0);

  // Force Kalista (stage1 < 0.02, stage2 first bucket < 100/300) -> unlocks Oathsworn Piercer
  const origRandom = Math.random;
  let seq = [0.001, 0.05];
  Math.random = () => (seq.length ? seq.shift() : 0.99);
  try {
    const kalRes = await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kalistatarget%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'KalistaTarget#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: 'kalistatarget%23euw' },
    });
    assert.equal(kalRes.status, 200);
    const kalData = await kalRes.json();
    assert.equal(kalData.kalistaSaved, true);
    assert.deepEqual(kalData.newlyUnlocked, ['oathsworn_piercer']);
    assert.equal(kalData.bonuses.shieldReductionMs, 0);

    // Next normal reap by this account places a standard 60-minute Soul Shield
    if (env.SOUL_KV._locks) env.SOUL_KV._locks.delete('gap:reap:acct:achwarden');
    seq = [0.99];
    const normalRes = await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/normaltarget%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'NormalTarget#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: 'normaltarget%23euw' },
    });
    assert.equal(normalRes.status, 200);
    const normalData = await normalRes.json();
    const shieldDurationMs = normalData.record.shieldUntil - normalData.record.reapedAt;
    assert.equal(shieldDurationMs, 60 * 60 * 1000, 'Expected 60m Soul Shield after v2.4.0 Silver passive cleanup');

    // Force Karthus (stage1 < 0.02, stage2 middle bucket ~0.5) -> unlocks Chorus of the Deathsinger (14/hr base)
    if (env.SOUL_KV._locks) env.SOUL_KV._locks.delete('gap:reap:acct:achwarden');
    seq = [0.001, 0.5];
    const karRes = await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/karthustarget%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'KarthusTarget#EUW', region: 'euw', lastRitual: 'shatter' },
      }),
      env,
      params: { key: 'karthustarget%23euw' },
    });
    assert.equal(karRes.status, 200);
    const karData = await karRes.json();
    assert.equal(karData.karthusRequiem, true);
    assert.deepEqual(karData.newlyUnlocked, ['chorus_deathsinger']);
    assert.equal(karData.hourly.limit, 14);

    // GET /api/souls?status=1 reflects 14/hr cap after v2.4.0 passive cleanup
    const statusRes = await soulsApi.onRequestGet({
      request: makeReq('/api/souls?status=1', { cookie }),
      env,
    });
    const statusData = await statusRes.json();
    assert.equal(statusData.hourly.limit, 14);
    assert.equal(statusData.bonuses.rareChanceBonus, 0);
    assert.equal(statusData.bonuses.shieldReductionMs, 0);
    assert.equal(statusData.bonuses.hourlyLimitBonus, 0);
  } finally {
    Math.random = origRandom;
  }
});

await test('_middleware.js: dynamic Discord Bounty Link embeds sanitize input & filter custom sins', () => {
  const meta = middlewareApi.buildEmbedMeta(
    new URL('https://soulharvester.org/?target=Yasuo%23EUW&region=euw&ritual=iron_curse&crime=0%2F10+Powerspike')
  );
  assert.equal(meta.title, 'Soul Bounty: Yasuo#EUW [EUW] — Iron IV Curse');
  assert.ok(meta.description.startsWith('Crime: 0/10 Powerspike · '));
  assert.equal(meta.themeColor, '#c86d3b');
  assert.equal(meta.siteName, 'Soul Harvester · Shadow Isles Bounty');
  assert.ok(meta.imageUrl.startsWith('https://soulharvester.org/api/og?'), 'Expected dynamic /api/og URL');
  assert.equal(meta.imageWidth, '600');
  assert.equal(meta.imageHeight, '315');

  // Non-preset custom crime text is omitted from public Discord embeds
  const customCrimeMeta = middlewareApi.buildEmbedMeta(
    new URL('https://soulharvester.org/?target=Teemo%23NA1&region=na&crime=Custom+spam+text')
  );
  assert.equal(customCrimeMeta.title, 'Soul Bounty: Teemo#NA1 [NA]');
  assert.equal(customCrimeMeta.description.includes('Custom'), false);
  assert.equal(customCrimeMeta.imageUrl.includes('Custom'), false);
  assert.equal(customCrimeMeta.themeColor, '#2de2b3');

  // Profile check keeps static OG card
  const profileMeta = middlewareApi.buildEmbedMeta(new URL('https://soulharvester.org/?check=profile'));
  assert.equal(profileMeta.imageUrl, 'https://soulharvester.org/og-card.png?v=2');
  assert.equal(profileMeta.imageWidth, '1200');
  assert.equal(profileMeta.imageHeight, '630');
});

await test('Dynamic OG endpoint (/api/og), sitemap.xml, and guest pending stash banner (zero DB calls)', async () => {
  const ogApi = await importFn('functions/api/og.js');
  const ogRes = await ogApi.onRequestGet({
    request: new Request('https://soulharvester.org/api/og?target=Yasuo%23EUW&region=euw&ritual=iron_curse&crime=0%2F10+Powerspike'),
    env: {}, // zero DB/KV bindings required
  });
  assert.equal(ogRes.status, 200);
  assert.equal(ogRes.headers.get('content-type'), 'image/png');
  assert.ok((ogRes.headers.get('cache-control') || '').includes('s-maxage=86400'));
  const bytes = new Uint8Array(await ogRes.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'Expected valid PNG signature');
  assert.ok(bytes.length > 500, 'Expected non-trivial PNG output');

  const sitemapXml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const indexNowSrc = fs.readFileSync(path.join(ROOT, 'scripts/ping-indexnow.mjs'), 'utf8');
  for (const slug of ['', 'guide', 'armory', 'champions', 'discord-bot', 'privacy', 'terms']) {
    const loc = `https://soulharvester.org/${slug}`;
    assert.ok(sitemapXml.includes(`<loc>${loc}</loc>`), `Missing sitemap loc: ${loc}`);
    assert.ok(indexNowSrc.includes(`/${slug}\``), `Missing IndexNow URL: ${loc}`);
  }
  for (const page of ['armory.html', 'champions.html', 'discord-bot.html']) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    assert.ok(html.includes('rel="canonical"'), `Missing canonical link in ${page}`);
    assert.ok(html.includes('application/ld+json'), `Missing JSON-LD in ${page}`);
  }
  const inviteApi = await importFn('functions/api/discord/invite.js');
  const configuredInvite = inviteApi.onRequestGet({ env: { DISCORD_CLIENT_ID: '123456789012345678' } });
  assert.equal(configuredInvite.status, 302);
  assert.ok((configuredInvite.headers.get('location') || '').startsWith('https://discord.com/oauth2/authorize?client_id=123456789012345678'));
  const robotsTxt = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Allow: /api/og'), 'robots.txt must allow /api/og for social crawlers');
  const fallbackInvite = inviteApi.onRequestGet({ env: {} });
  assert.equal(fallbackInvite.status, 302);
  assert.equal(fallbackInvite.headers.get('location'), 'https://discord.gg/VjSj9zz3Kx');
  assert.equal(fallbackInvite.headers.get('cache-control'), 'no-store');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('id="shop-guest-banner"'), 'Expected guest stash banner element in index.html');
  const shopSrc = fs.readFileSync(path.join(ROOT, 'js/ui/shop.js'), 'utf8');
  assert.ok(shopSrc.includes('renderGuestBanner'), 'Expected renderGuestBanner in shop.js');
});

await test('Advanced achievements: Sovereign (7 Viego reaps), Twice Bound (50m), Encore, Dark Sovereign, Relentless & Twin Harvest (2x)', async () => {
  const kv = new MockKV();
  const env = { SOUL_KV: kv };
  const { cookie } = await signInWithDiscord(env, { id: '445566778899001122', username: 'MythicWarden', avatar: null });

  const origRandom = Math.random;
  const origNow = Date.now;
  // Pin timestamp inside 18:00–00:00 UTC Black Mist Surge (21:30 UTC), advancing past 550ms reap gap
  let surgeNow = Date.UTC(2026, 11, 13, 21, 30, 0);
  Date.now = () => (surgeNow += 700);

  let seq = [];
  Math.random = () => (seq.length ? seq.shift() : 0.99);

  try {
    // 1. Two consecutive Kalista blocks -> oathsworn_piercer + twice_bound (55m shield)
    seq = [0.001, 0.05];
    await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/k1%23euw', { method: 'PUT', cookie, body: { riotId: 'K1#EUW', region: 'euw', lastRitual: 'lantern' } }),
      env,
      params: { key: 'k1%23euw' },
    });
    seq = [0.001, 0.05];
    const kal2 = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/k2%23euw', { method: 'PUT', cookie, body: { riotId: 'K2#EUW', region: 'euw', lastRitual: 'lantern' } }),
      env,
      params: { key: 'k2%23euw' },
    })).json();
    assert.ok(kal2.newlyUnlocked.includes('twice_bound'), 'Expected twice_bound on 2nd consecutive Kalista');
    assert.equal(kal2.bonuses.shieldReductionMs, 5 * 60 * 1000);

    // 2. Three Karthus Requiems during Surge -> chorus_deathsinger, encore_deathsinger, dark_sovereigns_chosen
    seq = [0.001, 0.5];
    await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kar1%23euw', { method: 'PUT', cookie, body: { riotId: 'Kar1#EUW', region: 'euw', lastRitual: 'shatter' } }),
      env,
      params: { key: 'kar1%23euw' },
    });
    seq = [0.001, 0.5];
    const kar2 = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kar2%23euw', { method: 'PUT', cookie, body: { riotId: 'Kar2#EUW', region: 'euw', lastRitual: 'shatter' } }),
      env,
      params: { key: 'kar2%23euw' },
    })).json();
    assert.ok(kar2.newlyUnlocked.includes('encore_deathsinger'), 'Expected encore_deathsinger on 2nd consecutive Karthus');

    seq = [0.001, 0.5];
    const kar3 = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kar3%23euw', { method: 'PUT', cookie, body: { riotId: 'Kar3#EUW', region: 'euw', lastRitual: 'shatter' } }),
      env,
      params: { key: 'kar3%23euw' },
    })).json();
    assert.ok(kar3.newlyUnlocked.includes('dark_sovereigns_chosen'), 'Expected dark_sovereigns_chosen on 3rd Surge Karthus');
    assert.equal(kar3.record.shieldUntil - kar3.record.reapedAt, 55 * 60 * 1000, 'Expected 55m Soul Shield with Twice Bound');
    assert.equal(kar3.bonuses.rareChanceBonus, 0.002);
    assert.equal(kar3.hourly.limit, 14);

    // 3. Trigger Viego (stage2 > 200/300 -> 0.9) and complete 7 reaps under Viego -> sovereigns_dominion
    seq = [0.001, 0.9];
    const viegoTrig = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/vt%23euw', { method: 'PUT', cookie, body: { riotId: 'VT#EUW', region: 'euw', lastRitual: 'lantern' } }),
      env,
      params: { key: 'vt%23euw' },
    })).json();
    assert.equal(viegoTrig.viegoTriggered, true);

    let seventhRes = null;
    for (let i = 1; i <= 7; i++) {
      seq = [0.99];
      seventhRes = await (await soulsKeyApi.onRequestPut({
        request: makeReq(`/api/souls/vr${i}%23euw`, { method: 'PUT', cookie, body: { riotId: `VR${i}#EUW`, region: 'euw', lastRitual: 'lantern' } }),
        env,
        params: { key: `vr${i}%23euw` },
      })).json();
    }
    assert.ok(seventhRes.newlyUnlocked.includes('sovereigns_dominion'), 'Expected sovereigns_dominion after 7 reaps under Viego');
    assert.equal(seventhRes.bonuses.viegoEchoBonus, 0);
    assert.equal(seventhRes.bonuses.compendium.viego, true);

    // 4. Seed user stats near 100 daily & 500 lifetime, then verify relentless_harvester + twin_harvest + 2x Karthus (3 -> 6)
    const userRec = JSON.parse(await kv.get('user:mythicwarden'));
    userRec.stats.dailySouls = 99;
    userRec.stats.lifetimeSouls = 499;
    await kv.put('user:mythicwarden', JSON.stringify(userRec));

    seq = [0.99];
    const grindRes = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/grind%23euw', { method: 'PUT', cookie, body: { riotId: 'Grind#EUW', region: 'euw', lastRitual: 'lantern' } }),
      env,
      params: { key: 'grind%23euw' },
    })).json();
    assert.ok(grindRes.newlyUnlocked.includes('relentless_harvester'), 'Expected relentless_harvester at 100 daily souls');
    assert.ok(grindRes.newlyUnlocked.includes('twin_harvest'), 'Expected twin_harvest at 500 lifetime souls');
    assert.equal(grindRes.bonuses.twinHarvestChance, 0.01);
    assert.equal(grindRes.hourly.limit, 15, 'Expected 14 + 1 = 15/hr cap with Relentless Harvester');

    // Clear Viego so we can test Twin Harvest doubling a Karthus Requiem (3 -> 6 souls)
    const hourBucket = Math.floor(surgeNow / (60 * 60 * 1000));
    await kv.delete(`viego:hour:${hourBucket}:acct:mythicwarden`);

    // Roll: stage1 < 0.05 (0.001), stage2 Karthus (0.5), kindred miss (0.99), twinHarvest < 0.01 (0.001)
    seq = [0.001, 0.5, 0.99, 0.001];
    const twinKar = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/twinkar%23euw', { method: 'PUT', cookie, body: { riotId: 'TwinKar#EUW', region: 'euw', lastRitual: 'shatter' } }),
      env,
      params: { key: 'twinkar%23euw' },
    })).json();
    assert.equal(twinKar.karthusRequiem, true);
    assert.equal(twinKar.twinHarvest, true);
    assert.equal(twinKar.bonusSouls, 6, 'Expected Twin Harvest to double Karthus Requiem from 3 to 6 souls');
    assert.equal(twinKar.bonuses.compendium.thresh, true, 'Expected first_sin_sealed -> Thresh Compendium unlocked');

    // 5. Seed mordeWindowSouls to 9 and harvest with realm_of_death during 00:00-03:00 UTC -> iron_revenant
    const u2 = JSON.parse(await kv.get('user:mythicwarden'));
    u2.stats.mordeWindowSouls = 9;
    await kv.put('user:mythicwarden', JSON.stringify(u2));

    seq = [0.99, 0.99];
    const mordeRes = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/mordetarget%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'MordeTarget#EUW', region: 'euw', lastRitual: 'realm_of_death' },
      }),
      env,
      params: { key: 'mordetarget%23euw' },
    })).json();
    assert.ok(mordeRes.newlyUnlocked.includes('iron_revenant'), 'Expected iron_revenant at 10 Realm of Death window souls');
    assert.equal(mordeRes.bonuses.ironCladReceipt, true);
    assert.equal(mordeRes.bonuses.compendium.mordekaiser, true);

    // 6. Normal Kindred denial (no champion cancelled) -> unlocks Kindred Compendium ONLY (no lambs_denial, no +2 cap)
    const usedBeforeNormalKindred = mordeRes.hourly.used;
    const limitBeforeKindred = mordeRes.hourly.limit;
    seq = [0.99, 0.001]; // stage1 miss -> normal -> separate Kindred roll (< 0.005)
    const kinNormal = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kindrednorm%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'KindredNorm#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: 'kindrednorm%23euw' },
    })).json();
    assert.equal(kinNormal.kindredDenied, true, 'Expected normal Kindred denial');
    assert.equal(kinNormal.kindredInterrupted, 'normal');
    assert.deepEqual(kinNormal.newlyUnlocked, [], 'Expected normal Kindred denial not to unlock lambs_denial');
    assert.equal(kinNormal.bonuses.compendium.kindred, true, 'Expected normal Kindred encounter to unlock Kindred Compendium');
    assert.equal(kinNormal.hourly.limit, limitBeforeKindred, 'Expected hourly cap unchanged on normal Kindred denial');
    assert.equal(kinNormal.hourly.used, usedBeforeNormalKindred + 1, 'Expected Kindred denial to still spend +1 hourly quota');

    // 7. Kindred hijacks Karthus -> awards lambs_denial (Gold, +1 hourly cap), +0 souls, burns +1 hourly quota, leaves target unwarded
    await kv.put(`rate:hour:${hourBucket}:acct:mythicwarden`, String(Math.max(0, kinNormal.hourly.used - 2)));
    const usedBeforeKindred = Math.max(0, kinNormal.hourly.used - 2);
    seq = [0.001, 0.5, 0.01]; // stage1 hit -> Karthus -> separate Kindred hijack (< 0.08)
    const kinRes = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kindredvictim%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'KindredVictim#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: 'kindredvictim%23euw' },
    })).json();
    assert.equal(kinRes.kindredDenied, true, 'Expected Kindred wildcard denial');
    assert.equal(kinRes.kindredInterrupted, 'karthus', 'Expected Kindred to report hijacked Karthus');
    assert.equal(kinRes.bonusSouls, 0, 'Expected +0 souls on Kindred denial');
    assert.ok(kinRes.newlyUnlocked.includes('lambs_denial'), 'Expected lambs_denial Gold achievement when Kindred cancels a champion');
    assert.equal(kinRes.bonuses.compendium.kindred, true, 'Expected Kindred Compendium unlocked');
    assert.equal(kinRes.bonuses.hourlyLimitBonus, 2, 'Expected Relentless (+1) + Lambs Denial (+1) = +2');
    assert.equal(kinRes.hourly.limit, limitBeforeKindred + 1, 'Expected immediate +1 hourly reap cap from lambs_denial');
    assert.equal(kinRes.hourly.used, usedBeforeKindred + 1, 'Expected Kindred denial to still spend +1 hourly quota');
    assert.equal(await kv.get('soul:kindredvictim#euw'), null, 'Expected denied target to remain unwarded');

    // Verify /api/auth persists kindredWitnessed, lambs_denial & +1 hourly cap across reload
    const authReload = await (await authApi.onRequestGet({
      request: makeReq('/api/auth', { cookie }),
      env,
    })).json();
    assert.equal(authReload.user.stats.kindredWitnessed, true);
    assert.ok(authReload.user.achievements.lambs_denial > 0);
    assert.equal(authReload.user.bonuses.compendium.kindred, true);
    assert.equal(authReload.user.bonuses.hourlyLimitBonus, 2);

    // 8. Kindred hijacks Kalista -> cancels 12h Oathsworn ward (target stays unwarded) & spends +1 hourly quota
    seq = [0.001, 0.1, 0.01]; // stage1 hit -> Kalista -> separate Kindred hijack (< 0.08)
    const kinKal = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kindredkal%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'KindredKal#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: 'kindredkal%23euw' },
    })).json();
    assert.equal(kinKal.kindredDenied, true);
    assert.equal(kinKal.kindredInterrupted, 'kalista');
    assert.equal(await kv.get('soul:kindredkal#euw'), null, 'Expected Kalista 12h ward to be cancelled');

    // 9. Kindred bypasses active Viego Ruined King Mode -> deletes viego KV key & ends Ruined King Mode
    const viegoKvKey = `viego:hour:${hourBucket}:acct:mythicwarden`;
    await kv.put(viegoKvKey, JSON.stringify({
      active: true,
      hourBucket,
      resetAt: (hourBucket + 1) * 3600000,
      triggeredAt: surgeNow,
      triggeredTarget: 'Seed#EUW',
      doubleProcs: 0,
      reapsUnderViego: 1,
      remainingReaps: 4,
    }));
    seq = [0.005]; // < 0.01 separate Kindred roll during active Viego
    const kinViego = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/kindredviego%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'KindredViego#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: 'kindredviego%23euw' },
    })).json();
    assert.equal(kinViego.kindredDenied, true);
    assert.equal(kinViego.kindredInterrupted, 'viego');
    assert.equal(kinViego.viego.active, false, 'Expected Kindred to end active Viego Ruined King Mode');
    assert.equal(await kv.get(viegoKvKey), null, 'Expected viego KV key to be deleted');
  } finally {
    Math.random = origRandom;
    Date.now = origNow;
  }
});

// Summary
await test('D1 adapter (SOUL_DB): zero KV writes, TTL expiry & seamless legacy SOUL_KV read-through backfill', async () => {
  const rows = new Map();
  const mockD1 = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async first() {
              if (sql.startsWith('SELECT')) {
                return rows.get(params[0]) || null;
              }
              if (sql.startsWith('INSERT') && sql.includes('RETURNING value')) {
                const [k, v, exp, cap] = params;
                const existing = rows.get(k);
                const cur = existing ? Math.max(0, parseInt(existing.value || '0', 10) || 0) : 0;
                if (existing && cur >= cap) return null;
                const nextVal = String(existing ? cur + 1 : parseInt(v || '1', 10) || 1);
                rows.set(k, { key: k, value: nextVal, expires_at: exp !== undefined ? exp : null });
                return { value: nextVal };
              }
              return null;
            },
            async run() {
              if (sql.startsWith('INSERT')) {
                const [k, v, exp] = params;
                rows.set(k, { key: k, value: v, expires_at: exp !== undefined ? exp : null });
              } else if (sql.startsWith('DELETE')) {
                rows.delete(params[0]);
              }
              return { success: true };
            },
          };
        },
      };
    },
  };

  let legacyKvWrites = 0;
  const legacyKv = new MockKV();
  const origPut = legacyKv.put.bind(legacyKv);
  legacyKv.put = async (...args) => {
    legacyKvWrites++;
    return origPut(...args);
  };
  await origPut('user:oldwarden', JSON.stringify({ username: 'OldWarden', discordId: '123' }));

  const env = { SOUL_DB: mockD1, SOUL_KV: legacyKv };
  const store = sharedApi.getKv(env);

  // Backfills legacy SOUL_KV record into D1 on first read with zero KV writes
  const backfilled = await store.get('user:oldwarden');
  assert.ok(backfilled && backfilled.includes('OldWarden'), 'Expected legacy SOUL_KV record to backfill into D1');
  assert.ok(rows.has('user:oldwarden'), 'Expected backfilled record to be stored in D1');
  assert.equal(legacyKvWrites, 0, 'Expected zero writes to legacy SOUL_KV');

  // Direct D1 put/get/delete + TTL expiration
  await store.put('temp:key', 'hello', { expirationTtl: 60 });
  assert.equal(await store.get('temp:key'), 'hello');
  rows.get('temp:key').expires_at = Date.now() - 1000;
  assert.equal(await store.get('temp:key'), null, 'Expected expired D1 row to return null');

  // End-to-end /api/daily POST writes to D1 only (zero KV writes)
  const dailyRes = await dailyApi.onRequestPost({
    request: makeReq('/api/daily', { method: 'POST', body: { amount: 2 } }),
    env,
  });
  assert.equal(dailyRes.status, 200);
  const dailyData = await dailyRes.json();
  assert.equal(dailyData.count, 2);
  assert.equal(legacyKvWrites, 0, 'Expected /api/daily to write only to D1, zero SOUL_KV writes');
});

await test('v2.4.0: /api/shop 3-slot cap, Mist Essence isolation & all 9 item effects', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');
  const sharedApi = await importFn('functions/api/_shared.js');

  const kv = new MockKV();
  const env = { SOUL_KV: kv };

  // Seed signed-in user directly inside user:<usernameKey> with a valid hashed session cookie
  const userRecord = {
    username: 'ShopTester',
    usernameKey: 'shoptester',
    discordId: '99887766',
    createdAt: Date.now(),
    achievements: {},
    stats: { dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(Date.now(), 0) },
    shop: {
      essence: 500,
      ownedItems: [],
      equippedItems: [],
      itemState: {},
    },
  };
  await kv.put('user:shoptester', JSON.stringify(userRecord));
  const rawToken = 'test-shop-session-token-123456';
  const tokenHash = await authApi.hashSessionToken(rawToken);
  await kv.put(
    `session:${tokenHash}`,
    JSON.stringify({ usernameKey: 'shoptester', createdAt: Date.now() })
  );
  const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${rawToken}`;

  const postShop = async (body) => {
    if (kv._locks) kv._locks.delete('lock:shop:shoptester');
    const res = await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body }),
      env,
    });
    return { status: res.status, data: await res.json() };
  };

  // Reject removed equip/unequip actions (sell-only swapping)
  assert.equal((await postShop({ action: 'equip', itemId: 'essence_reaver' })).status, 400);
  assert.equal((await postShop({ action: 'unequip', itemId: 'essence_reaver' })).status, 400);

  // Verify bumped item costs (all +5 except Essence Reaver at 25)
  const expectedCosts = {
    essence_reaver: 25,
    the_collector: 50,
    ludens_echo: 30,
    thornmail: 50,
    phantom_dancer: 25,
    infinity_edge: 130,
    rabadons_deathcap: 130,
    deaths_dance: 70,
    seraphs_embrace: 90,
  };
  for (const [id, cost] of Object.entries(expectedCosts)) {
    assert.equal(sharedApi.SHOP_ITEM_MAP.get(id).cost, cost, `Expected ${id} cost to be ${cost}`);
  }

  // Reject locked slots 4-6 (slotIndex >= 3) on buy
  const lockedSlotRes = await postShop({ action: 'buy', itemId: 'the_collector', slotIndex: 3 });
  assert.equal(lockedSlotRes.status, 400);
  assert.equal(lockedSlotRes.data.error, 'slot_locked');

  // Buy 3 items: all 3 auto-equip into active slots 0-2
  const bought = [];
  for (const id of ['essence_reaver', 'seraphs_embrace', 'rabadons_deathcap']) {
    const buyRes = await postShop({ action: 'buy', itemId: id });
    assert.equal(buyRes.status, 200, `Expected buy ${id} to succeed`);
    bought.push(buyRes.data);
  }
  assert.equal(bought[0].autoEquipped, true);
  assert.equal(bought[1].autoEquipped, true);
  assert.equal(bought[2].autoEquipped, true);
  // 500 - (25 + 90 + 130) + 1 (Thrice Arsenal Bronze) = 256 Essence remaining
  assert.equal(bought[2].shop.essence, 256, 'Expected clean Essence subtraction + 1 Bronze from Thrice Arsenal');
  assert.deepEqual(bought[2].shop.equippedItems, [
    'essence_reaver',
    'seraphs_embrace',
    'rabadons_deathcap',
  ]);

  // Reject duplicate buy
  assert.equal((await postShop({ action: 'buy', itemId: 'essence_reaver' })).status, 409);

  // Reject buying a 4th item when all 3 active slots are full
  const fourthBuy = await postShop({ action: 'buy', itemId: 'the_collector' });
  assert.equal(fourthBuy.status, 400);
  assert.equal(fourthBuy.data.error, 'slots_full');
  assert.equal(fourthBuy.data.maxEquipped, 3);
  // Rabadon's Deathcap grants +2 hourly cap (14 + 2 = 16)
  assert.equal(
    (await shopApi.onRequestGet({ request: makeReq('/api/shop', { cookie }), env })).status,
    200
  );
  const shopGet = await (
    await shopApi.onRequestGet({ request: makeReq('/api/shop', { cookie }), env })
  ).json();
  assert.equal(shopGet.hourlyLimit, 16, 'Expected Rabadon Deathcap +2 hourly cap');

  // Verify Essence Reaver (3-reap cycle -> +1 bonus Essence) & Seraph's (7-reap cycle -> +1 bonus soul)
  const origRandom = Math.random;
  Math.random = () => 0.99; // prevent rare procs during deterministic cycle checks
  try {
    const startEssence = shopGet.shop.essence;
    let totalEssenceGained = 0;
    let totalSoulsGained = 0;
    for (let i = 1; i <= 7; i++) {
      if (kv._locks) kv._locks.delete('gap:reap:acct:shoptester');
      const res = await (
        await soulsKeyApi.onRequestPut({
          request: makeReq(`/api/souls/shopreap${i}%23euw`, {
            method: 'PUT',
            cookie,
            body: { riotId: `ShopReap${i}#EUW`, region: 'euw', lastRitual: 'lantern' },
          }),
          env,
          params: { key: `shopreap${i}%23euw` },
        })
      ).json();
      assert.equal(res.ok, true);
      totalEssenceGained += res.essenceGained;
      totalSoulsGained += res.bonusSouls;
    }
    // 7 base Essence + 2 Essence Reaver procs (at reap #3 and #6) = 9
    assert.equal(totalEssenceGained, 9, 'Expected 7 base + 2 Essence Reaver bonus Essence');
    // 7 base souls + 1 Seraph's bonus soul (at reap #7) = 8
    assert.equal(totalSoulsGained, 8, 'Expected 7 base + 1 Seraph bonus soul');

    const afterShop = JSON.parse(await kv.get('user:shoptester'));
    // 7 base + 2 Essence Reaver + 1 Bronze achievement (first_sin_sealed) = 10
    assert.equal(afterShop.shop.essence, startEssence + 10);

    // Sell Essence Reaver (50% of 25 = 12) to free a slot, then buy The Collector (55)
    const sellEr = await postShop({ action: 'sell', itemId: 'essence_reaver' });
    assert.equal(sellEr.status, 200);
    assert.equal(sellEr.data.refund, 12);
    assert.equal((await postShop({ action: 'buy', itemId: 'the_collector' })).status, 200);
    const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
    await kv.put(`rate:hour:${hourBucket}:acct:shoptester`, '14'); // 16 - 14 = 2 remaining
    if (kv._locks) kv._locks.delete('gap:reap:acct:shoptester');
    const colRes = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/collector1%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'Collector1#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'collector1%23euw' },
      })
    ).json();
    assert.equal(colRes.essenceGained, 4, 'Expected 1 base + 3 Collector bonus Essence');
    assert.ok(colRes.itemProcs.includes('the_collector'));

    // Verify spending Essence does not reduce Daily Board score
    const dailyBefore = JSON.parse((await kv.get(`daily:${sharedApi.getHarvestDayKey(Date.now())}`)) || '{"count":0}');
    await postShop({ action: 'sell', itemId: 'the_collector' });
    assert.equal((await postShop({ action: 'buy', itemId: 'infinity_edge' })).status, 200);
    const dailyAfter = JSON.parse((await kv.get(`daily:${sharedApi.getHarvestDayKey(Date.now())}`)) || '{"count":0}');
    assert.equal(dailyAfter.count, dailyBefore.count, 'Expected buying items never subtracts from Daily Board');

    // Verify Infinity Edge (7%) + Twin Harvest (1%) stack additively to 8% (strictly 2x, never 4x)
    const uTwin = JSON.parse(await kv.get('user:shoptester'));
    uTwin.achievements.twin_harvest = Date.now();
    await kv.put('user:shoptester', JSON.stringify(uTwin));

    // Roll 0.075 (>= 0.01 and < 0.08) -> hits the combined 8% band via Infinity Edge, capped at 2x
    await kv.put(`rate:hour:${hourBucket}:acct:shoptester`, '0');
    let seqIdx = 0;
    const seq = [0.99, 0.99, 0.075]; // stage1 miss, kindred miss, single additive double roll
    Math.random = () => seq[seqIdx++] ?? 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:shoptester');
    const ieBandRes = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/iecap%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'IECap#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'iecap%23euw' },
      })
    ).json();
    assert.equal(ieBandRes.infinityEdgeCrit, true, 'Expected roll 0.075 (< 0.08 combined) to proc Infinity Edge');
    assert.equal(ieBandRes.twinHarvest, false, 'Expected roll 0.075 (>= 0.01) not to report Twin Harvest');
    assert.equal(ieBandRes.bonusSouls, 2, 'Expected strictly 2x souls (never 4x)');
    assert.equal(ieBandRes.essenceGained, 2, 'Expected strictly 2x Essence (never 4x)');

    // Roll 0.005 (< 0.01) -> Twin Harvest doubles both souls AND Mist Essence, never 4x
    await kv.put(`rate:hour:${hourBucket}:acct:shoptester`, '0');
    seqIdx = 0;
    const twinOnlySeq = [0.99, 0.99, 0.005]; // stage1 miss, kindred miss, single additive double roll
    Math.random = () => twinOnlySeq[seqIdx++] ?? 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:shoptester');
    const twinOnlyRes = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/twinonly%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'TwinOnly#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'twinonly%23euw' },
      })
    ).json();
    assert.equal(twinOnlyRes.twinHarvest, true, 'Expected roll 0.005 (< 0.01) to proc Twin Harvest');
    assert.equal(twinOnlyRes.infinityEdgeCrit, false, 'Expected single roll not to double-proc Infinity Edge');
    assert.equal(twinOnlyRes.bonusSouls, 2, 'Expected Twin Harvest to double souls to 2');
    assert.equal(twinOnlyRes.essenceGained, 2, 'Expected Twin Harvest to double Mist Essence to 2');

    // Roll 0.085 (>= 0.08) -> misses both
    await kv.put(`rate:hour:${hourBucket}:acct:shoptester`, '0');
    seqIdx = 0;
    const missSeq = [0.99, 0.99, 0.085]; // stage1 miss, kindred miss, single additive double roll
    Math.random = () => missSeq[seqIdx++] ?? 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:shoptester');
    const missRes = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/iesix%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'IESix#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'iesix%23euw' },
      })
    ).json();
    assert.equal(missRes.twinHarvest, false, 'Expected roll 0.085 (>= 0.08) to miss Twin Harvest');
    assert.equal(missRes.infinityEdgeCrit, false, 'Expected roll 0.085 (>= 0.08) to miss Infinity Edge');
    assert.equal(missRes.bonusSouls, 1, 'Expected normal 1 soul on miss');
    assert.equal(missRes.essenceGained, 1, 'Expected normal 1 Essence on miss');

    // Verify Death's Dance 0.15% per reap & clock-hour rollover reset
    const curHour = Math.floor(Date.now() / (60 * 60 * 1000));
    const ddShop = sharedApi.normalizeShopState({
      essence: 0,
      ownedItems: ['deaths_dance'],
      equippedItems: ['deaths_dance'],
      itemState: { deathsDanceHourBucket: curHour, deathsDanceStacks: 5 },
    });
    assert.equal(sharedApi.getDeathsDanceRareBonus(ddShop, curHour * 3600000 + 1000), 0.0075);
    assert.equal(sharedApi.getDeathsDanceRareBonus(ddShop, (curHour + 1) * 3600000 + 1000), 0);

    // Verify 50% sell refund removes item from owned & equipped and drops Rabadon +2 cap
    const beforeSell = await (
      await shopApi.onRequestGet({ request: makeReq('/api/shop', { cookie }), env })
    ).json();
    const sellRes = await postShop({ action: 'sell', itemId: 'rabadons_deathcap' });
    assert.equal(sellRes.status, 200);
    assert.equal(sellRes.data.refund, 65, 'Expected 50% refund of 130 (floor = 65)');
    assert.equal(sellRes.data.shop.essence, beforeSell.shop.essence + 65);
    assert.ok(!sellRes.data.shop.ownedItems.includes('rabadons_deathcap'));
    assert.ok(!sellRes.data.shop.equippedItems.includes('rabadons_deathcap'));
    assert.equal(sellRes.data.hourlyLimit, 14, 'Expected Rabadon +2 cap removed on sell');

    // Verify selling Death's Dance, Essence Reaver & Seraph's Embrace clears all stacks/counters
    const uResetTest = JSON.parse(await kv.get('user:shoptester'));
    uResetTest.shop.essence = 500;
    uResetTest.shop.ownedItems = ['deaths_dance', 'essence_reaver', 'seraphs_embrace'];
    uResetTest.shop.equippedItems = ['deaths_dance', 'essence_reaver', 'seraphs_embrace'];
    uResetTest.shop.itemState = {
      deathsDanceHourBucket: curHour,
      deathsDanceStacks: 6,
      essenceReaverCount: 2,
      seraphsCount: 5,
    };
    await kv.put('user:shoptester', JSON.stringify(uResetTest));

    const sellDd = await postShop({ action: 'sell', itemId: 'deaths_dance' });
    assert.equal(sellDd.status, 200);
    assert.equal(sellDd.data.shop.itemState.deathsDanceStacks, 0, 'Expected Death Dance stacks reset on sell');
    assert.equal(sellDd.data.shop.itemState.deathsDanceHourBucket, 0);
    assert.equal(sharedApi.getDeathsDanceRareBonus(sellDd.data.shop, curHour * 3600000 + 1000), 0);

    const sellEr2 = await postShop({ action: 'sell', itemId: 'essence_reaver' });
    assert.equal(sellEr2.status, 200);
    assert.equal(sellEr2.data.shop.itemState.essenceReaverCount, 0, 'Expected Essence Reaver counter reset on sell');

    const sellSe = await postShop({ action: 'sell', itemId: 'seraphs_embrace' });
    assert.equal(sellSe.status, 200);
    assert.equal(sellSe.data.shop.itemState.seraphsCount, 0, 'Expected Seraph Embrace counter reset on sell');

    // Verify default 50% +1 Mist Essence drop on Wisp trials (and stacking with Luden's Echo)
    const clearWispCd = async () => {
      await kv.delete('ratelimit:wisp:acct:shoptester');
      if (kv._locks) kv._locks.delete('lock:wisp:acct:shoptester');
    };
    await clearWispCd();
    Math.random = () => 0.25; // < 0.5 -> +1 base Mist Essence
    const wispHitRes = await (
      await soulsApi.onRequestPost({
        request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
        env,
      })
    ).json();
    assert.equal(wispHitRes.ok, true);
    assert.equal(wispHitRes.wispBaseEssence, 1, 'Expected 50% base wisp drop at roll 0.25');
    assert.equal(wispHitRes.essenceGained, 1, 'Expected +1 Mist Essence without Luden');

    await clearWispCd();
    Math.random = () => 0.75; // >= 0.5 -> 0 base Mist Essence
    const wispMissRes = await (
      await soulsApi.onRequestPost({
        request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
        env,
      })
    ).json();
    assert.equal(wispMissRes.ok, true);
    assert.equal(wispMissRes.wispBaseEssence, 0, 'Expected no base wisp drop at roll 0.75');
    assert.equal(wispMissRes.essenceGained, 0, 'Expected 0 Mist Essence on miss');

    // With Luden's Echo equipped: base (0.25 -> +1) + Luden (0.2 -> +2) = +3
    const uLudens = JSON.parse(await kv.get('user:shoptester'));
    uLudens.shop.ownedItems = ['ludens_echo'];
    uLudens.shop.equippedItems = ['ludens_echo'];
    await kv.put('user:shoptester', JSON.stringify(uLudens));
    await clearWispCd();
    let wSeq = 0;
    const wRolls = [0.25, 0.2];
    Math.random = () => wRolls[wSeq++] ?? 0.99;
    const wispComboRes = await (
      await soulsApi.onRequestPost({
        request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
        env,
      })
    ).json();
    assert.equal(wispComboRes.ok, true);
    assert.equal(wispComboRes.wispBaseEssence, 1);
    assert.equal(wispComboRes.ludensEssenceGained, 2);
    assert.equal(wispComboRes.essenceGained, 3, 'Expected +1 base + 2 Luden = +3 Mist Essence');
  } finally {
    Math.random = origRandom;
  }
});

await test('v2.4.0: changelog version gating & always-visible AdSense banner', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(!indexHtml.includes('id="footer-ads-toggle-btn"'), 'Expected footer ads toggle removed');
  assert.ok(!indexHtml.includes('id="profile-ads-toggle-btn"'), 'Expected profile ads toggle removed');
  assert.ok(indexHtml.includes('id="sanctum-ad-mount"'), 'Expected ad mount point');

  const store = new Map();
  const mockLocalStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  const sandbox = {
    window: { SoulHarvester: {} },
    localStorage: mockLocalStorage,
    document: {
      head: { appendChild: () => {} },
      getElementById: () => null,
      createElement: (tag) => ({
        tag,
        id: '',
        className: '',
        children: [],
        attrs: {},
        setAttribute: function (k, v) { this.attrs[k] = v; },
        appendChild: function (c) { this.children.push(c); },
      }),
    },
    console,
  };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  for (const rel of ['js/core/utils.js', 'js/data/changelog.js', 'js/ui/changelog.js', 'js/ui/adsToggle.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  const ns = sandbox.window.SoulHarvester;

  // Changelog auto-opens when sh_last_seen_patch !== CURRENT_PATCH_VERSION, then stays hidden after dismiss
  const cl = new ns.ChangelogController();
  assert.equal(cl.checkAndAutoOpen(), true, 'Expected changelog to auto-open on unseen patch');
  cl.dismiss();
  assert.equal(store.get('sh_last_seen_patch'), ns.CURRENT_PATCH_VERSION);
  assert.equal(cl.checkAndAutoOpen(), false, 'Expected changelog to stay hidden after dismiss');

  // Ads banner always mounts below the altar with the user publisher ID
  const appendedHead = [];
  const appendedMount = [];
  sandbox.document.head.appendChild = (el) => appendedHead.push(el);
  sandbox.document.getElementById = (id) =>
    id === 'sanctum-ad-mount' ? { appendChild: (el) => appendedMount.push(el) } : null;
  const ads = new ns.AdsToggleController();
  assert.equal(ads.enabled, true, 'Expected ads banner always enabled');
  assert.equal(appendedHead.length, 1, 'Expected AdSense script injected');
  assert.ok(appendedHead[0].src.includes('ca-pub-9757763870096669'), 'Expected publisher ID in script');
  assert.equal(appendedMount.length, 1, 'Expected ad banner mounted');
  assert.equal(appendedMount[0].id, 'sh-optin-ad-banner');

  // Verify soulStore & soulShield preserve shop/essenceGained/itemProcs and reapStage shows bonus labels
  const soulStoreSrc = fs.readFileSync(path.join(ROOT, 'js/core/soulStore.js'), 'utf8');
  assert.ok(soulStoreSrc.includes('target.essenceGained'), 'Expected soulStore to forward essenceGained');
  assert.ok(soulStoreSrc.includes('target.itemProcs'), 'Expected soulStore to forward itemProcs');
  assert.ok(soulStoreSrc.includes('target.shop'), 'Expected soulStore to forward shop');
  const soulShieldSrc = fs.readFileSync(path.join(ROOT, 'js/core/soulShield.js'), 'utf8');
  assert.ok(soulShieldSrc.includes('essenceGained:'), 'Expected soulShield to forward essenceGained');
  const reapStageSrc = fs.readFileSync(path.join(ROOT, 'js/ui/reapStage.js'), 'utf8');
  assert.ok(reapStageSrc.includes("Essence Reaver (+1)"), 'Expected Essence Reaver bonus label on post-reap card');
  assert.ok(reapStageSrc.includes("The Collector (+3)"), 'Expected The Collector bonus label on post-reap card');
  assert.ok(reapStageSrc.includes("Thornmail (+8)"), 'Expected Thornmail bonus label on post-reap card');
});

await test('security: anti-bot/macro server locks, atomic quota & 550ms min gap', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');
  const kv = new MockKV();
  const env = { SOUL_KV: kv };

  const userRecord = {
    username: 'AntiBotUser',
    usernameKey: 'antibotuser',
    discordId: '55443322',
    createdAt: Date.now(),
    achievements: {},
    stats: { dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(Date.now(), 0) },
    shop: { essence: 100, ownedItems: ['essence_reaver'], equippedItems: ['essence_reaver'], itemState: {} },
  };
  await kv.put('user:antibotuser', JSON.stringify(userRecord));
  const rawToken = 'antibot-session-token-987654';
  const tokenHash = await authApi.hashSessionToken(rawToken);
  await kv.put(`session:${tokenHash}`, JSON.stringify({ usernameKey: 'antibotuser', createdAt: Date.now() }));
  const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${rawToken}`;

  // 1. Server-side 550ms min gap blocks rapid-fire macro harvests when CF-Connecting-IP is present
  const firstReap = await soulsKeyApi.onRequestPut({
    request: makeReq('/api/souls/macro1%23euw', {
      method: 'PUT',
      cookie,
      headers: { 'CF-Connecting-IP': '198.51.100.42' },
      body: { riotId: 'Macro1#EUW', region: 'euw', lastRitual: 'lantern' },
    }),
    env,
    params: { key: 'macro1%23euw' },
  });
  assert.equal(firstReap.status, 200);

  const rapidReap = await soulsKeyApi.onRequestPut({
    request: makeReq('/api/souls/macro2%23euw', {
      method: 'PUT',
      cookie,
      headers: { 'CF-Connecting-IP': '198.51.100.42' },
      body: { riotId: 'Macro2#EUW', region: 'euw', lastRitual: 'lantern' },
    }),
    env,
    params: { key: 'macro2%23euw' },
  });
  assert.equal(rapidReap.status, 429, 'Expected rapid-fire macro reap within 550ms to be rejected with 429');

  // 2. Parallel burst of shop sell requests cannot duplicate Mist Essence
  const sellBurst = await Promise.all([
    shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'sell', itemId: 'essence_reaver' } }),
      env,
    }),
    shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'sell', itemId: 'essence_reaver' } }),
      env,
    }),
  ]);
  const statuses = sellBurst.map((r) => r.status).sort();
  assert.equal(statuses[0], 200, 'Expected exactly one concurrent sell to succeed');
  assert.ok(statuses[1] === 400 || statuses[1] === 429, `Expected second concurrent sell rejected (got ${statuses[1]})`);
  const afterSellUser = JSON.parse(await kv.get('user:antibotuser'));
  // 100 initial + 1 base Essence from firstReap + 1 first_sin_sealed + 12 (50% of 25) from single sell = 114
  assert.equal(afterSellUser.shop.essence, 114, 'Expected single 50% refund of 25 (100 + 1 reap + 1 first_sin_sealed + 12 = 114)');
});

await test('Senna secret unlock: 500 Essence non-slot purchase, 2nd-half +1 Essence & Stage 2 +1 Soul encounter', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');
  const kv = new MockKV();
  const env = { SOUL_KV: kv };

  const userRecord = {
    username: 'SennaTester',
    usernameKey: 'sennatester',
    discordId: '77665544',
    createdAt: Date.now(),
    achievements: {},
    stats: { dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(Date.now(), 0) },
    shop: {
      essence: 499,
      ownedItems: ['essence_reaver', 'phantom_dancer', 'ludens_echo'],
      equippedItems: ['essence_reaver', 'phantom_dancer', 'ludens_echo'],
      itemState: {},
      unlockedSenna: false,
    },
  };
  await kv.put('user:sennatester', JSON.stringify(userRecord));
  const rawToken = 'senna-session-token-123456';
  const tokenHash = await authApi.hashSessionToken(rawToken);
  await kv.put(
    `session:${tokenHash}`,
    JSON.stringify({ usernameKey: 'sennatester', createdAt: Date.now() })
  );
  const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${rawToken}`;

  const postShop = async (body) => {
    if (kv._locks) kv._locks.delete('lock:shop:sennatester');
    const res = await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body }),
      env,
    });
    return { status: res.status, data: await res.json() };
  };

  // 1. Fails when Essence < 500
  const tooPoor = await postShop({ action: 'buy_secret', id: 'senna_unlock' });
  assert.equal(tooPoor.status, 400);
  assert.equal(tooPoor.data.error, 'insufficient_essence');

  // 2. While locked, 2nd-half reap awards only +1 base Essence & Stage 2 never picks Senna
  const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
  const origRandom = Math.random;
  try {
    await kv.put(`rate:hour:${hourBucket}:acct:sennatester`, '7');
    Math.random = () => 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:sennatester');
    const lockedReap = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/sennalocked1%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'SennaLocked1#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'sennalocked1%23euw' },
      })
    ).json();
    assert.equal(lockedReap.ok, true);
    assert.equal(lockedReap.essenceGained, 1, 'Expected +1 base Essence only while Senna is locked');
    assert.ok(!lockedReap.itemProcs.includes('senna_absolution'));

    // Stage 2 rolls with Senna locked never produce sennaAbsolution
    for (const r2 of [0.01, 0.4, 0.7, 0.99]) {
      let i = 0;
      const seq = [0.001, r2, 0.99]; // stage1 hit, stage2 roll, kindred miss
      Math.random = () => seq[i++] ?? 0.99;
      await kv.put(`rate:hour:${hourBucket}:acct:sennatester`, '0');
      if (kv._locks) kv._locks.delete('gap:reap:acct:sennatester');
      const res = await (
        await soulsKeyApi.onRequestPut({
          request: makeReq(`/api/souls/sennalock${Math.floor(r2 * 100)}%23euw`, {
            method: 'PUT',
            cookie,
            body: { riotId: `SennaLock${Math.floor(r2 * 100)}#EUW`, region: 'euw', lastRitual: 'lantern' },
          }),
          env,
          params: { key: `sennalock${Math.floor(r2 * 100)}%23euw` },
        })
      ).json();
      assert.equal(Boolean(res.sennaAbsolution), false, `Senna must not appear when locked (r2=${r2})`);
    }

    // 3. Purchase Senna at exactly 500 Essence (now 500 + 4 from above? set explicitly to 500)
    const u500 = JSON.parse(await kv.get('user:sennatester'));
    u500.shop.essence = 500;
    await kv.put('user:sennatester', JSON.stringify(u500));

    const buyRes = await postShop({ action: 'buy_secret', id: 'senna_unlock' });
    assert.equal(buyRes.status, 200, 'Expected Senna 500 Essence purchase to succeed even with 3 full slots');
    assert.equal(buyRes.data.unlockedSenna, true);
    assert.equal(buyRes.data.shop.unlockedSenna, true);
    assert.equal(buyRes.data.shop.essence, 2, 'Expected +2 Silver Mist Essence from sentinel_redeemer');
    assert.equal(buyRes.data.shop.equippedItems.length, 3, 'Senna must NOT consume an item slot');
    assert.equal(buyRes.data.shop.ownedItems.length, 3, 'Senna must NOT enter ownedItems');
    assert.ok(
      Array.isArray(buyRes.data.unlockedAchievements) && buyRes.data.unlockedAchievements.includes('sentinel_redeemer'),
      'Expected buy_secret to return unlockedAchievements with sentinel_redeemer'
    );
    const savedSennaUser = JSON.parse(await kv.get('user:sennatester'));
    assert.ok(
      savedSennaUser && savedSennaUser.achievements && savedSennaUser.achievements.sentinel_redeemer > 0,
      'Expected sentinel_redeemer achievement persisted on user record'
    );

    // Repeat purchase rejected with 409; selling rejected with 400
    assert.equal((await postShop({ action: 'buy_secret', id: 'senna_unlock' })).status, 409);
    assert.equal((await postShop({ action: 'sell', itemId: 'senna_unlock' })).status, 400);

    // 4. First-half quota (priorAttempts = 6 < 7) -> +1 base Essence only
    await kv.put(`rate:hour:${hourBucket}:acct:sennatester`, '6');
    Math.random = () => 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:sennatester');
    const firstHalf = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/sennafh%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'SennaFH#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'sennafh%23euw' },
      })
    ).json();
    assert.equal(firstHalf.essenceGained, 1, 'Expected +1 base Essence on first half (priorAttempts=6)');
    assert.ok(!firstHalf.itemProcs.includes('senna_absolution'));

    // 5. Second-half quota (priorAttempts = 7 >= 7) -> +1 base + 1 Senna = 2 Essence
    await kv.put(`rate:hour:${hourBucket}:acct:sennatester`, '7');
    Math.random = () => 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:sennatester');
    const secondHalf = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/sennash%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'SennaSH#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'sennash%23euw' },
      })
    ).json();
    assert.equal(secondHalf.essenceGained, 2, 'Expected 1 base + 1 Senna Essence on second half (priorAttempts=7)');
    assert.ok(secondHalf.itemProcs.includes('senna_absolution'));

    // 6. Second-half + The Collector stacking on last 2 quota reaps (remainingBeforeReap = 2) -> 1 + 1 + 3 = 5 Essence
    const uCol = JSON.parse(await kv.get('user:sennatester'));
    uCol.shop.ownedItems = ['the_collector'];
    uCol.shop.equippedItems = ['the_collector'];
    await kv.put('user:sennatester', JSON.stringify(uCol));
    const colPrior = Math.max(Math.floor(secondHalf.hourly.limit / 2), secondHalf.hourly.limit - 2);
    await kv.put(`rate:hour:${hourBucket}:acct:sennatester`, String(colPrior));
    Math.random = () => 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:sennatester');
    const stacked = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/sennastack%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'SennaStack#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'sennastack%23euw' },
      })
    ).json();
    assert.equal(stacked.essenceGained, 5, `Expected 1 base + 1 Senna + 3 Collector = 5 Essence (got ${stacked.essenceGained}, procs=${JSON.stringify(stacked.itemProcs)}, hourly=${JSON.stringify(stacked.hourly)})`);
    assert.ok(stacked.itemProcs.includes('senna_absolution'));
    assert.ok(stacked.itemProcs.includes('the_collector'));

    // 7. Stage 2 rare encounter eligible when unlocked (roll 0.95 hits 4th slice: senna) -> +1 Bonus Soul (total 2)
    await kv.put(`rate:hour:${hourBucket}:acct:sennatester`, '0');
    let seqIdx = 0;
    const encSeq = [0.001, 0.95, 0.99]; // stage1 hit, stage2 hits senna, kindred miss
    Math.random = () => encSeq[seqIdx++] ?? 0.99;
    if (kv._locks) kv._locks.delete('gap:reap:acct:sennatester');
    const encRes = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/sennaenc%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'SennaEnc#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'sennaenc%23euw' },
      })
    ).json();
    assert.equal(encRes.sennaAbsolution, true, 'Expected Stage 2 Senna Absolution encounter');
    assert.equal(encRes.bonusSouls, 2, 'Expected 1 base + 1 Senna bonus soul');
    assert.equal(encRes.record.lastRitual, 'senna_absolution');
    assert.equal(encRes.stats.sennaWitnessed, true);
    assert.equal(encRes.bonuses.compendium.senna, true);
  } finally {
    Math.random = origRandom;
  }
});

await test('Daily streak +5 Mist Essence bonus (first daily reap only, zero extra DB writes)', async () => {
  const authApi = await importFn('functions/api/auth.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');
  const kv = new MockKV();
  const env = { SOUL_KV: kv };

  let kvWrites = 0;
  const origPut = kv.put.bind(kv);
  kv.put = async (...args) => {
    kvWrites += 1;
    return origPut(...args);
  };

  await origPut('user:streaker', JSON.stringify({
    username: 'Streaker',
    usernameKey: 'streaker',
    discordId: '44556677',
    createdAt: Date.now(),
    achievements: {},
    stats: {},
    shop: { essence: 10, ownedItems: [], equippedItems: [], itemState: {} },
  }));
  const rawToken = 'streak-session-token-112233';
  const tokenHash = await authApi.hashSessionToken(rawToken);
  await origPut(`session:${tokenHash}`, JSON.stringify({ usernameKey: 'streaker', createdAt: Date.now() }));
  const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${rawToken}`;

  const origRandom = Math.random;
  const origNow = Date.now;
  try {
    Math.random = () => 0.99;
    const day1 = Date.UTC(2026, 11, 25, 12, 0, 0);
    Date.now = () => day1;

    // 1. First reap of day 1 -> streak incremented, +5 bonus Essence (1 + 5 = 6)
    kvWrites = 0;
    const r1 = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/streak1%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'Streak1#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'streak1%23euw' },
      })
    ).json();
    const writesOnStreakReap = kvWrites;
    assert.equal(r1.ok, true);
    assert.equal(r1.streak.incremented, true);
    assert.equal(r1.streak.count, 1);
    assert.equal(r1.essenceGained, 6, 'Expected 1 base + 5 daily streak Essence');
    assert.ok(r1.itemProcs.includes('daily_streak'));
    assert.equal(r1.shop.essence, 17, 'Expected 10 + 6 (reap+streak) + 1 (first_sin_sealed)');

    // 2. Second reap same UTC day -> no streak bonus (+1 base only), identical DB write count
    if (kv._locks) kv._locks.delete('gap:reap:acct:streaker');
    kvWrites = 0;
    const r2 = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/streak2%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'Streak2#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'streak2%23euw' },
      })
    ).json();
    const writesOnNormalReap = kvWrites;
    assert.equal(r2.ok, true);
    assert.equal(r2.streak.incremented, false);
    assert.equal(r2.essenceGained, 1, 'Expected +1 base Essence only on 2nd reap of same day');
    assert.ok(!r2.itemProcs.includes('daily_streak'));
    assert.equal(r2.shop.essence, 18);
    assert.equal(writesOnStreakReap, writesOnNormalReap, 'Daily streak +5 bonus must add zero extra DB writes');

    // 3. Next UTC day -> streak increments to 2 and grants +5 Essence again
    Date.now = () => day1 + 24 * 60 * 60 * 1000;
    if (kv._locks) kv._locks.delete('gap:reap:acct:streaker');
    const r3 = await (
      await soulsKeyApi.onRequestPut({
        request: makeReq('/api/souls/streak3%23euw', {
          method: 'PUT',
          cookie,
          body: { riotId: 'Streak3#EUW', region: 'euw', lastRitual: 'lantern' },
        }),
        env,
        params: { key: 'streak3%23euw' },
      })
    ).json();
    assert.equal(r3.ok, true);
    assert.equal(r3.streak.incremented, true);
    assert.equal(r3.streak.count, 2);
    assert.equal(r3.essenceGained, 6, 'Expected 1 base + 5 daily streak Essence on next UTC day');
    assert.ok(r3.itemProcs.includes('daily_streak'));
    assert.equal(r3.shop.essence, 24);
  } finally {
    Math.random = origRandom;
    Date.now = origNow;
  }
});

await test('Retroactive Mist Essence backfill: existing unlocked achievements & binds rewarded exactly once', async () => {
  const shopMod = await importFn('functions/api/shop.js');
  const kv = new MockKV();
  const env = { SOUL_KV: kv };
  const { cookie } = await signInWithDiscord(env, { id: '778899001122334455', username: 'LegacyWarden', avatar: null });

  // Simulate a pre-v2.6.0 user with 4 unlocked achievements (Bronze+Silver+Gold+Mythic = 1+2+3+5 = 11)
  // and unrewarded Discord + Riot binds (5+5 = 10) -> total +21 Mist Essence
  const legacyUser = JSON.parse(await kv.get('user:legacywarden'));
  legacyUser.achievements = {
    first_sin_sealed: 1700000000001,
    iron_revenant: 1700000000002,
    relentless_harvester: 1700000000003,
    harbinger_0333: 1700000000004,
  };
  legacyUser.rewardedAchievements = [];
  legacyUser.discordBindRewarded = false;
  legacyUser.riotVerified = true;
  legacyUser.riotBindRewarded = false;
  legacyUser.shop = { essence: 10, ownedItems: [], equippedItems: [], itemState: {} };
  await kv.put('user:legacywarden', JSON.stringify(legacyUser));

  const first = await (await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie }), env })).json();
  assert.equal(first.authenticated, true);
  assert.equal(first.user.shop.essence, 31, 'Expected 10 + 11 (achievements) + 10 (Discord+Riot) = 31 Essence');

  // Second call must be strictly idempotent (zero double-payout)
  const second = await (await authApi.onRequestGet({ request: makeReq('/api/auth', { cookie }), env })).json();
  assert.equal(second.user.shop.essence, 31, 'Expected zero double-payout on repeated GET /api/auth');

  // GET /api/shop must also stay idempotent at 31
  const shopAfter = await (await shopMod.onRequestGet({ request: makeReq('/api/shop', { cookie }), env })).json();
  assert.equal(shopAfter.shop.essence, 31, 'Expected zero double-payout on GET /api/shop');
  assert.equal(first.retroactiveEssenceGained, 21, 'Expected first sync to report retroactiveEssenceGained=21');
  assert.equal(second.retroactiveEssenceGained, 0, 'Expected reload sync to report retroactiveEssenceGained=0 (no particles)');
});

await test('v2.7.0: Shop sort order, Slot 4 (50 reaps), 8 new items, buffs, Zhonya relic & Upgrades tab', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsApi = await importFn('functions/api/souls.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');
  const kv = new MockKV();
  const env = { SOUL_KV: kv };

  // 1. Verify ascending price sort order in both _shared.js and js/core/data.js
  assert.equal(sharedApi.SHOP_ITEMS.length, 20, 'Expected 20 items in _shared.js');
  for (let i = 1; i < sharedApi.SHOP_ITEMS.length; i++) {
    assert.ok(
      sharedApi.SHOP_ITEMS[i].cost >= sharedApi.SHOP_ITEMS[i - 1].cost,
      `Expected ascending price order: ${sharedApi.SHOP_ITEMS[i - 1].id}(${sharedApi.SHOP_ITEMS[i - 1].cost}) <= ${sharedApi.SHOP_ITEMS[i].id}(${sharedApi.SHOP_ITEMS[i].cost})`
    );
  }
  const { ns: feNs } = createFrontendEnv();
  assert.equal(feNs.SHOP_ITEMS.length, 20, 'Expected 20 items in data.js');
  for (let i = 0; i < sharedApi.SHOP_ITEMS.length; i++) {
    assert.equal(feNs.SHOP_ITEMS[i].id, sharedApi.SHOP_ITEMS[i].id, `Sync mismatch at index ${i}`);
    assert.equal(feNs.SHOP_ITEMS[i].cost, sharedApi.SHOP_ITEMS[i].cost, `Cost mismatch for ${feNs.SHOP_ITEMS[i].id}`);
  }
  assert.equal(sharedApi.SHOP_ITEM_MAP.get('cull').cost, 10);
  assert.equal(sharedApi.SHOP_ITEM_MAP.get('essence_reaver').cost, 25);
  assert.equal(sharedApi.SHOP_ITEM_MAP.get('phantom_dancer').cost, 25);
  assert.equal(sharedApi.SHOP_ITEM_MAP.get('ludens_echo').cost, 30);
  assert.equal(sharedApi.SHOP_ITEM_MAP.get('zhonyas_hourglass').cost, 150);

  const dayKey = sharedApi.getHarvestDayKey(Date.now(), 0);
  const setupUser = async (name, overrides = {}) => {
    const key = name.toLowerCase();
    const rec = {
      username: name,
      usernameKey: key,
      discordId: String(Math.floor(Math.random() * 1e9) + 100000),
      createdAt: Date.now(),
      achievements: { first_sin_sealed: Date.now() },
      rewardedAchievements: ['first_sin_sealed'],
      discordBindRewarded: true,
      stats: { lifetimeSouls: 10, dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(Date.now(), 0) },
      shop: { essence: 2000, ownedItems: [], equippedItems: [], itemState: {} },
      ...overrides,
    };
    await kv.put(`user:${key}`, JSON.stringify(rec));
    const tok = `tok-${key}-${Date.now()}-${Math.random()}`;
    const hash = await authApi.hashSessionToken(tok);
    await kv.put(`session:${hash}`, JSON.stringify({ usernameKey: key, createdAt: Date.now() }));
    return { key, cookie: `${authApi.HOST_SESSION_COOKIE_NAME}=${tok}` };
  };

  const postShop = async (key, cookie, body) => {
    if (kv._locks) kv._locks.delete(`lock:shop:${key}`);
    const res = await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body }),
      env,
    });
    return { status: res.status, data: await res.json() };
  };

  const doReap = async (key, cookie, target, ritual = 'lantern') => {
    if (kv._locks) kv._locks.delete(`gap:reap:acct:${key}`);
    const enc = encodeURIComponent(target.toLowerCase());
    const res = await soulsKeyApi.onRequestPut({
      request: makeReq(`/api/souls/${enc}`, {
        method: 'PUT',
        cookie,
        body: { riotId: target, region: 'euw', lastRitual: ritual },
      }),
      env,
      params: { key: enc },
    });
    return { status: res.status, data: await res.json() };
  };

  const origRandom = Math.random;
  const origNow = Date.now;
  try {
    // 2. Slot 4 locked at 49 reaps, unlocked at 50 reaps; Zhonya's uses dedicated Relic Slot
    const s4 = await setupUser('SlotFourTester', {
      stats: { lifetimeSouls: 49, dailyStreak: 1, lastStreakDayKey: dayKey },
      shop: { essence: 2000, ownedItems: ['cull', 'essence_reaver', 'phantom_dancer'], equippedItems: ['cull', 'essence_reaver', 'phantom_dancer'], itemState: {} },
    });
    assert.equal((await postShop(s4.key, s4.cookie, { action: 'buy', itemId: 'ludens_echo' })).data.error, 'slots_full');
    assert.equal((await postShop(s4.key, s4.cookie, { action: 'buy', itemId: 'ludens_echo', slotIndex: 3 })).data.error, 'slot_locked');
    // Buy Zhonya's even though all 3 active slots are full!
    const zBuy = await postShop(s4.key, s4.cookie, { action: 'buy', itemId: 'zhonyas_hourglass' });
    assert.equal(zBuy.status, 200, "Zhonya's should buy cleanly into Relic slot when active slots are full");
    assert.equal(zBuy.data.isRelic, true);
    assert.equal(zBuy.data.shop.equippedItems.length, 3, "Zhonya's must NOT consume an active slot");
    assert.equal(zBuy.data.shop.itemState.zhonyaCharges, 3);
    // Unlock Slot 4 at 50 lifetimeSouls
    const u4 = JSON.parse(await kv.get(`user:${s4.key}`));
    u4.stats.lifetimeSouls = 50;
    await kv.put(`user:${s4.key}`, JSON.stringify(u4));
    const buy4 = await postShop(s4.key, s4.cookie, { action: 'buy', itemId: 'ludens_echo' });
    assert.equal(buy4.status, 200, 'Slot 4 must unlock at 50 reaps');
    assert.equal(buy4.data.maxEquipped, 4);
    assert.equal(buy4.data.shop.equippedItems.length, 4);
    assert.equal((await postShop(s4.key, s4.cookie, { action: 'buy', itemId: 'thornmail' })).data.error, 'slots_full');

    // 3. Cull 5/15 payouts & 1x/account lock even after selling and rebuying
    const cullU = await setupUser('CullTester');
    assert.equal((await postShop(cullU.key, cullU.cookie, { action: 'buy', itemId: 'cull' })).status, 200);
    Math.random = () => 0.99;
    let cullHour = Math.floor(Date.now() / 3600000);
    const cullEss = [];
    for (let i = 1; i <= 15; i++) {
      await kv.put(`rate:hour:${cullHour}:acct:${cullU.key}`, '0');
      const r = await doReap(cullU.key, cullU.cookie, `CullV${i}#EUW`, 'lantern');
      cullEss.push(r.data.essenceGained);
    }
    assert.equal(cullEss[4], 2, 'Cull #5 should grant +1 bonus (total 2)');
    assert.equal(cullEss[9], 2, 'Cull #10 should grant +1 bonus (total 2)');
    assert.equal(cullEss[14], 11, 'Cull #15 should grant +10 bonus (total 11)');
    const cullSell = await postShop(cullU.key, cullU.cookie, { action: 'sell', itemId: 'cull' });
    assert.equal(cullSell.data.refund, 5);
    assert.equal(cullSell.data.shop.itemState.cullClaimed, true);
    await postShop(cullU.key, cullU.cookie, { action: 'buy', itemId: 'cull' });
    await kv.put(`rate:hour:${cullHour}:acct:${cullU.key}`, '0');
    const afterRetire = await doReap(cullU.key, cullU.cookie, 'CullRetired#EUW', 'lantern');
    assert.equal(afterRetire.data.essenceGained, 1, 'Cull #16 should grant base 1 Ess and keep counting');
    let cull20Ess = 0;
    for (let i = 17; i <= 20; i++) {
      const r = await doReap(cullU.key, cullU.cookie, `CullV${i}#EUW`, 'lantern');
      cull20Ess = r.data.essenceGained;
    }
    assert.equal(cull20Ess, 2, 'Cull #20 should still grant +1 step bonus (total 2), never re-triggering +10 cashout');

    // 4. Phantom Dancer 25% faster Wisp respawn (x0.75)
    const pdSrc = fs.readFileSync(path.join(ROOT, 'js/ui/wisps.js'), 'utf8');
    assert.ok(pdSrc.includes('base * 0.75'), 'Expected Phantom Dancer x0.75 respawn multiplier in wisps.js');

    // 5. Luden's Echo 50% proc + Frozen Heart (+1 catch, +5 Ess, +1.5% rare buff consumed next harvest)
    const fhU = await setupUser('FrozenTester', {
      shop: { essence: 500, ownedItems: ['ludens_echo', 'frozen_heart'], equippedItems: ['ludens_echo', 'frozen_heart'], itemState: {} },
    });
    const clearWisp = async () => {
      await kv.delete(`ratelimit:wisp:acct:${fhU.key}`);
      if (kv._locks) kv._locks.delete(`lock:wisp:acct:${fhU.key}`);
    };
    // catch_wisp stores up to 3 when Frozen Heart is equipped (4 total)
    for (let c = 1; c <= 3; c++) {
      const cw = await (await soulsApi.onRequestPost({
        request: makeReq('/api/souls', { method: 'POST', cookie: fhU.cookie, body: { action: 'catch_wisp' } }),
        env,
      })).json();
      assert.equal(cw.wispCount, c, `Frozen Heart catch_wisp should store ${c}/4`);
    }
    // Single unified 50% roll: 0.45 (< 0.50) gives +1 base + 2 Luden's = +3 (+5 Frozen Heart = 8 total)
    await clearWisp();
    Math.random = () => 0.45;
    const wHit = await (await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie: fhU.cookie, body: { action: 'claim_wisp' } }),
      env,
    })).json();
    assert.equal(wHit.wispBaseEssence, 1, 'Base 50% Wisp Essence should hit at roll 0.45');
    assert.equal(wHit.ludensEssenceGained, 2, "Luden's should upgrade the +1 drop to +3 at roll 0.45");
    assert.equal(wHit.frozenHeartEssenceGained, 3, 'Frozen Heart should grant +3 Ess on Wisp trial');
    assert.equal(wHit.essenceGained, 6);
    assert.equal(wHit.frozenHeartRareBuff, true);
    // Next harvest consumes frozenHeartRareBuff without flashing proc when no champion is encountered
    const fhReap = await doReap(fhU.key, fhU.cookie, 'FHBuff#EUW', 'lantern');
    assert.ok(!fhReap.data.itemProcs.includes('frozen_heart_rare'));
    assert.equal(fhReap.data.shop.itemState.frozenHeartRareBuff, false);
    // Single unified 50% roll: 0.55 (>= 0.50) misses BOTH base and Luden's (only +5 Frozen Heart)
    await clearWisp();
    Math.random = () => 0.55;
    const wMiss = await (await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie: fhU.cookie, body: { action: 'claim_wisp' } }),
      env,
    })).json();
    assert.equal(wMiss.wispBaseEssence, 0, 'Base 50% Wisp Essence should miss at roll 0.55');
    assert.equal(wMiss.ludensEssenceGained, 0, "Luden's must not proc separately when the 50% roll misses");
    assert.equal(wMiss.essenceGained, 3, 'Only Frozen Heart +3 Ess should be awarded on miss');

    // 6. Shadowflame (+3% Twin, 2x cap, +2 Ess on Realm of Death during Surge 18:00-00:00 UTC)
    const surgeTs = Date.UTC(2026, 11, 25, 21, 0, 0);
    const sfU = await setupUser('ShadowTester', {
      stats: { lifetimeSouls: 10, dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(surgeTs, 0) },
      shop: { essence: 500, ownedItems: ['shadowflame', 'infinity_edge'], equippedItems: ['shadowflame', 'infinity_edge'], itemState: {} },
    });
    Date.now = () => surgeTs;
    Math.random = () => 0.99;
    const sfSurge = await doReap(sfU.key, sfU.cookie, 'SFSurge#EUW', 'realm_of_death');
    assert.equal(sfSurge.data.essenceGained, 3, 'Shadowflame Surge Realm should grant 1+2=3 Ess');
    assert.ok(sfSurge.data.itemProcs.includes('shadowflame_surge'));
    // Double roll 0.095 (< 0.07 IE + 0.03 SF = 0.10) triggers Shadowflame 2x capped at 2x
    let sfi = 0;
    Math.random = () => [0.99, 0.99, 0.095][sfi++] ?? 0.99;
    const sfCrit = await doReap(sfU.key, sfU.cookie, 'SFCrit#EUW', 'lantern');
    assert.equal(sfCrit.data.bonusSouls, 2, 'Shadowflame + IE must cap at 2x souls');
    assert.equal(sfCrit.data.essenceGained, 2, 'Shadowflame + IE must cap at 2x Essence');
    assert.ok(sfCrit.data.itemProcs.includes('shadowflame'));

    // 7. Sunfire Cape (95 Ess, >= 5m claim, strict 10/hr cap across sell/rebuy)
    const baseHourTs = Date.UTC(2026, 11, 25, 14, 0, 0);
    Date.now = () => baseHourTs;
    const scU = await setupUser('SunfireTester');
    assert.equal((await postShop(scU.key, scU.cookie, { action: 'buy', itemId: 'sunfire_cape' })).status, 200);
    assert.equal((await postShop(scU.key, scU.cookie, { action: 'sunfire_claim' })).data.error, 'sunfire_too_early');
    for (let k = 1; k <= 10; k++) {
      Date.now = () => baseHourTs + k * 300000;
      const cl = await postShop(scU.key, scU.cookie, { action: 'sunfire_claim' });
      assert.equal(cl.status, 200, `Sunfire claim #${k} should succeed`);
      assert.equal(cl.data.claimsThisHour, k);
    }
    Date.now = () => baseHourTs + 11 * 300000;
    assert.equal((await postShop(scU.key, scU.cookie, { action: 'sunfire_claim' })).data.error, 'sunfire_hourly_cap');
    // Sell & rebuy in same hour preserves 10/10 cap
    await postShop(scU.key, scU.cookie, { action: 'sell', itemId: 'sunfire_cape' });
    await postShop(scU.key, scU.cookie, { action: 'buy', itemId: 'sunfire_cape' });
    assert.equal((await postShop(scU.key, scU.cookie, { action: 'sunfire_claim' })).data.error, 'sunfire_hourly_cap');

    // 8. Trinity Force: 3 distinct standard rituals -> +4 Ess; repeat resets cycle
    Date.now = () => baseHourTs;
    const tfU = await setupUser('TrinityTester', {
      shop: { essence: 500, ownedItems: ['trinity_force'], equippedItems: ['trinity_force'], itemState: {} },
    });
    Math.random = () => 0.99;
    await doReap(tfU.key, tfU.cookie, 'TF1#EUW', 'lantern');
    const tfRep = await doReap(tfU.key, tfU.cookie, 'TF2#EUW', 'lantern');
    assert.deepEqual(tfRep.data.shop.itemState.trinityHistory, ['lantern'], 'Repeat ritual resets cycle to [current]');
    await doReap(tfU.key, tfU.cookie, 'TF3#EUW', 'shatter');
    const tfProc = await doReap(tfU.key, tfU.cookie, 'TF4#EUW', 'iron_curse');
    assert.equal(tfProc.data.essenceGained, 5, '3 distinct rituals should grant 1+4=5 Ess');
    assert.ok(tfProc.data.itemProcs.includes('trinity_force'));
    assert.deepEqual(tfProc.data.shop.itemState.trinityHistory, []);

    // 9. Hextech Hexplate hourly lock (sell/rebuy cannot reroll) + 4 modes
    const altU = await setupUser('AltTester');
    Math.random = () => 0.3; // picks index 1: essence_surge
    const altBuy = await postShop(altU.key, altU.cookie, { action: 'buy', itemId: 'experimental_hexplate' });
    assert.equal(altBuy.data.shop.itemState.hexplateMode, 'essence_surge');
    await postShop(altU.key, altU.cookie, { action: 'sell', itemId: 'experimental_hexplate' });
    Math.random = () => 0.9; // try to reroll
    const altRebuy = await postShop(altU.key, altU.cookie, { action: 'buy', itemId: 'experimental_hexplate' });
    assert.equal(altRebuy.data.shop.itemState.hexplateMode, 'essence_surge', 'Sell/rebuy must NOT reroll locked mode');
    Math.random = () => 0.99;
    const altR1 = await doReap(altU.key, altU.cookie, 'Alt1#EUW', 'lantern');
    assert.equal(altR1.data.essenceGained, 4, 'Essence Surge should grant 1+3=4 Ess');
    const uAltCharges = JSON.parse(await kv.get(`user:${altU.key}`));
    uAltCharges.shop.itemState.hexplateChargesUsed = 5;
    await kv.put(`user:${altU.key}`, JSON.stringify(uAltCharges));
    const altR6 = await doReap(altU.key, altU.cookie, 'Alt6#EUW', 'lantern');
    assert.equal(altR6.data.essenceGained, 1, '6th harvest after 5 charges should grant only base 1 Ess');

    // 10. Sundered Sky 1st-reap opener (guaranteed 2x capped at 2x, 2nd reap normal)
    const skyU = await setupUser('SkyTester', {
      shop: { essence: 500, ownedItems: ['sundered_sky', 'infinity_edge'], equippedItems: ['sundered_sky', 'infinity_edge'], itemState: {} },
    });
    Math.random = () => 0.99;
    const sky1 = await doReap(skyU.key, skyU.cookie, 'Sky1#EUW', 'lantern');
    assert.equal(sky1.data.sunderedSkyProc, true);
    assert.equal(sky1.data.bonusSouls, 2, 'Sundered Sky opener must guarantee 2x souls (capped at 2x)');
    assert.equal(sky1.data.essenceGained, 2, 'Sundered Sky opener must guarantee 2x Essence (capped at 2x)');
    const sky2 = await doReap(skyU.key, skyU.cookie, 'Sky2#EUW', 'lantern');
    assert.equal(sky2.data.sunderedSkyProc, false);
    assert.equal(sky2.data.bonusSouls, 1);

    // 11. Zhonya's Hourglass 3-day streak protection & 3-day recharge cooldown
    const zShop = sharedApi.normalizeShopState({
      essence: 0,
      ownedItems: ['zhonyas_hourglass'],
      equippedItems: [],
      itemState: { zhonyaCharges: 3, zhonyaRechargeAt: 0, zhonyaConsecutiveDays: 0 },
    });
    const prevStats = { dailyStreak: 12, bestDailyStreak: 12, lastStreakDayKey: '2026-12-20' };
    // Miss 3 UTC days (21, 22, 23), reap on 24th -> streak protected to 13, charges -> 0, enters 3d recharge
    const d24 = Date.UTC(2026, 11, 24, 12, 0, 0);
    const zRes = sharedApi.computeNextDailyStreak(prevStats, d24, zShop);
    assert.equal(zRes.zhonyaProtected, true);
    assert.equal(zRes.count, 13);
    assert.equal(zRes.nextItemState.zhonyaCharges, 0);
    assert.ok(zRes.nextItemState.zhonyaRechargeAt > d24);
    // Recharge after 3 consecutive daily harvests
    const zShopCd = sharedApi.normalizeShopState({ ...zShop, itemState: zRes.nextItemState });
    let stC = { dailyStreak: 13, bestDailyStreak: 13, lastStreakDayKey: '2026-12-24' };
    let zCur = zShopCd;
    for (let day = 25; day <= 27; day++) {
      const r = sharedApi.computeNextDailyStreak(stC, Date.UTC(2026, 11, day, 12, 0, 0), zCur);
      stC = { dailyStreak: r.count, bestDailyStreak: r.bestCount, lastStreakDayKey: r.lastDayKey };
      zCur = sharedApi.normalizeShopState({ ...zCur, itemState: r.nextItemState });
    }
    assert.equal(zCur.itemState.zhonyaCharges, 3, "Zhonya's should recharge after 3 consecutive daily harvests");
    assert.equal(zCur.itemState.zhonyaRechargeAt, 0);

    // 12. Permanent Upgrades tab: verify soul_sense removed, purchase all 5 upgrades, verify caps & cosmetics
    const upgU = await setupUser('UpgradeTester', {
      shop: { essence: 3000, ownedItems: [], equippedItems: [], itemState: {} },
    });
    assert.equal(sharedApi.SHOP_ITEM_MAP.get('sunfire_cape').name, 'Sunfire Aegis');
    assert.equal(sharedApi.SHOP_ITEM_MAP.get('experimental_hexplate').name, 'Experimental Hexplate');
    assert.equal(sharedApi.SHOP_UPGRADES.length, 5, 'Expected 5 permanent upgrades after removing Soul Sense');
    assert.equal((await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'soul_sense' })).data.error, 'invalid_upgrade');
    assert.equal((await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'lantern_capacity' })).status, 200);
    const lc2 = await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'lantern_capacity' });
    assert.equal(lc2.data.hourlyLimit, 16, '2 tiers of Lantern Capacity should grant 14+2=16 hourly limit');
    assert.equal((await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'lantern_capacity' })).data.error, 'upgrade_maxed');
    assert.equal((await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'wisp_magnet' })).status, 200);
    assert.equal((await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'mist_mastery' })).status, 200);
    assert.equal((await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'twin_echo' })).status, 200);
    const cos1 = await postShop(upgU.key, upgU.cookie, { action: 'upgrade', upgradeId: 'sanctum_cosmetics' });
    assert.equal(cos1.data.upgrades.activeCosmeticBorder, 'obsidian_mist');
    const selLocked = await postShop(upgU.key, upgU.cookie, { action: 'select_cosmetic', borderId: 'crimson_ward' });
    assert.equal(selLocked.status, 403);
    const selOk = await postShop(upgU.key, upgU.cookie, { action: 'select_cosmetic', borderId: 'none' });
    assert.equal(selOk.status, 200);
    assert.equal(selOk.data.upgrades.activeCosmeticBorder, 'none');

    // 13. Hextech Hexplate omen_pulse only emits hexplate_omen when a champion is encountered
    const omenU = await setupUser('OmenTester', {
      shop: {
        essence: 500,
        ownedItems: ['experimental_hexplate'],
        equippedItems: ['experimental_hexplate'],
        itemState: { hexplateHour: Math.floor(Date.now() / 3600000), hexplateMode: 'omen_pulse', hexplateChargesUsed: 0 },
      },
    });
    Math.random = () => 0.99;
    const omenReap = await doReap(omenU.key, omenU.cookie, 'Omen1#EUW', 'lantern');
    assert.ok(!omenReap.data.itemProcs.includes('hexplate_omen'), 'omen_pulse must not emit hexplate_omen without an encounter');
    let omenRollIdx = 0;
    Math.random = () => [0.001, 0.99, 0.99][omenRollIdx++] ?? 0.99;
    const omenHit = await doReap(omenU.key, omenU.cookie, 'Omen2#EUW', 'lantern');
    assert.ok(omenHit.data.itemProcs.includes('hexplate_omen'), 'omen_pulse should emit hexplate_omen on champion encounter');

    // 14. Sundered Sky opener still triggers even if Kindred denied attempt #1, and passive only emits on champion encounter
    const skyKindredU = await setupUser('SkyKindredTester', {
      shop: { essence: 500, ownedItems: ['sundered_sky', 'rabadons_deathcap'], equippedItems: ['sundered_sky', 'rabadons_deathcap'], itemState: {} },
    });
    const curHourSky = Math.floor(Date.now() / 3600000);
    await kv.put(`rate:hour:${curHourSky}:acct:${skyKindredU.key}`, '1'); // simulate prior Kindred-consumed attempt
    Math.random = () => 0.99;
    const skyAfterK = await doReap(skyKindredU.key, skyKindredU.cookie, 'SkyAfterK#EUW', 'lantern');
    assert.equal(skyAfterK.data.sunderedSkyProc, true, 'Sundered Sky opener must still trigger if sunderedSkyLastHour !== hourBucket');
    const skyPassive = await doReap(skyKindredU.key, skyKindredU.cookie, 'SkyPassive#EUW', 'lantern');
    assert.equal(skyPassive.data.sunderedSkyProc, false);
    assert.ok(!skyPassive.data.itemProcs.includes('sundered_sky_passive'), 'Non-encounter harvest must not emit sundered_sky_passive');
    let skyRollIdx = 0;
    Math.random = () => [0.001, 0.99, 0.99][skyRollIdx++] ?? 0.99;
    const skyChamp = await doReap(skyKindredU.key, skyKindredU.cookie, 'SkyChamp#EUW', 'lantern');
    assert.ok(skyChamp.data.itemProcs.includes('sundered_sky_passive'), 'Non-opener champion encounter must emit sundered_sky_passive');
    Math.random = () => 0.99;

    // 15. Rabadon's Deathcap emits rabadons_deathcap in bonus quota zone (remainingBeforeReap <= 2)
    await kv.put(`rate:hour:${curHourSky}:acct:${skyKindredU.key}`, '15'); // limit is 16 -> remainingBefore = 1
    const rabReap = await doReap(skyKindredU.key, skyKindredU.cookie, 'RabBonus#EUW', 'lantern');
    assert.ok(rabReap.data.itemProcs.includes('rabadons_deathcap'), "Rabadon's must emit proc when remainingBeforeReap <= 2");
    assert.ok(rabReap.data.itemProcs.includes('rabadons_deathcap_ess'), "Rabadon's must emit +1 Ess proc on last hourly reap");
    assert.ok(rabReap.data.essenceGained >= 2, "Rabadon's last hourly reap must grant at least 1 base + 1 bonus Ess");

    // 16. Zhonya's Hourglass persists updated charges on Wisp direct-soul harvest (handleWispClaim)
    const zWispU = await setupUser('ZhonyaWispTester', {
      stats: { lifetimeSouls: 20, dailyStreak: 5, bestDailyStreak: 5, lastStreakDayKey: '2026-12-20' },
      shop: { essence: 100, ownedItems: ['zhonyas_hourglass'], equippedItems: [], itemState: { zhonyaCharges: 3, zhonyaRechargeAt: 0, zhonyaConsecutiveDays: 0 } },
    });
    Date.now = () => Date.UTC(2026, 11, 22, 12, 0, 0); // missed 1 UTC day (21st)
    const zwHour = Math.floor(Date.now() / 3600000);
    await kv.put(`rate:hour:${zwHour}:acct:${zWispU.key}`, '99'); // force direct_soul mode
    await kv.delete(`ratelimit:wisp:acct:${zWispU.key}`);
    if (kv._locks) kv._locks.delete(`lock:wisp:acct:${zWispU.key}`);
    const zwRes = await (await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie: zWispU.cookie, body: { action: 'claim_wisp' } }),
      env,
    })).json();
    assert.equal(zwRes.mode, 'direct_soul');
    assert.equal(zwRes.zhonyaProtected, true, "Wisp direct-soul should report zhonyaProtected");
    assert.equal(zwRes.shop.itemState.zhonyaCharges, 2, "Wisp direct-soul must persist decremented Zhonya charges");
    const zwStored = JSON.parse(await kv.get(`user:${zWispU.key}`));
    assert.equal(zwStored.shop.itemState.zhonyaCharges, 2, "KV user record must persist decremented Zhonya charges");
  } finally {
    Math.random = origRandom;
    Date.now = origNow;
  }
});

await test('v2.7.0: All 17 shop items animate visibly under the lantern (defer/flush, multi-proc, buy target, offline parity)', () => {
  const { ns } = createFrontendEnv(['js/core/utils.js', 'js/core/data.js', 'js/ui/shop.js']);

  // Build mock altar strip containing all 17 item slots
  const slots = new Map();
  const makeSlot = (id) => {
    const el = {
      id,
      className: 'altar-loadout-slot is-filled',
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
      },
      removeChild(child) {
        const idx = this.children.indexOf(child);
        if (idx >= 0) this.children.splice(idx, 1);
      },
      getAttribute(k) { return k === 'data-altar-item-id' ? id : null; },
    };
    return el;
  };
  for (const item of ns.SHOP_ITEMS) {
    slots.set(item.id, makeSlot(item.id));
  }

  let overlayOpen = false;
  const scheduled = [];
  const origDoc = ns.document;
  const mockAltarStrip = {
    querySelector(sel) {
      const m = sel.match(/data-altar-item-id="([^"]+)"/);
      return m ? slots.get(m[1]) || null : null;
    },
    querySelectorAll() {
      return Array.from(slots.values());
    },
    addEventListener() {},
  };

  // Run inside a dedicated VM so document.querySelector & setTimeout are controlled
  const sandbox = {
    window: null,
    document: {
      hidden: false,
      body: { appendChild: () => {}, classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false } },
      getElementById: (id) => (id === 'altar-loadout-strip' ? mockAltarStrip : null),
      querySelector: (sel) => (sel === '#reap-overlay:not(.hidden)' ? (overlayOpen ? {} : null) : null),
      createElement: (tag) => ({
        tag,
        className: '',
        textContent: '',
        style: {},
        parentNode: null,
        addEventListener: () => {},
      }),
      addEventListener: () => {},
    },
    localStorage: {
      _m: new Map(),
      getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
      setItem(k, v) { this._m.set(k, String(v)); },
      removeItem(k) { this._m.delete(k); },
    },
    console, Date, Math, JSON, Promise, RegExp, Array, Object, Number, String, Boolean, Error, URLSearchParams,
    setTimeout: (fn, ms) => { scheduled.push({ fn, ms }); return scheduled.length; },
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => { return 1; },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const sp of ['js/core/utils.js', 'js/core/data.js', 'js/ui/shop.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, sp), 'utf8'), sandbox, { filename: sp });
  }
  const sNs = sandbox.SoulHarvester;
  const shop = new sNs.ShopController({ profile: null });
  const restarted = [];
  sNs.utils.restartCssAnimation = (el, cls) => {
    restarted.push({ id: el && el.id, cls });
  };

  // 1. Every single one of the 20 shop items must resolve to a valid altar slot with non-empty text
  assert.equal(sNs.SHOP_ITEMS.length, 20);
  const sampleProcByItem = {
    experimental_hexplate: ['hexplate_essence', 'hexplate_soul', 'hexplate_twin', 'hexplate_omen'],
    muramana: ['muramana_stack', 'muramana_transform', 'muramana_charge', 'muramana_essence', 'muramana_twin', 'muramana_encounter'],
    hubris: ['hubris_stack', 'hubris_payout', 'hubris_crit', 'hubris_drop_5', 'hubris_drop_0'],
  };
  for (const item of sNs.SHOP_ITEMS) {
    const procIds = sampleProcByItem[item.id] || [item.id];
    for (const pid of procIds) {
      const info = shop.resolveAltarProc(pid);
      assert.ok(info, `Missing ALTAR_PROC_LABELS entry for proc: ${pid} (item: ${item.id})`);
      assert.equal(info.slotId, item.id, `Proc ${pid} must target altar slot ${item.id}`);
      assert.ok(info.text && info.text.length > 0, `Proc ${pid} text must be non-empty`);
    }
  }

  // 2. Deferral when #reap-overlay is open & flush when returning to altar
  overlayOpen = true;
  shop.triggerItemProcEffects(['shadowflame_surge', 'shadowflame']);
  assert.equal(slots.get('shadowflame').children.length, 0, 'Must defer animation while #reap-overlay is open');
  assert.equal(shop.pendingAltarProcs.length, 2);
  overlayOpen = false;
  shop.flushPendingProcEffects();
  // Execute flush timer (120ms) and staggered second proc timer (420ms)
  const flushTimer = scheduled.find((t) => t.ms === 120);
  assert.ok(flushTimer, 'flushPendingProcEffects must schedule drain timer');
  flushTimer.fn();
  assert.equal(slots.get('shadowflame').children.length, 1, 'First Shadowflame proc fires immediately');
  assert.equal(slots.get('shadowflame').children[0].textContent, '+2 Ess');
  const staggerTimer = scheduled.find((t) => t.ms === 420);
  assert.ok(staggerTimer, 'Same-slot second proc must be staggered by 420ms');
  staggerTimer.fn();
  assert.equal(slots.get('shadowflame').children.length, 2, 'Second Shadowflame proc must also animate');
  assert.equal(slots.get('shadowflame').children[1].textContent, 'Crit!');

  // 3. triggerBuyAnimation targets the specific item slot, NOT last filled (Zhonya's)
  restarted.length = 0;
  shop.triggerBuyAnimation('cull');
  assert.ok(restarted.some((r) => r.id === 'cull' && r.cls === 'shop-buy-pop'), 'Buy animation must target cull slot');
  assert.ok(!restarted.some((r) => r.id === 'zhonyas_hourglass'), 'Buy animation must NOT hit Zhonya slot when buying cull');

  // 4. Sunfire Aegis retains banked timer & hourly claims across same-hour sell/rebuy
  const sfHourBucket = Math.floor(Date.now() / 3600000);
  shop.state = sNs.normalizeShopState({
    essence: 500,
    ownedItems: ['sunfire_cape'],
    equippedItems: ['sunfire_cape'],
    itemState: { sunfireHourBucket: sfHourBucket, sunfireClaimsThisHour: 3, sunfireAccumMs: 0, sunfireLastClaimAt: Date.now() },
  });
  shop.sunfireElapsedSec = 215;
  shop.performAction('sell', 'sunfire_cape');
  assert.equal(shop.state.itemState.sunfireAccumMs, 215000, 'Selling Sunfire Aegis must bank elapsed ms');
  assert.equal(shop.state.itemState.sunfireClaimsThisHour, 3, 'Selling Sunfire Aegis must preserve hourly claims');
  assert.equal(shop.sunfireElapsedSec, 215, 'Client timer must remain banked while sold in same hour');
  shop.sunfireElapsedSec = 0; // simulate page reload
  shop.performAction('buy', 'sunfire_cape');
  assert.equal(shop.sunfireElapsedSec, 215, 'Rebuying Sunfire Aegis in same hour must resume banked seconds');
  assert.equal(shop.state.itemState.sunfireClaimsThisHour, 3, 'Rebuying Sunfire Aegis must retain hourly claims');
  // Every single tickSunfire() persists to localStorage (no 2-3s rollback on refresh) & claims at 300s (05:00)
  shop.sunfireElapsedSec = 298;
  shop.tickSunfire();
  assert.equal(shop.sunfireElapsedSec, 299);
  const savedAfter299 = JSON.parse(sandbox.localStorage.getItem('sh_sunfire_elapsed_sec_v1'));
  assert.equal(savedAfter299.sec, 299, 'tickSunfire must save elapsed seconds on every tick');
  const essBefore300 = shop.state.essence;
  shop.tickSunfire();
  assert.equal(shop.state.essence, essBefore300 + 1, 'Reaching 05:00 (300s) must award +1 Mist Essence');
  assert.equal(shop.state.itemState.sunfireClaimsThisHour, 4);
  assert.equal(shop.sunfireElapsedSec, 0, 'Timer must reset to 00:00 after payout');

  // 5. Offline Frozen Heart buff cleared on Kalista & Kindred
  shop.state = sNs.normalizeShopState({
    essence: 0,
    ownedItems: ['frozen_heart'],
    equippedItems: ['frozen_heart'],
    itemState: { frozenHeartRareBuff: true },
  });
  const kalOff = shop.applyOfflineHarvest({ kalistaSaved: true, isChampion: true });
  assert.ok(kalOff.itemProcs.includes('frozen_heart_rare'));
  assert.equal(shop.state.itemState.frozenHeartRareBuff, false);
  shop.state.itemState.frozenHeartRareBuff = true;
  const kinOff = shop.applyOfflineHarvest({ kindredDenied: true, isChampion: true });
  assert.ok(kinOff.itemProcs.includes('frozen_heart_rare'));
  assert.equal(shop.state.itemState.frozenHeartRareBuff, false);

  // 6. Offline Zhonya's Hourglass streak protection & recharge via data.js
  const zShop = sNs.normalizeShopState({
    essence: 0,
    ownedItems: ['zhonyas_hourglass'],
    equippedItems: [],
    itemState: { zhonyaCharges: 3, zhonyaRechargeAt: 0, zhonyaConsecutiveDays: 0 },
  });
  const zOffline = sNs.computeNextDailyStreak(
    { dailyStreak: 8, bestDailyStreak: 8, lastStreakDayKey: '2026-12-20' },
    Date.UTC(2026, 11, 22, 12, 0, 0),
    zShop
  );
  assert.equal(zOffline.zhonyaProtected, true, 'Offline Zhonya must protect missed streak day');
  assert.equal(zOffline.count, 9);
  assert.equal(zOffline.nextItemState.zhonyaCharges, 2);

  // 7. Offline stack tick labels resolve dynamically
  shop.state = sNs.normalizeShopState({
    essence: 0,
    ownedItems: ['cull', 'essence_reaver', 'seraphs_embrace', 'trinity_force'],
    equippedItems: ['cull', 'essence_reaver', 'seraphs_embrace', 'trinity_force'],
    itemState: { cullCount: 3, essenceReaverCount: 2, seraphsCount: 5, trinityHistory: ['lantern', 'shatter'] },
  });
  assert.equal(shop.resolveAltarProc('cull_stack').text, '3/15');
  assert.equal(shop.resolveAltarProc('essence_reaver_stack').text, '2/3');
  assert.equal(shop.resolveAltarProc('seraphs_stack').text, '5/6');
  assert.equal(shop.resolveAltarProc('trinity_stack').text, '2/3');

  // 8. Every single one of the 17 items shows its core mechanic under the inventory bar
  for (const item of sNs.SHOP_ITEMS) {
    const lbl = shop.getLiveItemProgressLabel(item.id);
    assert.ok(lbl && lbl.length > 0, `Item ${item.id} must have a core mechanic label under inventory`);
    assert.notEqual(lbl, item.shortStat, `Item ${item.id} must not fall back to generic shortStat (${item.shortStat})`);
  }
  assert.equal(shop.getLiveItemProgressLabel('phantom_dancer'), '-25% Wisp');
  assert.equal(shop.getLiveItemProgressLabel('ludens_echo'), '50% +2 Ess');

  // 9. NEW badge & icon shake (.has-new) automatically reappear whenever a new item is added to the catalog
  let badgeHidden = true;
  let btnHasNew = false;
  shop.navNewBadgeEl = { classList: { toggle: (cls, force) => { if (cls === 'hidden') badgeHidden = Boolean(force); } } };
  shop.navBtn = { classList: { toggle: (cls, force) => { if (cls === 'has-new') btnHasNew = Boolean(force); } } };
  shop.backdrop = { classList: { remove: () => {}, add: () => {} } };
  sandbox.localStorage.setItem('sh_shop_seen_v1', '1');
  shop.syncNewBadge();
  assert.equal(badgeHidden, false, 'Legacy seen="1" must show NEW badge for new items');
  assert.equal(btnHasNew, true, 'Legacy seen="1" must enable .has-new shake on Shop icon');
  shop.open();
  assert.equal(badgeHidden, true, 'Opening shop must hide NEW badge for current catalog');
  assert.equal(btnHasNew, false, 'Opening shop must stop .has-new shake on Shop icon');
  sNs.SHOP_ITEMS.push({ id: 'future_test_blade', name: 'Future Blade', cost: 200, accent: '#fff', shortStat: 'Test', description: 'Test' });
  shop.syncNewBadge();
  assert.equal(badgeHidden, false, 'Adding a new item to SHOP_ITEMS must make NEW badge reappear');
  assert.equal(btnHasNew, true, 'Adding a new item to SHOP_ITEMS must restart .has-new shake');
  sNs.SHOP_ITEMS.pop();

  // 10. Shop category filter pills & Named Build Synergies (2+ items per category)
  const validCatIds = new Set(sNs.SHOP_CATEGORIES.map((c) => c.id).filter((id) => id !== 'all'));
  for (const item of sNs.SHOP_ITEMS) {
    const cats = sNs.getShopItemCategories(item.id);
    assert.ok(cats.length >= 1, `Item ${item.id} must have at least 1 category`);
    for (const c of cats) assert.ok(validCatIds.has(c), `Invalid category "${c}" on item ${item.id}`);
  }
  assert.equal(
    sNs.getActiveBuildSynergies({ ownedItems: ['phantom_dancer'], equippedItems: ['phantom_dancer'] }).length,
    0,
    '1 item should not trigger a synergy'
  );
  const wisp2 = sNs.getActiveBuildSynergies({
    ownedItems: ['phantom_dancer', 'ludens_echo'],
    equippedItems: ['phantom_dancer', 'ludens_echo'],
  });
  assert.equal(wisp2[0].name, 'Wisp Stalker');
  assert.equal(wisp2[0].tier, 2);
  const wisp3 = sNs.getActiveBuildSynergies({
    ownedItems: ['phantom_dancer', 'ludens_echo', 'frozen_heart'],
    equippedItems: ['phantom_dancer', 'ludens_echo', 'frozen_heart'],
  });
  assert.equal(wisp3[0].name, 'Wisp Sovereign');
  assert.equal(wisp3[0].tier, 3);
  const hybrid = sNs.getActiveBuildSynergies({
    ownedItems: ['phantom_dancer', 'frozen_heart', 'infinity_edge', 'shadowflame'],
    equippedItems: ['phantom_dancer', 'frozen_heart', 'infinity_edge', 'shadowflame'],
  });
  assert.equal(hybrid.length, 2, 'Should detect both Wisp and Twin synergies');
  assert.ok(hybrid.some((s) => s.name === 'Wisp Stalker'));
  assert.ok(hybrid.some((s) => s.name === 'Twin Reaper'));
  // Category filter renders only matching items in ascending price order
  shop.itemGridEl = { innerHTML: '' };
  shop.filterBarEl = { innerHTML: '' };
  shop.setCategoryFilter('wisps');
  assert.ok(shop.itemGridEl.innerHTML.includes('phantom_dancer'));
  assert.ok(shop.itemGridEl.innerHTML.includes('ludens_echo'));
  assert.ok(shop.itemGridEl.innerHTML.includes('frozen_heart'));
  assert.ok(!shop.itemGridEl.innerHTML.includes('infinity_edge'));
  shop.setCategoryFilter('all');
  void origDoc;
});

await test('v2.7.0 Audit: Zero extra KV writes/keys, full 17-item sell cancellation, Cull mid-progress & Upgrades', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');

  const dayKey = sharedApi.getHarvestDayKey(Date.now(), 0);
  const setupTrackedEnv = async (name, userOverrides = {}) => {
    const kv = new MockKV();
    const putKeys = [];
    const origPut = kv.put.bind(kv);
    kv.put = async (k, v, o) => {
      putKeys.push(k);
      return origPut(k, v, o);
    };
    const env = { SOUL_KV: kv };
    const key = name.toLowerCase();
    const rec = {
      username: name,
      usernameKey: key,
      discordId: String(Math.floor(Math.random() * 1e9) + 200000),
      createdAt: Date.now(),
      achievements: { first_sin_sealed: Date.now() },
      rewardedAchievements: ['first_sin_sealed'],
      discordBindRewarded: true,
      stats: { lifetimeSouls: 60, dailyStreak: 1, lastStreakDayKey: dayKey },
      shop: { essence: 5000, ownedItems: [], equippedItems: [], itemState: {} },
      ...userOverrides,
    };
    await origPut(`user:${key}`, JSON.stringify(rec));
    const tok = `audit-${key}-${Date.now()}-${Math.random()}`;
    const hash = await authApi.hashSessionToken(tok);
    await origPut(`session:${hash}`, JSON.stringify({ usernameKey: key, createdAt: Date.now() }));
    const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${tok}`;
    return { kv, env, key, cookie, putKeys };
  };

  const origRandom = Math.random;
  try {
    Math.random = () => 0.99;

    // 1. Zero extra KV keys & zero extra DB writes on harvest with full build + relic + all 5 upgrades
    const bare = await setupTrackedEnv('BareWarden');
    const full = await setupTrackedEnv('FullWarden', {
      shop: {
        essence: 5000,
        ownedItems: ['cull', 'essence_reaver', 'trinity_force', 'rabadons_deathcap', 'zhonyas_hourglass'],
        equippedItems: ['cull', 'essence_reaver', 'trinity_force', 'rabadons_deathcap'],
        itemState: { zhonyaCharges: 3, zhonyaRechargeAt: 0, zhonyaConsecutiveDays: 0 },
        upgrades: {
          lantern_capacity: 2,
          wisp_magnet: 3,
          mist_mastery: 3,
          twin_echo: 2,
          sanctum_cosmetics: 3,
          activeCosmeticBorder: 'crimson_ward',
        },
      },
      upgrades: {
        lantern_capacity: 2,
        wisp_magnet: 3,
        mist_mastery: 3,
        twin_echo: 2,
        sanctum_cosmetics: 3,
        activeCosmeticBorder: 'crimson_ward',
      },
    });

    bare.putKeys.length = 0;
    full.putKeys.length = 0;
    const bareRes = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/auditbare%23euw', {
        method: 'PUT',
        cookie: bare.cookie,
        body: { riotId: 'AuditBare#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env: bare.env,
      params: { key: 'auditbare%23euw' },
    })).json();
    const fullRes = await (await soulsKeyApi.onRequestPut({
      request: makeReq('/api/souls/auditfull%23euw', {
        method: 'PUT',
        cookie: full.cookie,
        body: { riotId: 'AuditFull#EUW', region: 'euw', lastRitual: 'lantern' },
      }),
      env: full.env,
      params: { key: 'auditfull%23euw' },
    })).json();
    assert.equal(bareRes.ok, true);
    assert.equal(fullRes.ok, true);
    assert.equal(full.putKeys.length, bare.putKeys.length, 'Full build + relic + 5 upgrades must use ZERO extra KV writes');
    const extraKeys = full.putKeys.filter((k) => !/^(soul:|user:|rate:hour:|gap:reap:|daily:|leaderboard:|feed:|reaps:)/.test(k));
    assert.deepEqual(extraKeys, [], 'Must create zero extra KV keys per item or upgrade');

    // 2. grantUserAchievement must preserve upgrades
    const achTest = await sharedApi.grantUserAchievement(
      full.kv,
      JSON.parse(await full.kv.get(`user:${full.key}`)),
      sharedApi.ACHIEVEMENT_IDS.WHISPER_LANTERN,
      Date.now()
    );
    assert.equal(achTest.granted, true);
    assert.equal(achTest.user.upgrades.lantern_capacity, 2, 'grantUserAchievement must preserve upgrades');
    assert.equal(achTest.user.shop.upgrades.sanctum_cosmetics, 3, 'grantUserAchievement must preserve shop.upgrades');
    assert.equal(achTest.user.upgrades.activeCosmeticBorder, 'crimson_ward');

    // 3. Sell cancellation & exact 50% refund for ALL 17 items
    const sellEnv = await setupTrackedEnv('SellAllTester', {
      shop: { essence: 10000, ownedItems: [], equippedItems: [], itemState: {} },
    });
    const postSellShop = async (body) => {
      if (sellEnv.kv._locks) sellEnv.kv._locks.delete(`lock:shop:${sellEnv.key}`);
      const r = await shopApi.onRequestPost({
        request: makeReq('/api/shop', { method: 'POST', cookie: sellEnv.cookie, body }),
        env: sellEnv.env,
      });
      return { status: r.status, data: await r.json() };
    };
    for (const item of sharedApi.SHOP_ITEMS) {
      const b = await postSellShop({ action: 'buy', itemId: item.id });
      assert.equal(b.status, 200, `Should buy ${item.id}`);
      const s = await postSellShop({ action: 'sell', itemId: item.id });
      assert.equal(s.status, 200, `Should sell ${item.id}`);
      assert.equal(s.data.refund, Math.floor(item.cost * 0.5), `Sell refund for ${item.id} must be 50% floored`);
      assert.ok(!s.data.shop.ownedItems.includes(item.id), `${item.id} removed from ownedItems`);
      assert.ok(!s.data.shop.equippedItems.includes(item.id), `${item.id} removed from equippedItems`);
    }

    // 4. Specific sell cancellation checks: Frozen Heart wispCount clamp (3 -> 2) & rare buff clear
    const fhSell = await setupTrackedEnv('FHSellTester', {
      stats: { lifetimeSouls: 20, wispCount: 3, dailyStreak: 1, lastStreakDayKey: dayKey },
      shop: {
        essence: 100,
        ownedItems: ['frozen_heart'],
        equippedItems: ['frozen_heart'],
        itemState: { frozenHeartRareBuff: true },
      },
    });
    const fhSellRes = await (await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie: fhSell.cookie, body: { action: 'sell', itemId: 'frozen_heart' } }),
      env: fhSell.env,
    })).json();
    assert.equal(fhSellRes.shop.itemState.frozenHeartRareBuff, false, 'Selling Frozen Heart must clear rare buff');
    const fhUserAfter = JSON.parse(await fhSell.kv.get(`user:${fhSell.key}`));
    assert.equal(fhUserAfter.stats.wispCount, 2, 'Selling Frozen Heart with wispCount=3 must clamp to 2');

    // 5. Cull mid-progress: selling pauses counting, rebuying resumes from saved cullCount
    const cullMid = await setupTrackedEnv('CullMidTester', {
      shop: { essence: 500, ownedItems: ['cull'], equippedItems: ['cull'], itemState: {} },
    });
    const reapMid = async (target) => {
      if (cullMid.kv._locks) cullMid.kv._locks.delete(`gap:reap:acct:${cullMid.key}`);
      const enc = encodeURIComponent(target.toLowerCase());
      return (await soulsKeyApi.onRequestPut({
        request: makeReq(`/api/souls/${enc}`, {
          method: 'PUT',
          cookie: cullMid.cookie,
          body: { riotId: target, region: 'euw', lastRitual: 'lantern' },
        }),
        env: cullMid.env,
        params: { key: enc },
      })).json();
    };
    await reapMid('CM1#EUW');
    await reapMid('CM2#EUW');
    await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie: cullMid.cookie, body: { action: 'sell', itemId: 'cull' } }),
      env: cullMid.env,
    });
    const whileSold = await reapMid('CM3#EUW');
    assert.equal(whileSold.shop.itemState.cullCount, 2, 'Sold Cull must NOT increment cullCount');
    if (cullMid.kv._locks) cullMid.kv._locks.delete(`lock:shop:${cullMid.key}`);
    await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie: cullMid.cookie, body: { action: 'buy', itemId: 'cull' } }),
      env: cullMid.env,
    });
    const resumed = await reapMid('CM4#EUW');
    assert.equal(resumed.shop.itemState.cullCount, 3, 'Rebought Cull must resume from saved cullCount');

    // 6. Rabadon's sell drops cap by 2; Sunfire sell blocks claim; Zhonya sell stops streak freeze
    const capSell = await setupTrackedEnv('CapSellTester', {
      shop: { essence: 500, ownedItems: ['rabadons_deathcap', 'sunfire_cape', 'zhonyas_hourglass'], equippedItems: ['rabadons_deathcap', 'sunfire_cape'], itemState: { zhonyaCharges: 3 } },
    });
    const capAfter = await (await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie: capSell.cookie, body: { action: 'sell', itemId: 'rabadons_deathcap' } }),
      env: capSell.env,
    })).json();
    assert.equal(capAfter.hourlyLimit, 14, "Selling Rabadon's must drop hourlyLimit back to 14");
    if (capSell.kv._locks) capSell.kv._locks.delete(`lock:shop:${capSell.key}`);
    await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie: capSell.cookie, body: { action: 'sell', itemId: 'sunfire_cape' } }),
      env: capSell.env,
    });
    if (capSell.kv._locks) capSell.kv._locks.delete(`lock:shop:${capSell.key}`);
    const sfDenied = await (await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie: capSell.cookie, body: { action: 'sunfire_claim' } }),
      env: capSell.env,
    })).json();
    assert.equal(sfDenied.error, 'not_equipped', 'Selling Sunfire must cancel sunfire_claim');
    const zSold = sharedApi.computeNextDailyStreak(
      { dailyStreak: 10, bestDailyStreak: 10, lastStreakDayKey: '2026-12-20' },
      Date.UTC(2026, 11, 22, 12, 0, 0),
      sharedApi.normalizeShopState({ essence: 0, ownedItems: [], equippedItems: [], itemState: { zhonyaCharges: 3 } })
    );
    assert.equal(zSold.zhonyaProtected, false, 'Sold Zhonya must NOT protect daily streak');
    assert.equal(zSold.count, 1);

    // 7. Upgrade helper math: mist_mastery, twin_echo, wisp_magnet in wisps.js
    const fullShop = sharedApi.normalizeShopState({
      essence: 0,
      upgrades: { lantern_capacity: 2, wisp_magnet: 3, mist_mastery: 3, twin_echo: 2, sanctum_cosmetics: 3, activeCosmeticBorder: 'crimson_ward' },
    });
    assert.equal(sharedApi.getShopHourlyBonus(fullShop), 2);
    assert.equal(sharedApi.getUpgradeRareBonus(fullShop), 0.003);
    assert.equal(sharedApi.getUpgradeTwinChance(fullShop), 0.01);
    assert.equal(sharedApi.getActiveCosmeticBorder(fullShop), 'crimson_ward');
    const wispSrc = fs.readFileSync(path.join(ROOT, 'js/ui/wisps.js'), 'utf8');
    assert.ok(wispSrc.includes("getUpgradeTier('wisp_magnet') * 2000"), 'wisps.js must extend lifetime by +2s per wisp_magnet tier');

    // 8. Server Sunfire Aegis sell/rebuy retains banked minutes & resumes timer without counting unequipped time
    const origDateNow = Date.now;
    try {
      const t0 = Date.UTC(2026, 11, 25, 16, 0, 0);
      Date.now = () => t0;
      const sfResume = await setupTrackedEnv('SFResumeTester', {
        shop: { essence: 500, ownedItems: [], equippedItems: [], itemState: {} },
      });
      const callSf = async (body) => {
        if (sfResume.kv._locks) sfResume.kv._locks.delete(`lock:shop:${sfResume.key}`);
        return (await shopApi.onRequestPost({
          request: makeReq('/api/shop', { method: 'POST', cookie: sfResume.cookie, body }),
          env: sfResume.env,
        })).json();
      };
      await callSf({ action: 'buy', itemId: 'sunfire_cape' });
      Date.now = () => t0 + 215 * 1000;
      const soldSf = await callSf({ action: 'sell', itemId: 'sunfire_cape', sunfireElapsedSec: 215 });
      assert.equal(soldSf.shop.itemState.sunfireAccumMs, 215000, 'Server must bank 215s on sell');
      // Wait 120s while unequipped -> must NOT count toward timer
      Date.now = () => t0 + 335 * 1000;
      const reboughtSf = await callSf({ action: 'buy', itemId: 'sunfire_cape' });
      assert.equal(reboughtSf.shop.itemState.sunfireAccumMs, 215000, 'Rebuy must preserve 215s banked');
      // 5s after rebuy (220s active total) -> still too early
      Date.now = () => t0 + 340 * 1000;
      const earlySf = await callSf({ action: 'sunfire_claim' });
      assert.equal(earlySf.error, 'sunfire_too_early');
      // 85s after rebuy (215 + 85 = 300s active total) -> claim succeeds & resets accumMs
      Date.now = () => t0 + 420 * 1000;
      const okSf = await callSf({ action: 'sunfire_claim' });
      assert.equal(okSf.claimsThisHour, 1);
      assert.equal(okSf.shop.itemState.sunfireAccumMs, 0);
      // Legacy equipped record with sunfireLastClaimAt === 0 must not be permanently stuck
      const legacySf = await setupTrackedEnv('SFLegacyTester', {
        shop: {
          essence: 100,
          ownedItems: ['sunfire_cape'],
          equippedItems: ['sunfire_cape'],
          itemState: { sunfireHourBucket: Math.floor(Date.now() / 3600000), sunfireClaimsThisHour: 0, sunfireLastClaimAt: 0, sunfireAccumMs: 0 },
        },
      });
      const legacyClaim = await (await shopApi.onRequestPost({
        request: makeReq('/api/shop', { method: 'POST', cookie: legacySf.cookie, body: { action: 'sunfire_claim' } }),
        env: legacySf.env,
      })).json();
      assert.equal(legacyClaim.ok, true, 'Legacy Sunfire record with sunfireLastClaimAt=0 should claim cleanly');
      assert.equal(legacyClaim.claimsThisHour, 1);
    } finally {
      Date.now = origDateNow;
    }

    // 9. Manamune -> Muramana (115 Ess, sell 57, 25 stacks, sell preserves stacks/parity, transformed buffs & 2x cap)
    const muraEnv = await setupTrackedEnv('MuramanaTester', {
      shop: { essence: 1000, ownedItems: [], equippedItems: [], itemState: {} },
    });
    const muraShop = async (body) => {
      if (muraEnv.kv._locks) muraEnv.kv._locks.delete(`lock:shop:${muraEnv.key}`);
      return (await shopApi.onRequestPost({
        request: makeReq('/api/shop', { method: 'POST', cookie: muraEnv.cookie, body }),
        env: muraEnv.env,
      })).json();
    };
    const muraReap = async (target) => {
      if (muraEnv.kv._locks) muraEnv.kv._locks.delete(`gap:reap:acct:${muraEnv.key}`);
      const enc = encodeURIComponent(target.toLowerCase());
      return (await soulsKeyApi.onRequestPut({
        request: makeReq(`/api/souls/${enc}`, {
          method: 'PUT',
          cookie: muraEnv.cookie,
          body: { riotId: target, region: 'euw', lastRitual: 'lantern' },
        }),
        env: muraEnv.env,
        params: { key: enc },
      })).json();
    };
    const muraHour = Math.floor(Date.now() / 3600000);
    assert.equal((await muraShop({ action: 'buy', itemId: 'muramana' })).ok, true);
    // Stack 1..10 (no bonus yet)
    Math.random = () => 0.99;
    for (let i = 1; i <= 10; i++) {
      await muraEnv.kv.put(`rate:hour:${muraHour}:acct:${muraEnv.key}`, '0');
      const r = await muraReap(`MuraS${i}#EUW`);
      assert.equal(r.essenceGained, 1, 'Untransformed Manamune must give no bonus Essence');
      assert.equal(r.shop.itemState.muramanaStacks, i);
      assert.equal(r.muramanaTransformed, false);
    }
    // Sell at 10/25 -> refund 55, preserves muramanaStacks=10, stops counting while sold
    const muraSold10 = await muraShop({ action: 'sell', itemId: 'muramana' });
    assert.equal(muraSold10.refund, 55);
    assert.equal(muraSold10.shop.itemState.muramanaStacks, 10);
    await muraEnv.kv.put(`rate:hour:${muraHour}:acct:${muraEnv.key}`, '0');
    const muraWhileSold = await muraReap('MuraSold#EUW');
    assert.equal(muraWhileSold.shop.itemState.muramanaStacks, 10, 'Sold Manamune must not stack');
    // Rebuy & jump to 24/25 -> #25 transforms to Muramana
    await muraShop({ action: 'buy', itemId: 'muramana' });
    const uMura24 = JSON.parse(await muraEnv.kv.get(`user:${muraEnv.key}`));
    uMura24.shop.itemState.muramanaStacks = 24;
    await muraEnv.kv.put(`user:${muraEnv.key}`, JSON.stringify(uMura24));
    await muraEnv.kv.put(`rate:hour:${muraHour}:acct:${muraEnv.key}`, '0');
    const muraTrans = await muraReap('Mura25#EUW');
    assert.equal(muraTrans.shop.itemState.muramanaStacks, 25);
    assert.equal(muraTrans.muramanaTransformed, true);
    assert.ok(muraTrans.itemProcs.includes('muramana_transform'));
    // Transformed harvest #1 (parity false -> true, no bonus) & #2 (parity true -> false, +1 Ess)
    await muraEnv.kv.put(`rate:hour:${muraHour}:acct:${muraEnv.key}`, '0');
    const muraH1 = await muraReap('MuraT1#EUW');
    assert.equal(muraH1.essenceGained, 1);
    assert.equal(muraH1.shop.itemState.muramanaParity, true);
    assert.ok(muraH1.itemProcs.includes('muramana_charge'));
    await muraEnv.kv.put(`rate:hour:${muraHour}:acct:${muraEnv.key}`, '0');
    const muraH2 = await muraReap('MuraT2#EUW');
    assert.equal(muraH2.essenceGained, 2, 'Transformed Muramana must grant +1 Ess every 2nd valid harvest');
    assert.equal(muraH2.shop.itemState.muramanaParity, false);
    assert.ok(muraH2.itemProcs.includes('muramana_essence'));
    // Twin Harvest (+1%) & rare encounter (+1%) proc checks
    let mi = 0;
    Math.random = () => [0.99, 0.99, 0.005][mi++] ?? 0.99;
    await muraEnv.kv.put(`rate:hour:${muraHour}:acct:${muraEnv.key}`, '0');
    const muraTwin = await muraReap('MuraTwin#EUW');
    assert.equal(muraTwin.bonusSouls, 2, 'Muramana Twin Harvest capped at 2x');
    assert.ok(muraTwin.itemProcs.includes('muramana_twin'));
    assert.ok(muraTwin.itemProcs.includes('twin_harvest'));
    // Post-card Twin Harvest callout collapses all Twin-% items into one "Twin Harvest (Crit)"
    const { ns: rsNs } = createFrontendEnv();
    const rsSrc = fs.readFileSync(path.join(ROOT, 'js/ui/reapStage.js'), 'utf8');
    const rsBox = {
      window: null,
      document: { getElementById: () => null, querySelector: () => null, body: { classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false } }, addEventListener: () => {} },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      console, Date, Math, JSON, Promise, RegExp, Array, Object, Number, String, Boolean, Error, URLSearchParams,
      setTimeout, clearTimeout, setInterval, clearInterval,
    };
    rsBox.window = rsBox;
    vm.createContext(rsBox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/utils.js'), 'utf8'), rsBox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/data.js'), 'utf8'), rsBox);
    vm.runInContext(rsSrc, rsBox);
    const stageInst = new rsBox.SoulHarvester.ReapStageController();
    const callout = stageInst.buildEssenceCalloutHtml(2, ['twin_harvest', 'infinity_edge', 'shadowflame', 'hexplate_twin', 'muramana_twin']);
    assert.ok(callout.includes('Twin Harvest (Crit)'), 'Post-card must show Twin Harvest (Crit)');
    assert.ok(!callout.includes('Infinity Edge'), 'Post-card must not mention Infinity Edge for Twin Harvest');
    assert.ok(!callout.includes('Shadowflame (2x)'), 'Post-card must not mention Shadowflame for Twin Harvest');
    assert.ok(!callout.includes('Hexplate'), 'Post-card must not mention Hexplate for Twin Harvest');
    assert.ok(!callout.includes('Muramana (2x)'), 'Post-card must not mention Muramana for Twin Harvest');
    assert.equal((callout.match(/Twin Harvest \(Crit\)/g) || []).length, 1, 'Twin Harvest (Crit) must appear only once');
    void rsNs;
    // Sell at 25/25 preserves transformed stacks & parity
    const muraSold25 = await muraShop({ action: 'sell', itemId: 'muramana' });
    assert.equal(muraSold25.shop.itemState.muramanaStacks, 25);
    assert.equal(muraSold25.shop.itemState.muramanaParity, true);
    // 10. Thrice Arsenal Bronze achievement unlocks once when filling the first 3 active slots
    const taEnv = await setupTrackedEnv('ThriceTester', {
      shop: { essence: 500, ownedItems: [], equippedItems: [], itemState: {} },
    });
    const taBuy = async (itemId) => {
      if (taEnv.kv._locks) taEnv.kv._locks.delete(`lock:shop:${taEnv.key}`);
      return (await shopApi.onRequestPost({
        request: makeReq('/api/shop', { method: 'POST', cookie: taEnv.cookie, body: { action: 'buy', itemId } }),
        env: taEnv.env,
      })).json();
    };
    const taSell = async (itemId) => {
      if (taEnv.kv._locks) taEnv.kv._locks.delete(`lock:shop:${taEnv.key}`);
      return (await shopApi.onRequestPost({
        request: makeReq('/api/shop', { method: 'POST', cookie: taEnv.cookie, body: { action: 'sell', itemId } }),
        env: taEnv.env,
      })).json();
    };
    const b1 = await taBuy('cull'); // 10
    assert.deepEqual(b1.unlockedAchievements, []);
    const b2 = await taBuy('essence_reaver'); // 25
    assert.deepEqual(b2.unlockedAchievements, []);
    const b3 = await taBuy('phantom_dancer'); // 25 -> fills 3 slots, unlocks Thrice Arsenal (+1 Bronze Ess)
    assert.deepEqual(b3.unlockedAchievements, ['thrice_arsenal']);
    assert.equal(b3.shop.essence, 500 - 10 - 25 - 25 + 1, 'Thrice Arsenal should grant +1 Bronze Mist Essence once');
    // Sell & rebuy 3rd item must NOT double-award
    await taSell('phantom_dancer');
    const b4 = await taBuy('phantom_dancer');
    assert.deepEqual(b4.unlockedAchievements, []);
    assert.equal(b4.shop.essence, 500 - 10 - 25 - 25 + 1 + 12 - 25, 'Rebuying 3rd slot must not double-award Thrice Arsenal');
    // Frontend transform sound & visual swap check
    const audioSrc = fs.readFileSync(path.join(ROOT, 'js/fx/audio.js'), 'utf8');
    assert.ok(audioSrc.includes('SoulAudioEngine.prototype.playMuramanaTransform'), 'audio.js must expose playMuramanaTransform()');
  } finally {
    Math.random = origRandom;
  }
});

await test('Profile Stats tab: computeCombinedPlayerStats aggregates achievements, upgrades & items accurately', async () => {
  const { ns } = createFrontendEnv();
  const baseMs = Date.UTC(2026, 11, 25, 12, 0, 0); // non-surge
  const surgeMs = Date.UTC(2026, 11, 25, 21, 0, 0); // 20:00-00:00 UTC surge

  // 1. Base state (no achievements, upgrades, or items)
  const empty = ns.computeCombinedPlayerStats({}, {}, {}, baseMs);
  assert.equal(empty.hourlyLimit.total, 14);
  assert.equal(empty.rareChance.total, 0.02);
  assert.equal(empty.critChance.total, 0);
  assert.equal(empty.soulShield.totalMin, 60);
  assert.equal(empty.wisps.requiredCatches, 3);

  const emptySurge = ns.computeCombinedPlayerStats({}, {}, {}, surgeMs);
  assert.equal(emptySurge.rareChance.total, 0.05);

  // 2. Fully stacked state across Achievements + Upgrades + Items + Relic + Secret Senna
  const allAch = {
    relentless_harvester: 1,
    lambs_denial: 1,
    streak_30_days: 1,
    encore_deathsinger: 1,
    dark_sovereigns_chosen: 1,
    harbinger_0333: 1,
    twin_harvest: 1,
    twice_bound: 1,
    iron_revenant: 1,
  };
  const stackedShop = {
    ownedItems: ['rabadons_deathcap', 'infinity_edge', 'shadowflame', 'muramana', 'zhonyas_hourglass'],
    equippedItems: ['rabadons_deathcap', 'infinity_edge', 'shadowflame', 'muramana'],
    itemState: { muramanaStacks: 25, muramanaParity: true, zhonyaCharges: 3 },
    upgrades: {
      lantern_capacity: 2,
      mist_mastery: 3,
      twin_echo: 2,
      wisp_magnet: 3,
      sanctum_cosmetics: 2,
    },
    unlockedSenna: true,
  };
  const full = ns.computeCombinedPlayerStats(allAch, {}, stackedShop, baseMs);
  // Hourly: 14 base + 3 ach + 2 upgrade + 2 rabadons = 21
  assert.equal(full.hourlyLimit.total, 21);
  // Shield: 60 - 5 (Twice Bound) = 55m
  assert.equal(full.soulShield.totalMin, 55);
  // Crit: 1% twin_harvest + 1% twin_echo + 7% IE + 3% shadowflame + 1% muramana = 13%
  assert.equal(full.critChance.total, 0.13);
  // Rare bonus: 0.3% ach + 0.3% mist_mastery + 1.0% muramana = +1.6% over 2.0% base = 3.6%
  assert.equal(full.rareChance.bonus, 0.016);
  assert.equal(full.rareChance.total, 0.036);
  // Wisp Magnet T3 = +6s lifetime
  assert.equal(full.wisps.lifetimeBonusSec, 6);
  // Passives include Zhonya (relic), Senna (secret), Iron Revenant (achievement), Sanctum Cosmetics (upgrade)
  assert.ok(full.activePassives.some((p) => p.label === "Zhonya's Hourglass" && p.source === 'relic'));
  assert.ok(full.activePassives.some((p) => p.label === 'Senna, The Redeemer' && p.source === 'secret'));
  assert.ok(full.activePassives.some((p) => p.label === 'Iron Revenant' && p.source === 'achievement'));
  assert.ok(full.activePassives.some((p) => p.label === 'Sanctum Cosmetics' && p.source === 'upgrade'));

  // 3. Dynamic update: adding Sundered Sky opener doubles nextReapTotal
  const withSky = ns.computeCombinedPlayerStats(allAch, {}, {
    ...stackedShop,
    ownedItems: [...stackedShop.ownedItems, 'sundered_sky'],
    equippedItems: ['rabadons_deathcap', 'infinity_edge', 'shadowflame', 'sundered_sky'],
  }, baseMs);
  assert.equal(withSky.rareChance.sunderedOpenerReady, true);
  assert.equal(withSky.rareChance.bonus, 0.016); // 0.3% ach + 0.3% upg + 1.0% sky
  assert.equal(withSky.rareChance.total, 0.036);
  assert.equal(withSky.rareChance.nextReapTotal, 0.072);

  // 4. Ardent Censer + Phantom Dancer + Wisp Magnet T3 stats math
  const withArdentPd = ns.computeCombinedPlayerStats({}, {}, {
    ownedItems: ['ardent_censer', 'phantom_dancer'],
    equippedItems: ['ardent_censer', 'phantom_dancer'],
    upgrades: { wisp_magnet: 3 },
  }, baseMs);
  // (37+15)*0.75 = 39, (72+15)*0.75 = 65.25 -> 65
  assert.equal(withArdentPd.wisps.respawnRangeLabel, '39\u201365s');
  assert.equal(withArdentPd.wisps.lifetimeBonusSec, 8); // 6s wisp_magnet + 2s ardent_censer
  assert.equal(withArdentPd.wisps.wispsPerSpawn, 2);
  assert.equal(withArdentPd.wisps.ardentBonusEssence, 1);
});

await test('Ardent Censer: 60 Ess / sell 30, (base+15s)*0.75 interval, +2s flight, +2 Ess on claim_wisp (zero extra KV writes)', async () => {
  const { ns } = createFrontendEnv();
  const ardentMeta = ns.getShopItemMeta('ardent_censer');
  assert.ok(ardentMeta, 'ardent_censer must exist in data.js');
  assert.equal(ardentMeta.cost, 60);
  assert.deepEqual([...ns.getShopItemCategories('ardent_censer')], ['wisps', 'essence']);

  // Verify backend claim_wisp stacks Ardent Censer (+1) + Luden's Echo (+2) + Frozen Heart (+3) in 1 user write
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const origRandom = Math.random;
  try {
    Math.random = () => 0.1; // triggers base (+1) and Luden's (+2)
    const kv = new MockKV();
    const env = { SOUL_KV: kv };
    const key = 'ardenttester';
    const dayKey = sharedApi.getHarvestDayKey(Date.now(), 0);
    await kv.put(`user:${key}`, JSON.stringify({
      username: 'ArdentTester',
      usernameKey: key,
      discordId: '987654321',
      createdAt: Date.now(),
      achievements: { first_sin_sealed: Date.now(), wisping: Date.now() },
      rewardedAchievements: ['first_sin_sealed', 'wisping'],
      discordBindRewarded: true,
      shop: {
        essence: 100,
        ownedItems: ['ardent_censer', 'ludens_echo', 'frozen_heart'],
        equippedItems: ['ardent_censer', 'ludens_echo', 'frozen_heart'],
        itemState: {},
      },
      stats: { lifetimeSouls: 60, dailyStreak: 1, lastStreakDayKey: dayKey, wispCount: 3, wispTrials: 0 },
    }));
    const tok = `ardent-${key}-${Date.now()}-${Math.random()}`;
    const hash = await authApi.hashSessionToken(tok);
    await kv.put(`session:${hash}`, JSON.stringify({ usernameKey: key, createdAt: Date.now() }));
    const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${tok}`;
    const res = await (await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
      env,
    })).json();
    assert.equal(res.ok, true);
    assert.equal(res.ardentCenserEssenceGained, 1, 'Expected +1 Ess from Ardent Censer');
    assert.equal(res.ludensEssenceGained, 2, 'Expected +2 Ess from Ludens Echo');
    assert.equal(res.frozenHeartEssenceGained, 3, 'Expected +3 Ess from Frozen Heart');
    assert.equal(res.essenceGained, 1 + 1 + 2 + 3, 'Expected stacked total 7 Ess');
    assert.equal(res.shop.essence, 107);
    // Sell refund must be 30 Ess
    const sold = await (await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'sell', itemId: 'ardent_censer' } }),
      env,
    })).json();
    assert.equal(sold.refund, 30, 'Ardent Censer must sell for 30 Ess');
  } finally {
    Math.random = origRandom;
  }

  // Verify WispController interval formula: (base + 15000) * 0.75
  const wispSrc = fs.readFileSync(path.join(ROOT, 'js/ui/wisps.js'), 'utf8');
  const mockMath = Object.create(Math);
  mockMath.random = () => 0;
  const wBox = {
    Math: mockMath,
    Date,
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    cancelAnimationFrame: () => {},
    requestAnimationFrame: () => 1,
    document: { getElementById: () => null },
    window: null,
    SoulHarvester: null,
  };
  wBox.window = wBox;
  vm.createContext(wBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/utils.js'), 'utf8'), wBox);
  vm.runInContext(wispSrc, wBox);
  const wBase = new wBox.SoulHarvester.WispController({ shop: { hasEquipped: () => false, getUpgradeTier: () => 0 } });
  const wArdent = new wBox.SoulHarvester.WispController({ shop: { hasEquipped: (id) => id === 'ardent_censer', getUpgradeTier: () => 0 } });
  const wBoth = new wBox.SoulHarvester.WispController({ shop: { hasEquipped: (id) => id === 'ardent_censer' || id === 'phantom_dancer', getUpgradeTier: () => 3 } });
  assert.equal(wBase.getNextDelayMs(), 37000);
  assert.equal(wArdent.getNextDelayMs(), 52000);
  assert.equal(wBoth.getNextDelayMs(), 39000); // (37000 + 15000) * 0.75 = 39000
  assert.equal(wBase.buildFreeFlightPath(0).durationMs, 8600);
  assert.equal(wArdent.buildFreeFlightPath(0).durationMs, 10600); // +2s
  assert.equal(wBoth.buildFreeFlightPath(0).durationMs, 16600); // +6s wisp_magnet + 2s ardent_censer

  // Verify rapid double-catch serialization & overflow preservation (2/3 -> 3/3 claim + 1/3 carry-over)
  const callOrder = [];
  let resolveFirstClaim;
  let lastReportedWispCount = null;
  const qShop = {
    ardent: true,
    hasEquipped(id) { return id === 'ardent_censer' && this.ardent; },
    getUpgradeTier() { return 0; },
  };
  const qWisp = new wBox.SoulHarvester.WispController({
    shop: qShop,
    shield: { getStoreMode: () => 'remote', setWispEmpowered: () => {}, setAccountBonuses: () => {} },
    profile: {
      getProfile: () => ({ key: 'tester', stats: { wispCount: 0 } }),
      handleUnlockedAchievements: (_n, _b, st) => { if (st && typeof st.wispCount === 'number') lastReportedWispCount = st.wispCount; },
    },
    store: {
      catchWisp: () => {
        callOrder.push('catch');
        return Promise.resolve({ ok: true, stats: { wispCount: 1 } });
      },
      claimWisp: () => {
        callOrder.push('claim');
        return new Promise((resolve) => { resolveFirstClaim = resolve; });
      },
    },
    onSyncLantern: () => {},
  });
  qWisp.setCaughtCount(2);
  qWisp.handleCatch(10, 10); // 2 -> 3 triggers claimWisp (queues first)
  qWisp.handleCatch(20, 20); // rapid 2nd Ardent Wisp catch -> 1/3 carry-over (queues behind claim)
  assert.equal(qWisp.caughtCount, 1, 'Carry-over catch should set caughtCount to 1');
  await Promise.resolve();
  await Promise.resolve();
  resolveFirstClaim({ ok: true, stats: { wispCount: 0 }, mode: 'buff', wispEmpowered: true });
  await qWisp._wispQueue;
  await Promise.resolve();
  assert.deepEqual(callOrder, ['claim', 'catch'], 'Rapid double-catch must serialize claim before catch');
  assert.equal(lastReportedWispCount, 1, 'Stale claim_wisp response must preserve 1/3 carry-over');
  // Selling Ardent Censer cancels pending staggered 2nd Wisp timer
  qWisp.staggerTimerId = 42;
  qShop.ardent = false;
  qWisp.onShopChange();
  assert.equal(qWisp.staggerTimerId, null, 'Selling Ardent Censer must cancel pending stagger timer');
});

await test('Daily Contract: 00:00 UTC rollover, 5-10 reward, 4 types, hourly_burst reset & claim guard', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const day1Ms = Date.UTC(2026, 11, 25, 10, 0, 0);
  const day1NextHourMs = Date.UTC(2026, 11, 25, 11, 0, 0);
  const day2Ms = Date.UTC(2026, 11, 26, 0, 1, 0);

  // 1. Reward bounds across rolls (5..10 inclusive) & deterministic daily sin
  for (let i = 0; i < 6; i++) {
    const rVal = i / 6;
    const c = sharedApi.ensureDailyContract(null, day1Ms, () => rVal).contract;
    assert.ok(c.reward >= 5 && c.reward <= 10, `Reward ${c.reward} must be in [5..10]`);
  }
  const minR = sharedApi.ensureDailyContract(null, day1Ms, () => 0).contract;
  const maxR = sharedApi.ensureDailyContract(null, day1Ms, () => 0.9999).contract;
  assert.equal(minR.reward, 5);
  assert.equal(maxR.reward, 10);

  // 2. wisp_trials (goal 2)
  let wt = sharedApi.ensureDailyContract(null, day1Ms, () => 0).contract;
  assert.equal(wt.id, 'wisp_trials');
  wt = sharedApi.advanceDailyContract(wt, { type: 'wisp_trial' }, day1Ms).contract;
  assert.equal(wt.progress, 1);
  assert.equal(wt.completed, false);
  wt = sharedApi.advanceDailyContract(wt, { type: 'wisp_trial' }, day1Ms).contract;
  assert.equal(wt.progress, 2);
  assert.equal(wt.completed, true);

  // 3. ritual_variety (3 distinct standard rituals)
  let rv = sharedApi.ensureDailyContract(null, day1Ms, () => 0.3).contract;
  assert.equal(rv.id, 'ritual_variety');
  rv = sharedApi.advanceDailyContract(rv, { type: 'harvest', ritualId: 'lantern' }, day1Ms).contract;
  rv = sharedApi.advanceDailyContract(rv, { type: 'harvest', ritualId: 'lantern' }, day1Ms).contract;
  assert.equal(rv.progress, 1, 'Duplicate ritual must not increment ritual_variety');
  rv = sharedApi.advanceDailyContract(rv, { type: 'harvest', ritualId: 'shatter' }, day1Ms).contract;
  rv = sharedApi.advanceDailyContract(rv, { type: 'harvest', ritualId: 'realm_of_death' }, day1Ms).contract;
  assert.equal(rv.progress, 2, 'Non-standard ritual must not increment ritual_variety');
  rv = sharedApi.advanceDailyContract(rv, { type: 'harvest', ritualId: 'iron_curse' }, day1Ms).contract;
  assert.equal(rv.progress, 3);
  assert.equal(rv.completed, true);

  // 4. specific_sin (goal 1)
  let ss = sharedApi.ensureDailyContract(null, day1Ms, () => 0.6).contract;
  assert.equal(ss.id, 'specific_sin');
  assert.ok(sharedApi.DAILY_CONTRACT_SINS.includes(ss.targetSin));
  ss = sharedApi.advanceDailyContract(ss, { type: 'harvest', crime: 'wrong sin' }, day1Ms).contract;
  assert.equal(ss.progress, 0);
  ss = sharedApi.advanceDailyContract(ss, { type: 'harvest', crime: ss.targetSin.toLowerCase() }, day1Ms).contract;
  assert.equal(ss.progress, 1);
  assert.equal(ss.completed, true);

  // 5. hourly_burst (goal 5): resets on clock hour when incomplete, stays completed once 5/5
  let hb = sharedApi.ensureDailyContract(null, day1Ms, () => 0.9).contract;
  assert.equal(hb.id, 'hourly_burst');
  for (let i = 0; i < 4; i++) hb = sharedApi.advanceDailyContract(hb, { type: 'harvest' }, day1Ms).contract;
  assert.equal(hb.progress, 4);
  assert.equal(hb.completed, false);
  const hbReset = sharedApi.ensureDailyContract(hb, day1NextHourMs);
  assert.equal(hbReset.changed, true);
  assert.equal(hbReset.contract.progress, 0, 'Incomplete hourly_burst must reset on new clock hour');
  let hbDone = hbReset.contract;
  for (let i = 0; i < 5; i++) hbDone = sharedApi.advanceDailyContract(hbDone, { type: 'harvest' }, day1NextHourMs).contract;
  assert.equal(hbDone.progress, 5);
  assert.equal(hbDone.completed, true);
  const hbAfterHour = sharedApi.ensureDailyContract(hbDone, day1NextHourMs + 3600000);
  assert.equal(hbAfterHour.contract.completed, true, 'Completed hourly_burst must stay completed after hour rollover');

  // 6. 00:00 UTC daily rollover generates a fresh contract
  const rolled = sharedApi.ensureDailyContract(hbDone, day2Ms, () => 0);
  assert.equal(rolled.changed, true);
  assert.equal(rolled.contract.dayKey, '2026-12-26');
  assert.equal(rolled.contract.progress, 0);
  assert.equal(rolled.contract.completed, false);
  assert.equal(rolled.contract.claimed, false);

  // 7. Server-side POST /api/shop claim_contract validation & zero double-claim
  const origNow = Date.now;
  Date.now = () => day1Ms;
  try {
    const kv = new MockKV();
    const env = { SOUL_KV: kv };
    const key = 'contracttester';
    const baseUser = {
      username: 'ContractTester',
      usernameKey: key,
      discordId: '1122334455',
      createdAt: day1Ms,
      achievements: {},
      rewardedAchievements: [],
      stats: { lifetimeSouls: 10 },
      shop: { essence: 50, ownedItems: [], equippedItems: [], itemState: {} },
      dailyContract: wt.id === 'wisp_trials' ? { ...wt, progress: 1, completed: false, claimed: false, reward: 8 } : null,
    };
    await kv.put(`user:${key}`, JSON.stringify(baseUser));
    const tok = `contract-${key}-${Date.now()}`;
    const hash = await authApi.hashSessionToken(tok);
    await kv.put(`session:${hash}`, JSON.stringify({ usernameKey: key, createdAt: day1Ms }));
    const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${tok}`;

    // Premature claim rejected
    const early = await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'claim_contract' } }),
      env,
    });
    assert.equal(early.status, 400);
    assert.equal((await early.json()).error, 'contract_not_completed');

    // Complete contract & claim
    baseUser.dailyContract.progress = 2;
    baseUser.dailyContract.completed = true;
    await kv.put(`user:${key}`, JSON.stringify(baseUser));
    if (kv._locks) kv._locks.delete(`lock:shop:${key}`);
    const claimedRes = await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'claim_contract' } }),
      env,
    });
    assert.equal(claimedRes.status, 200);
    const claimedData = await claimedRes.json();
    assert.equal(claimedData.reward, 8);
    assert.equal(claimedData.shop.essence, 58);
    assert.equal(claimedData.dailyContract.claimed, true);

    // Double-claim rejected
    if (kv._locks) kv._locks.delete(`lock:shop:${key}`);
    const dupRes = await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'claim_contract' } }),
      env,
    });
    assert.equal(dupRes.status, 400);
    assert.equal((await dupRes.json()).error, 'contract_already_claimed');
  } finally {
    Date.now = origNow;
  }
});

await test('Hubris: 150 Ess / sell 75, 0..10 stacks, +1 Ess at 6+, +Kindred odds, 10->5 / <10->0 drop, champ payout & 2x Crit jackpot', async () => {
  const shopApi = await importFn('functions/api/shop.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsKeyApi = await importFn('functions/api/souls/[key].js');
  const { ns } = createFrontendEnv();

  // Catalog check
  assert.equal(sharedApi.SHOP_ITEM_MAP.get('hubris').cost, 150);
  assert.equal(ns.getShopItemMeta('hubris').cost, 150);
  assert.deepEqual([...ns.getShopItemCategories('hubris')], ['crit', 'essence']);

  // Stats tab integration check
  const statsAt10 = ns.computeCombinedPlayerStats({}, {}, {
    ownedItems: ['hubris'],
    equippedItems: ['hubris'],
    itemState: { hubrisStacks: 10 },
  }, Date.UTC(2026, 11, 25, 12, 0, 0));
  assert.equal(statsAt10.critChance.total, 0.05, 'Hubris 10 stacks must grant +5.0% Crit');
  assert.ok(statsAt10.activePassives.some((p) => p.label === 'Hubris' && p.detail.includes('10/10')));

  const kv = new MockKV();
  const env = { SOUL_KV: kv };
  const key = 'hubristester';
  const dayKey = sharedApi.getHarvestDayKey(Date.now(), 0);
  await kv.put(`user:${key}`, JSON.stringify({
    username: 'HubrisTester',
    usernameKey: key,
    discordId: '5544332211',
    createdAt: Date.now(),
    achievements: { first_sin_sealed: Date.now() },
    rewardedAchievements: ['first_sin_sealed'],
    stats: { lifetimeSouls: 20, dailyStreak: 1, lastStreakDayKey: dayKey },
    shop: { essence: 200, ownedItems: ['hubris'], equippedItems: ['hubris'], itemState: { hubrisStacks: 9 } },
  }));
  const tok = `hubris-${key}-${Date.now()}`;
  const hash = await authApi.hashSessionToken(tok);
  await kv.put(`session:${hash}`, JSON.stringify({ usernameKey: key, createdAt: Date.now() }));
  const cookie = `${authApi.HOST_SESSION_COOKIE_NAME}=${tok}`;

  const doReap = async (name) => {
    if (kv._locks) kv._locks.delete(`gap:reap:acct:${key}`);
    return (await soulsKeyApi.onRequestPut({
      request: makeReq(`/api/souls/${encodeURIComponent(name.toLowerCase())}`, {
        method: 'PUT',
        cookie,
        body: { riotId: name, region: 'euw', lastRitual: 'lantern' },
      }),
      env,
      params: { key: encodeURIComponent(name.toLowerCase()) },
    })).json();
  };

  const origRandom = Math.random;
  try {
    // 1. Plain harvest at 9/10 increments to 10/10 and grants +1 Ess from 6+ stacks
    Math.random = () => 0.99;
    const rPlain = await doReap('HubrisPlain#EUW');
    assert.equal(rPlain.shop.itemState.hubrisStacks, 10, 'Hubris should cap at 10 stacks');
    assert.equal(rPlain.essenceGained, 2, 'Hubris at 9/10 (>=6) must grant +1 bonus Mist Essence (1 base + 1 = 2)');
    assert.ok(rPlain.itemProcs.includes('hubris_payout'));
    assert.ok(rPlain.itemProcs.includes('hubris_stack'));

    // 2. Kindred wildcard chance boosted by +10% (base 0.005 + 0.10 = 0.105): roll 0.09 triggers Kindred & drops 10 -> 5
    let seq = 0;
    const kSeq1 = [0.99, 0.09]; // stage1 miss, kindred roll 0.09 (< 0.105)
    Math.random = () => kSeq1[seq++] ?? 0.99;
    const rKindred10 = await doReap('HubrisK10#EUW');
    assert.equal(rKindred10.kindredDenied, true, 'Roll 0.09 should trigger Kindred with 10 Hubris stacks (+10%)');
    assert.equal(rKindred10.essenceGained, 0);
    assert.equal(rKindred10.shop.itemState.hubrisStacks, 5, 'Kindred at 10/10 must drop Hubris to 5');
    assert.ok(rKindred10.itemProcs.includes('hubris_drop_5'));

    // 3. Kindred at 5/10 (< 10) resets completely to 0
    seq = 0;
    const kSeq2 = [0.99, 0.04]; // stage1 miss, kindred roll 0.04 (< 0.055)
    Math.random = () => kSeq2[seq++] ?? 0.99;
    const rKindred5 = await doReap('HubrisK5#EUW');
    assert.equal(rKindred5.kindredDenied, true);
    assert.equal(rKindred5.shop.itemState.hubrisStacks, 0, 'Kindred below 10 stacks must reset Hubris to 0');
    assert.ok(rKindred5.itemProcs.includes('hubris_drop_0'));

    // 4. Jackpot: Karthus champion encounter at 10 stacks + Crit (2x)
    const uJp = JSON.parse(await kv.get(`user:${key}`));
    uJp.shop.itemState.hubrisStacks = 10;
    await kv.put(`user:${key}`, JSON.stringify(uJp));
    seq = 0;
    // stage1 hit (0.001), stage2 Karthus (0.5), kindred miss (0.99), double crit hit (0.01 < 0.05)
    const jpSeq = [0.001, 0.5, 0.99, 0.01];
    Math.random = () => jpSeq[seq++] ?? 0.99;
    const rJp = await doReap('HubrisJackpot#EUW');
    assert.equal(rJp.karthusRequiem, true);
    assert.equal(rJp.bonusSouls, 6, 'Karthus (3) * 2 Crit = 6 souls');
    assert.equal(rJp.essenceGained, 14, '(1 base + 1 Hubris 6+ + 5 Hubris champ) * 2 Crit = 14 Essence');
    assert.ok(rJp.itemProcs.includes('hubris_payout'));
    assert.ok(rJp.itemProcs.includes('hubris_crit'));
    assert.equal(rJp.shop.itemState.hubrisStacks, 10, 'Stacks remain capped at 10 after champion harvest');

    // 5. Sell refunds 75 Ess and resets hubrisStacks to 0
    if (kv._locks) kv._locks.delete(`lock:shop:${key}`);
    const sellRes = await (await shopApi.onRequestPost({
      request: makeReq('/api/shop', { method: 'POST', cookie, body: { action: 'sell', itemId: 'hubris' } }),
      env,
    })).json();
    assert.equal(sellRes.refund, 75, 'Hubris must sell for 75 Ess');
    assert.equal(sellRes.shop.itemState.hubrisStacks, 0, 'Selling Hubris must reset stacks to 0');
  } finally {
    Math.random = origRandom;
  }
});

await test('Balance pass procs: Deaths Dance (0.15%), Thornmail (+8 Ess), Seraph (6), PD (-10s CD), FH (+3) & Ardent (+1)', async () => {
  const kv = new MockKV();
  const env = { SOUL_KV: kv };
  const authApi = await importFn('functions/api/auth.js');
  const origRandom = Math.random;
  const origNow = Date.now;
  let nowMs = Date.UTC(2026, 11, 26, 12, 0, 0); // non-Surge (base rare = 2.0%)
  Date.now = () => (nowMs += 1000);

  try {
    const key = 'procauditor';
    const user = {
      username: 'ProcAuditor',
      usernameKey: key,
      sessionVersion: 1,
      achievements: {},
      createdAt: nowMs,
      discordId: '998877665544332299',
      discordUsername: 'ProcAuditor',
      stats: { lifetimeSouls: 60, dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(nowMs, 0) },
      shop: sharedApi.normalizeShopState({
        essence: 100,
        ownedItems: ['deaths_dance', 'thornmail', 'seraphs_embrace', 'phantom_dancer'],
        equippedItems: ['deaths_dance', 'thornmail', 'seraphs_embrace', 'phantom_dancer'],
        itemState: { seraphsCount: 5, deathsDanceHourBucket: Math.floor(nowMs / 3600000), deathsDanceStacks: 0 },
      }),
    };
    await kv.put(`user:${key}`, JSON.stringify(user));
    const tok = `procaudit-${nowMs}`;
    await kv.put(`session:${await authApi.hashSessionToken(tok)}`, JSON.stringify({ usernameKey: key, sessionVersion: 1, exp: nowMs + 86400000 }));
    const cookie = `sh_session=${tok}`;

    // 1. Reap #1: stage1 roll 0.015 (< 0.02 base) -> Karthus encounter + Thornmail (+8 Ess) + Seraph 6/6 (+1 Soul) + DD stack
    let i = 0;
    const seq = [0.015, 0.5, 0.99];
    Math.random = () => seq[i++] ?? 0.99;
    const reapRes = await (await soulsApi.onRequestPut({
      request: makeReq('/api/souls/proc1%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'Proc1#EUW', region: 'euw', lastRitual: 'lantern', lastCrime: 'AFK' },
      }),
      env,
      params: { key: 'proc1%23euw' },
    })).json();
    assert.equal(reapRes.ok, true);
    assert.equal(reapRes.karthusRequiem, true, 'Base 2% rare roll 0.015 must trigger Karthus');
    assert.equal(reapRes.bonusSouls, 4, 'Karthus (3) + Seraph 6th harvest (1) = 4 souls');
    assert.equal(reapRes.essenceGained, 9, '1 base + 8 Thornmail = 9 Ess');
    assert.equal(sharedApi.THORNMAIL_RARE_BONUS, 0, 'Thornmail must grant 0% Rare Chance');
    assert.ok(reapRes.itemProcs.includes('thornmail'));
    assert.ok(reapRes.itemProcs.includes('seraphs_embrace'));
    assert.ok(reapRes.itemProcs.includes('deaths_dance'));
    assert.equal(reapRes.shop.itemState.seraphsCount, 0, 'Seraph counter must reset after 6th harvest');
    assert.equal(reapRes.shop.itemState.deathsDanceStacks, 1, 'Deaths Dance must stack on reap');
    assert.equal(sharedApi.getDeathsDanceRareBonus(reapRes.shop, nowMs), 0.0015, '1 DD stack must equal 0.0015 (+0.15%)');

    // 2. Phantom Dancer server wisp completion cooldown: blocked at 95s, allowed at 101s (< 110s base)
    Date.now = () => nowMs;
    Math.random = () => 0.99;
    nowMs += 2000;
    const w1 = await (await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
      env,
    })).json();
    assert.equal(w1.ok, true);

    nowMs += 95000;
    const wBlocked = await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
      env,
    });
    assert.equal(wBlocked.status, 429, 'PD wisp claim must still be blocked at 95s (< 100s)');

    nowMs += 6000; // 101s elapsed since w1
    const wAllowed = await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_wisp' } }),
      env,
    });
    assert.equal(wAllowed.status, 200, 'PD wisp claim must succeed at 101s (100s cooldown vs 110s base)');

    // 3. Client WispController cooldown helper returns 100000ms with PD, 110000ms without
    const wBox = {
      window: { SoulHarvester: {} },
      document: { getElementById: () => null, createElement: () => ({}), body: null },
      localStorage: { getItem: () => null, setItem: () => {} },
      Date, Math, Number, String, Boolean, Array, Object, Promise, setTimeout, clearTimeout,
    };
    vm.createContext(wBox);
    wBox.window.SoulHarvester.utils = { storage: { get: () => '0', set: () => {} } };
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui/wisps.js'), 'utf8'), wBox);
    const wcPd = new wBox.window.SoulHarvester.WispController({ shop: { hasEquipped: (id) => id === 'phantom_dancer' } });
    const wcNoPd = new wBox.window.SoulHarvester.WispController({ shop: { hasEquipped: () => false } });
    assert.equal(wcPd.getWispCooldownMs(), 100000);
    assert.equal(wcNoPd.getWispCooldownMs(), 110000);
  } finally {
    Math.random = origRandom;
    Date.now = origNow;
  }
});

await test('Unkillable Demon King mythic secret achievement grants +10 Mist Essence once', async () => {
  const kv = new MockKV();
  const env = { SOUL_KV: kv };
  const authApi = await importFn('functions/api/auth.js');
  const achApi = await importFn('functions/api/achievements.js');
  assert.equal(sharedApi.getAchievementEssenceReward('unkillable_demon_king'), 10);
  const dataBox = { window: { SoulHarvester: {} }, Date, Math, Number, String, Boolean, Array, Object, RegExp };
  vm.createContext(dataBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/data.js'), 'utf8'), dataBox);
  assert.equal(dataBox.window.SoulHarvester.getAchievementEssenceReward('unkillable_demon_king'), 10);

  const key = 'demonkingtester';
  const nowMs = Date.now();
  await kv.put(`user:${key}`, JSON.stringify({
    username: 'DemonKingTester',
    usernameKey: key,
    sessionVersion: 1,
    achievements: {},
    createdAt: nowMs,
    discordId: '112233445566778899',
    discordUsername: 'DemonKingTester',
    shop: sharedApi.normalizeShopState({ essence: 5 }),
  }));
  const tok = `dk-${nowMs}`;
  await kv.put(`session:${await authApi.hashSessionToken(tok)}`, JSON.stringify({ usernameKey: key, sessionVersion: 1, exp: nowMs + 86400000 }));
  const cookie = `sh_session=${tok}`;

  const first = await (await achApi.onRequestPost({
    request: makeReq('/api/achievements', { method: 'POST', cookie, body: { id: 'unkillable_demon_king' } }),
    env,
  })).json();
  assert.equal(first.ok, true);
  assert.deepEqual(first.newlyUnlocked, ['unkillable_demon_king']);
  assert.equal(first.essenceGained, 10);
  assert.equal(first.shop.essence, 15);

  const second = await (await achApi.onRequestPost({
    request: makeReq('/api/achievements', { method: 'POST', cookie, body: { id: 'unkillable_demon_king' } }),
    env,
  })).json();
  assert.equal(second.ok, true);
  assert.deepEqual(second.newlyUnlocked, []);
  assert.equal(second.essenceGained, 0);
  assert.equal(second.shop.essence, 15);
});

await test('PWA, SW, Unicode /api/og, deep links & FE/BE parity checks', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.ok(manifest.description.includes('20-item'), 'manifest.json should mention 20-item builds');
  assert.ok(!manifest.description.includes('9-item'), 'manifest.json must not contain stale 9-item copy');

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("'/api/'"), 'sw.js must bypass /api/ routes');
  assert.ok(!swSrc.includes('audio/cache'), 'sw.js should not aggressively cache audio');
  execFileSync(process.execPath, ['--check', path.join(ROOT, 'sw.js')]);

  const ogApi = await importFn('functions/api/og.js');
  assert.equal(ogApi.formatCardTarget('페이커#KR1', ' [KR]', 28), 'SUMMONER#KR1 KR');
  assert.equal(ogApi.formatCardTarget('***', '', 28), 'SHADOW ISLES BOUNTY');
  const ogRes = await ogApi.onRequestGet({
    request: new Request('https://soulharvester.org/api/og?target=%ED%8E%98%EC%9D%B4%EC%BB%A4%23KR1&region=kr&ritual=lantern'),
  });
  assert.equal(ogRes.status, 200);
  assert.equal(ogRes.headers.get('Content-Type'), 'image/png');
  const ogBuf = new Uint8Array(await ogRes.arrayBuffer());
  assert.equal(ogBuf[0], 137);
  assert.equal(ogBuf[1], 80);

  const sharedApi = await importFn('functions/api/_shared.js');
  const dataBox = { window: { SoulHarvester: {} }, Date, Math, Number, String, Boolean, Array, Object, RegExp };
  vm.createContext(dataBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/data.js'), 'utf8'), dataBox);
  const fe = dataBox.window.SoulHarvester;

  assert.equal(fe.SHOP_UPGRADES.length, sharedApi.SHOP_UPGRADES.length, 'SHOP_UPGRADES count mismatch');
  for (let i = 0; i < sharedApi.SHOP_UPGRADES.length; i++) {
    assert.equal(fe.SHOP_UPGRADES[i].id, sharedApi.SHOP_UPGRADES[i].id, `Upgrade ID mismatch at ${i}`);
    assert.deepEqual(fe.SHOP_UPGRADES[i].costs, sharedApi.SHOP_UPGRADES[i].costs, `Upgrade costs mismatch for ${sharedApi.SHOP_UPGRADES[i].id}`);
  }
  const feAchIds = Array.from(fe.ACHIEVEMENTS, (a) => a.id).sort();
  const beAchIds = [...sharedApi.VALID_ACHIEVEMENT_IDS].sort();
  assert.deepEqual(feAchIds, beAchIds, 'ACHIEVEMENTS IDs mismatch between data.js and _shared.js');
  for (const id of beAchIds) {
    assert.equal(
      fe.getAchievementEssenceReward(id),
      sharedApi.getAchievementEssenceReward(id),
      `Achievement Essence reward mismatch for ${id}`
    );
  }

  const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(!idxHtml.includes('./js/ui/devPreview.js'), 'index.html should lazy-load devPreview.js instead of shipping it unconditionally');
  assert.ok(idxHtml.includes('class="skip-link"'), 'index.html should include keyboard skip link');
  assert.ok(idxHtml.includes('viewport-fit=cover'), 'index.html should enable viewport-fit=cover');
  assert.ok(idxHtml.includes('id="shop-copy-build-btn"'), 'index.html should include Copy Build button');
  assert.ok(idxHtml.includes('id="shop-build-preview"'), 'index.html should include Shared Build Preview banner');

  const armoryHtml = fs.readFileSync(path.join(ROOT, 'armory.html'), 'utf8');
  assert.ok(armoryHtml.includes('/?open=shop&amp;build='), 'armory.html should include shareable build preview links');
  const champsHtml = fs.readFileSync(path.join(ROOT, 'champions.html'), 'utf8');
  assert.ok(champsHtml.includes('/?open=compendium'), 'champions.html should link directly to Compendium');

  // Regression: ShopController boot + hasOwned + Build Preview must never throw
  const makeEl = () => ({
    innerHTML: '',
    textContent: '',
    title: '',
    hidden: false,
    classList: {
      _s: new Set(),
      add(...cs) { cs.forEach((c) => this._s.add(c)); },
      remove(...cs) { cs.forEach((c) => this._s.delete(c)); },
      toggle(c, force) {
        const on = force === undefined ? !this._s.has(c) : Boolean(force);
        if (on) this._s.add(c); else this._s.delete(c);
        return on;
      },
      contains(c) { return this._s.has(c); },
    },
    addEventListener() {},
    setAttribute() {},
    getAttribute() { return ''; },
    querySelectorAll() { return []; },
  });
  const buildPreviewEl = makeEl();
  const elsById = {
    'shop-build-preview': buildPreviewEl,
  };
  const shopBox = {
    window: { SoulHarvester: {}, location: { protocol: 'file:', origin: 'null', pathname: '/index.html', search: '' }, addEventListener() {} },
    document: { getElementById: (id) => elsById[id] || null, addEventListener() {}, body: makeEl() },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    Date, Math, Number, String, Boolean, Array, Object, RegExp, JSON, Promise, setTimeout, clearTimeout,
    setInterval: () => 0, clearInterval() {},
    fetch: () => Promise.resolve({ ok: false, json: () => Promise.resolve({}) }),
  };
  vm.createContext(shopBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/utils.js'), 'utf8'), shopBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/data.js'), 'utf8'), shopBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/items.js'), 'utf8'), shopBox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui/shop.js'), 'utf8'), shopBox);
  const sNs = shopBox.window.SoulHarvester;
  const sc = new sNs.ShopController({ getAccountSouls: () => 0 });
  assert.equal(typeof sc.hasOwned, 'function', 'ShopController must define hasOwned()');
  sc.openState = true;
  sc.applyBuildPreview(['phantom_dancer', 'ludens_echo']);
  assert.ok(buildPreviewEl.innerHTML.includes('Phantom Dancer'), 'Build preview banner should list valid items');
  assert.ok(!buildPreviewEl.classList.contains('hidden'), 'Build preview banner should be visible');
});

await test('Golden Soul: claim_golden_soul cooldown, zero extra KV keys & buff consumption', async () => {
  const sharedApi = await importFn('functions/api/_shared.js');
  const authApi = await importFn('functions/api/auth.js');
  const soulsApi = await importFn('functions/api/souls.js');
  const kv = new MockKV();
  const env = { SOUL_KV: kv, RATE_LIMIT_SECRET: 'test-secret' };
  const origRandom = Math.random;
  const origDateNow = Date.now;
  let nowMs = Date.UTC(2026, 11, 26, 12, 0, 0);
  Date.now = () => nowMs;
  try {
    const key = 'goldensoultester';
    await kv.put(`user:${key}`, JSON.stringify({
      username: 'GoldenSoulTester',
      usernameKey: key,
      sessionVersion: 1,
      achievements: {},
      createdAt: nowMs,
      discordId: '998877665544332211',
      discordUsername: 'GoldenSoulTester',
      stats: { lifetimeSouls: 10, dailyStreak: 1, lastStreakDayKey: sharedApi.getHarvestDayKey(nowMs, 0) },
      shop: sharedApi.normalizeShopState({ essence: 20 }),
    }));
    const tok = `gs-${nowMs}`;
    await kv.put(`session:${await authApi.hashSessionToken(tok)}`, JSON.stringify({ usernameKey: key, sessionVersion: 1, exp: nowMs + 86400000 }));
    const cookie = `sh_session=${tok}`;

    // Claim Golden Frenzy (r = 0.01 < 0.05)
    Math.random = () => 0.01;
    const keysBefore = kv.map.size;
    const c1 = await (await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_golden_soul' } }),
      env,
    })).json();
    assert.equal(c1.ok, true);
    assert.equal(c1.buffId, 'golden_frenzy');
    assert.equal(c1.shop.itemState.goldenFrenzyCharges, 3);
    assert.equal(kv.map.size - keysBefore, 0, 'Golden Soul claim must add zero persistent KV keys');

    // Cooldown enforced immediately
    const cBlocked = await soulsApi.onRequestPost({
      request: makeReq('/api/souls', { method: 'POST', cookie, body: { action: 'claim_golden_soul' } }),
      env,
    });
    assert.equal(cBlocked.status, 429);

    // Seed all 3 buffs and verify consumption on PUT /api/souls/:key
    const uRec = JSON.parse(await kv.get(`user:${key}`));
    uRec.shop.itemState.goldenFrenzyCharges = 3;
    uRec.shop.itemState.goldenEssenceX3 = true;
    uRec.shop.itemState.goldenGuaranteedChamp = true;
    await kv.put(`user:${key}`, JSON.stringify(uRec));

    // Roll 0.99 would miss normal 2% stage1, but goldenGuaranteedChamp forces stage1 pass (Karthus/Kalista/Viego)
    // Choose 0.45 for stage2 -> Karthus (+3 souls), then 0.99 for no Kindred hijack
    let idx = 0;
    const seq = [0.45, 0.99, 0.99, 0.99];
    Math.random = () => seq[idx++] ?? 0.99;
    nowMs += 2000;
    const r1 = await (await soulsApi.onRequestPut({
      request: makeReq('/api/souls/goldtarget%23euw', {
        method: 'PUT',
        cookie,
        body: { riotId: 'GoldTarget#EUW', region: 'euw', lastRitual: 'lantern', lastCrime: 'AFK' },
      }),
      env,
      params: { key: 'goldtarget%23euw' },
    })).json();
    assert.equal(r1.ok, true);
    assert.ok(r1.itemProcs.includes('golden_champ'), 'golden_champ must trigger');
    assert.ok(r1.itemProcs.includes('golden_essence_x3'), 'golden_essence_x3 must trigger');
    assert.ok(r1.itemProcs.includes('golden_frenzy'), 'golden_frenzy must trigger');
    assert.equal(r1.shop.itemState.goldenGuaranteedChamp, false);
    assert.equal(r1.shop.itemState.goldenEssenceX3, false);
    assert.equal(r1.shop.itemState.goldenFrenzyCharges, 2);
    assert.equal(r1.essenceGained, 6, '1 base * 3 (Gilded) * 2 (Frenzy) = 6 Ess');
    assert.equal(r1.bonusSouls, 6, 'Karthus 3 * 2 (Frenzy) = 6 Souls');

    // Offline persistence across simulated refresh + exact reward parity
    const mem = new Map();
    const gBox = {
      window: { SoulHarvester: {}, location: { protocol: 'file:', origin: 'null', pathname: '/index.html', search: '' }, addEventListener() {} },
      document: { getElementById: () => null, addEventListener() {} },
      localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) },
      Date, Math, Number, String, Boolean, Array, Object, RegExp, JSON, Promise, setTimeout, clearTimeout,
      setInterval: () => 0, clearInterval() {},
      fetch: () => Promise.resolve({ ok: false, json: () => Promise.resolve({}) }),
    };
    vm.createContext(gBox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/utils.js'), 'utf8'), gBox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/data.js'), 'utf8'), gBox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/items.js'), 'utf8'), gBox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui/shop.js'), 'utf8'), gBox);
    const gNs = gBox.window.SoulHarvester;
    const sc1 = new gNs.ShopController({ getAccountSouls: () => 0 });
    // Verify mutual-exclusion replacement: each new active Golden Soul buff replaces the previous one
    sc1.applyOfflineGoldenSoul('golden_frenzy');
    assert.equal(
      JSON.stringify(sc1.getGoldenBuffState()),
      JSON.stringify({ frenzyCharges: 3, essenceX3: false, guaranteedChamp: false }),
      'golden_frenzy must set 3 charges and clear other Golden buffs'
    );
    sc1.applyOfflineGoldenSoul('golden_champ');
    assert.equal(
      JSON.stringify(sc1.getGoldenBuffState()),
      JSON.stringify({ frenzyCharges: 0, essenceX3: false, guaranteedChamp: true }),
      'golden_champ must replace golden_frenzy'
    );
    sc1.applyOfflineGoldenSoul('golden_essence_x3');
    assert.equal(
      JSON.stringify(sc1.getGoldenBuffState()),
      JSON.stringify({ frenzyCharges: 0, essenceX3: true, guaranteedChamp: false }),
      'golden_essence_x3 must replace golden_champ'
    );
    // Simulate full page refresh by instantiating a brand new ShopController reading localStorage
    const sc2 = new gNs.ShopController({ getAccountSouls: () => 0 });
    assert.equal(
      JSON.stringify(sc2.getGoldenBuffState()),
      JSON.stringify({ frenzyCharges: 0, essenceX3: true, guaranteedChamp: false }),
      'Golden Soul buffs must persist across refresh'
    );
    const offRes = sc2.applyOfflineHarvest({ isChampion: false, ritualId: 'lantern', remainingBeforeReap: 14, priorAttempts: 0, hourlyLimit: 14, suppressOrbs: true });
    assert.equal(offRes.essenceGained, 3, 'Offline Gilded (3x) must equal 3 Ess');
    assert.equal(
      JSON.stringify(sc2.getGoldenBuffState()),
      JSON.stringify({ frenzyCharges: 0, essenceX3: false, guaranteedChamp: false })
    );
    // Verify Golden Frenzy flags soul doubling on offline harvest
    sc2.applyOfflineGoldenSoul('golden_frenzy');
    const offFrenzy = sc2.applyOfflineHarvest({ isChampion: false, ritualId: 'lantern', remainingBeforeReap: 14, priorAttempts: 0, hourlyLimit: 14, suppressOrbs: true });
    assert.equal(offFrenzy.essenceGained, 2, 'Offline Frenzy (2x) must equal 2 Ess');
    assert.equal(offFrenzy.goldenFrenzy, true, 'Offline harvest must flag goldenFrenzy so app.js doubles total harvest souls');
    assert.equal(sc2.getGoldenBuffState().frenzyCharges, 2);
  } finally {
    Math.random = origRandom;
    Date.now = origDateNow;
  }
});

await test('Golden Soul Controller: spawn, GSAP + fallback flight, claim, Essence badge & clean teardown', async () => {
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...cs) => cs.forEach((c) => set.add(c)),
      remove: (...cs) => cs.forEach((c) => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return Boolean(force);
      },
      contains: (c) => set.has(c),
    };
  };
  const makeEl = (tag, id = '') => {
    const el = {
      tagName: tag.toUpperCase(),
      id,
      className: '',
      textContent: '',
      innerHTML: '',
      title: '',
      width: 0,
      height: 0,
      offsetWidth: 260,
      offsetHeight: 50,
      offsetLeft: 0,
      offsetTop: 0,
      style: { setProperty() {}, getPropertyValue() { return ''; } },
      classList: makeClassList(),
      children: [],
      parentNode: null,
      listeners: {},
      setAttribute() {},
      getAttribute() { return null; },
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      getBoundingClientRect() { return { left: 200, top: 200, width: 104, height: 104, right: 304, bottom: 304 }; },
      appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
      removeChild(child) {
        const idx = this.children.indexOf(child);
        if (idx >= 0) this.children.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      getContext() {
        return {
          createRadialGradient: () => ({ addColorStop() {} }),
          fillRect() {},
          clearRect() {},
          save() {},
          restore() {},
          beginPath() {},
          moveTo() {},
          lineTo() {},
          arc() {},
          stroke() {},
          fill() {},
          drawImage() {},
          setTransform() {},
        };
      },
    };
    return el;
  };

  const byId = {
    'lantern-wrap': makeEl('button', 'lantern-wrap'),
    'lantern-svg': makeEl('svg', 'lantern-svg'),
    'golden-soul-screen-aura': makeEl('div', 'golden-soul-screen-aura'),
    'golden-soul-banner': makeEl('div', 'golden-soul-banner'),
    'golden-soul-buff-badge': makeEl('div', 'golden-soul-buff-badge'),
    'reap-submit-btn': makeEl('button', 'reap-submit-btn'),
  };
  const ctaRow = makeEl('div', 'reap-cta-row');
  ctaRow.appendChild(byId['reap-submit-btn']);
  const body = makeEl('body');
  const winListeners = {};
  const fakeWindow = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener(ev, fn) { (winListeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) {
      if (!winListeners[ev]) return;
      winListeners[ev] = winListeners[ev].filter((f) => f !== fn);
    },
  };

  let killedTimelines = 0;
  let timelineCalls = 0;
  const fakeGsap = {
    set() {},
    getProperty() { return 200; },
    to() { return { kill() {} }; },
    fromTo() { return { kill() {} }; },
    timeline() {
      timelineCalls += 1;
      const tl = {
        to() { return tl; },
        kill() { killedTimelines += 1; },
      };
      return tl;
    },
  };
  fakeWindow.gsap = fakeGsap;

  let buffState = { frenzyCharges: 0, essenceX3: false, guaranteedChamp: false };
  const fakeShop = {
    getGoldenBuffState: () => buffState,
    applyOfflineGoldenSoul: (buffId) => {
      if (buffId === 'golden_frenzy') buffState = { frenzyCharges: 3, essenceX3: false, guaranteedChamp: false };
      else if (buffId === 'golden_essence_x3') buffState = { frenzyCharges: 0, essenceX3: true, guaranteedChamp: false };
      else if (buffId === 'golden_champ') buffState = { frenzyCharges: 0, essenceX3: false, guaranteedChamp: true };
      return { bonusSouls: buffId === 'golden_souls_3' ? 3 : 0 };
    },
  };

  let rafSeq = 1;
  const lsMap = new Map();
  const box = {
    window: fakeWindow,
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, String(v)),
      removeItem: (k) => lsMap.delete(k),
    },
    document: {
      hidden: false,
      body,
      getElementById: (id) => byId[id] || null,
      createElement: (tag) => makeEl(tag),
    },
    requestAnimationFrame: () => rafSeq++,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    Date,
    Math,
    console,
  };
  fakeWindow.SoulHarvester = { utils: { escapeHtml: (s) => String(s), canUseRemoteHttp: () => false } };
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui/goldenSoul.js'), 'utf8'), box);

  const ctrl = new fakeWindow.SoulHarvester.GoldenSoulController({ shop: fakeShop });
  // First load of UTC day rolls ~2 min (110s-130s) and persists schedule
  assert.ok(ctrl.remainingMs >= 110000 && ctrl.remainingMs <= 130000, 'first spawn of day must be ~2 min');
  // Simulate claiming/completing an encounter -> next spawn must be ~7 min (6m-8m) and survive reload
  ctrl.remainingMs = ctrl.saveSchedule(ctrl.rollDelay(false));
  assert.ok(ctrl.remainingMs >= 360000 && ctrl.remainingMs <= 480000, 'repeat spawn must be 6-8 min (~7 min avg)');
  const ctrlReloaded = new fakeWindow.SoulHarvester.GoldenSoulController({ shop: fakeShop });
  assert.ok(ctrlReloaded.remainingMs >= 340000 && ctrlReloaded.remainingMs <= 480000, 'reload same day must keep ~7 min schedule, not reset to 2 min');

  ctrl.active = true;
  ctrl.isPreviewSpawn = true;
  ctrl.forcedBuffId = 'golden_frenzy';

  // GSAP spawn creates 270x270 local canvas inside golden-soul-orb
  ctrl.spawnOrb(200, 200);
  assert.ok(ctrl.activeOrbEl, 'spawnOrb must create activeOrbEl');
  assert.equal(ctrl.activeOrbEl.className, 'golden-soul-orb');
  const localCanvas = ctrl.activeOrbEl.children.find((ch) => ch.className === 'golden-soul-local-canvas');
  assert.ok(localCanvas, 'golden-soul-orb must contain localized canvas');
  assert.equal(localCanvas.width, 270);
  assert.equal(localCanvas.height, 270);
  assert.equal(timelineCalls, 1, 'GSAP timeline must be used when window.gsap is present');

  // Claim grants Golden Frenzy, displays full "Essence" label, toggles classes & button particle canvas
  ctrl.handleClaim(252, 252);
  assert.equal(ctrl.activeOrbEl, null, 'orb must be removed after claim');
  assert.ok(killedTimelines >= 1, 'GSAP timeline must be killed on cleanup');
  assert.ok(byId['golden-soul-buff-badge'].textContent.includes('Essence'), 'badge must say Essence');
  assert.ok(!/\bEss\b/.test(byId['golden-soul-buff-badge'].textContent), 'badge must not abbreviate Ess');
  assert.ok(byId['reap-submit-btn'].classList.contains('is-golden-buffed'), 'CTA must turn golden');
  assert.ok(byId['reap-submit-btn'].classList.contains('is-golden-frenzy'), 'CTA must enter frenzy state');
  assert.ok(body.classList.contains('golden-frenzy-active'), 'body must toggle golden-frenzy-active');
  assert.ok(ctaRow.children.some((ch) => ch.className === 'golden-btn-particle-canvas'), 'button particle canvas must mount in .reap-cta-row');
  assert.equal((winListeners.resize || []).length, 1, 'resize listener must attach once');

  // Full stop() cleanly tears down button canvas, resize listener, and frenzy classes
  ctrl.stop();
  assert.equal(ctrl.btnCanvas, null, 'btnCanvas must be cleared on stop');
  assert.ok(!ctaRow.children.some((ch) => ch.className === 'golden-btn-particle-canvas'), 'button particle canvas must be removed on stop');
  assert.equal((winListeners.resize || []).length, 0, 'resize listener must be removed on stop');
  assert.ok(!body.classList.contains('golden-frenzy-active'), 'body frenzy class must clear on stop');
  assert.ok(!byId['reap-submit-btn'].classList.contains('is-golden-frenzy'), 'CTA frenzy class must clear on stop');

  // Fallback flight path without window.gsap
  delete fakeWindow.gsap;
  ctrl.active = true;
  ctrl.spawnOrb(180, 180);
  assert.ok(ctrl.activeOrbEl, 'spawnOrb must work without window.gsap');
  assert.ok(ctrl.flightRafId, 'fallback rAF flight loop must start without window.gsap');
  ctrl.cleanupActive(false, true);
  assert.equal(ctrl.activeOrbEl, null, 'fallback orb must clean up cleanly');
});

await test('Fiddlesticks self-harvest curse: arms only on banish and is strictly one-shot', async () => {
  const ss = new Map();
  const fakeWindow = { SoulHarvester: {} };
  const box = {
    window: fakeWindow,
    sessionStorage: {
      getItem: (k) => (ss.has(k) ? ss.get(k) : null),
      setItem: (k, v) => ss.set(k, String(v)),
      removeItem: (k) => ss.delete(k),
    },
    document: { body: { classList: { add() {}, remove() {} } }, getElementById: () => null },
    setTimeout: () => 1,
    clearTimeout: () => {},
    Date,
    Math,
    console,
  };
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui/fiddlesticks.js'), 'utf8'), box);
  const fNs = fakeWindow.SoulHarvester;

  assert.equal(fNs.isFiddleSelfCurseArmed(), false, 'must start unarmed');

  const ctrl = new fNs.FiddlesticksController({});
  ctrl.ambushActive = true;
  ctrl.endAmbush('timeout');
  assert.equal(fNs.isFiddleSelfCurseArmed(), false, 'timeout must not arm curse');

  ctrl.ambushActive = true;
  ctrl.endAmbush('banished');
  assert.equal(fNs.isFiddleSelfCurseArmed(), true, 'banish must arm self-harvest curse');
  assert.equal(fNs.consumeFiddleSelfCurse(), true, 'first consume must return true');
  assert.equal(fNs.isFiddleSelfCurseArmed(), false, 'curse must be cleared after consume');
  assert.equal(fNs.consumeFiddleSelfCurse(), false, 'second consume must return false');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
