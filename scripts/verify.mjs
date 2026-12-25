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
  assert.equal(ns.getRitualWindowState(morde, Date.UTC(2026, 5, 10, 19, 59, 0)).unlocked, false);
  assert.equal(ns.getRitualWindowState(morde, Date.UTC(2026, 5, 11, 0, 0, 0)).unlocked, false);
  assert.equal(ns.isBlackMistSurgeActive(Date.UTC(2026, 5, 10, 20, 0, 0)), true);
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

  // Pin wall-clock Date.now inside sandbox outside Mordekaiser's 20:00-00:00 UTC window so test is time-independent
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

  // Non-preset custom crime text is omitted from public Discord embeds
  const customCrimeMeta = middlewareApi.buildEmbedMeta(
    new URL('https://soulharvester.org/?target=Teemo%23NA1&region=na&crime=Custom+spam+text')
  );
  assert.equal(customCrimeMeta.title, 'Soul Bounty: Teemo#NA1 [NA]');
  assert.equal(customCrimeMeta.description.includes('Custom'), false);
  assert.equal(customCrimeMeta.themeColor, '#2de2b3');
});

await test('Advanced achievements: Sovereign (7 Viego reaps), Twice Bound (50m), Encore, Dark Sovereign, Relentless & Twin Harvest (2x)', async () => {
  const kv = new MockKV();
  const env = { SOUL_KV: kv };
  const { cookie } = await signInWithDiscord(env, { id: '445566778899001122', username: 'MythicWarden', avatar: null });

  const origRandom = Math.random;
  const origNow = Date.now;
  // Pin timestamp inside 20:00–00:00 UTC Black Mist Surge (21:30 UTC), advancing past 550ms reap gap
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
    the_collector: 55,
    ludens_echo: 40,
    thornmail: 55,
    phantom_dancer: 35,
    infinity_edge: 130,
    rabadons_deathcap: 130,
    deaths_dance: 75,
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
  // 500 - (25 + 90 + 130) = 255 Essence remaining
  assert.equal(bought[2].shop.essence, 255, 'Expected clean Essence subtraction on purchases');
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

    // Sell Essence Reaver (50% of 25 = 12) to free a slot, then buy The Collector (50)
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

    // Verify Infinity Edge (6%) + Twin Harvest (1%) stack additively to 7% (strictly 2x, never 4x)
    const uTwin = JSON.parse(await kv.get('user:shoptester'));
    uTwin.achievements.twin_harvest = Date.now();
    await kv.put('user:shoptester', JSON.stringify(uTwin));

    // Roll 0.065 (>= 0.06 and < 0.07) -> hits the combined 7% band via Infinity Edge, capped at 2x
    let seqIdx = 0;
    const seq = [0.99, 0.99, 0.065]; // stage1 miss, kindred miss, single additive double roll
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
    assert.equal(ieBandRes.infinityEdgeCrit, true, 'Expected roll 0.065 (< 0.07 combined) to proc Infinity Edge');
    assert.equal(ieBandRes.twinHarvest, false, 'Expected roll 0.065 (>= 0.01) not to report Twin Harvest');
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

    // Roll 0.075 (>= 0.07) -> misses both
    await kv.put(`rate:hour:${hourBucket}:acct:shoptester`, '0');
    seqIdx = 0;
    const missSeq = [0.99, 0.99, 0.075]; // stage1 miss, kindred miss, single additive double roll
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
    assert.equal(missRes.twinHarvest, false, 'Expected roll 0.075 (>= 0.07) to miss Twin Harvest');
    assert.equal(missRes.infinityEdgeCrit, false, 'Expected roll 0.075 (>= 0.07) to miss Infinity Edge');
    assert.equal(missRes.bonusSouls, 1, 'Expected normal 1 soul on miss');
    assert.equal(missRes.essenceGained, 1, 'Expected normal 1 Essence on miss');

    // Verify Death's Dance 0.1% per reap & clock-hour rollover reset
    const curHour = Math.floor(Date.now() / (60 * 60 * 1000));
    const ddShop = sharedApi.normalizeShopState({
      essence: 0,
      ownedItems: ['deaths_dance'],
      equippedItems: ['deaths_dance'],
      itemState: { deathsDanceHourBucket: curHour, deathsDanceStacks: 5 },
    });
    assert.equal(sharedApi.getDeathsDanceRareBonus(ddShop, curHour * 3600000 + 1000), 0.005);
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
  assert.ok(reapStageSrc.includes("Thornmail (+5)"), 'Expected Thornmail bonus label on post-reap card');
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
  // 100 initial + 1 base Essence from firstReap + 12 (50% of 25) from single sell = 113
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
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
