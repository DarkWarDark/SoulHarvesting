/**
 * Cloudflare Pages Function: /api/souls
 * Global Sanctum Soul Ward (1h standard / 12h Kalista), 14/hr limit,
 * 2-stage weighted rare encounter RNG, and persistent Viego Ruined King Mode.
 */

import {
  HOUR_MS,
  BASE_RITUALS,
  STANDARD_RITUAL_IDS,
  VALID_REGIONS,
  ACHIEVEMENT_IDS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  getClientIp,
  hashActorIdentifier,
  enforceSameOrigin,
  sanitizeText,
  normalizeSoulKey,
  getHarvestDayKey,
  ensureDailyContract,
  advanceDailyContract,
  toPublicSoulRecord,
  normalizeAchievements,
  normalizeUserStats,
  computeNextDailyStreak,
  computeAchievementBonuses,
  normalizeShopState,
  getShopMaxEquipped,
  resolveHexplateState,
  isSennaUnlocked,
  hasEquippedItem,
  isMuramanaTransformed,
  MURAMANA_TRANSFORM_STACKS,
  MURAMANA_RARE_BONUS,
  MURAMANA_TWIN_CHANCE,
  HUBRIS_MAX_STACKS,
  HUBRIS_CRIT_PER_STACK,
  HUBRIS_KINDRED_PER_STACK,
  ARDENT_CENSER_WISP_ESSENCE,
  PHANTOM_DANCER_WISP_COOLDOWN_REDUCTION_MS,
  SERAPHS_TRIGGER_REAPS,
  getShopHourlyBonus,
  getUpgradeRareBonus,
  getUpgradeTwinChance,
  getDeathsDanceRareBonus,
  SENNA_SECOND_HALF_ESSENCE,
  SENNA_ENCOUNTER_BONUS_SOULS,
  DAILY_STREAK_BONUS_ESSENCE,
  getAchievementEssenceReward,
  normalizeRewardedAchievements,
  kvGetMany,
  acquireActorLock,
  tryConsumeHourlyQuota,
  refundHourlyQuota,
} from './_shared.js';
import { getAuthenticatedUserRecord } from './auth.js';
import { recordLeaderboardAndDaily } from './leaderboard.js';
import { appendFeedEvent } from './feed.js';
import { recordReapEvents } from './reaps.js';

const COOLDOWN_MS = 1 * HOUR_MS;
const KALISTA_COOLDOWN_MS = 12 * HOUR_MS;
const KARTHUS_BONUS_SOULS = 3;
const HOURLY_REAP_LIMIT = 14;
const BASE_ESSENCE_PER_REAP = 1;
const COLLECTOR_BONUS_ESSENCE = 3;
const THORNMAIL_BONUS_ESSENCE = 8;
const WISP_BASE_ESSENCE = 1;
const WISP_BASE_ESSENCE_CHANCE = 0.5;
const LUDENS_BONUS_ESSENCE = 2;
const INFINITY_EDGE_PROC_CHANCE = 0.07;
const COLLECTOR_TWIN_CHANCE = 0.01;
const RABADON_LAST_REAP_ESSENCE = 1;
const CULL_STEP_ESSENCE = 1;
const CULL_CASHOUT_ESSENCE = 10;
const FROZEN_HEART_WISP_ESSENCE = 3;
const FROZEN_HEART_RARE_BONUS = 0.015;
const SHADOWFLAME_TWIN_CHANCE = 0.03;
const SHADOWFLAME_SURGE_ESSENCE = 2;
const TRINITY_FORCE_BONUS_ESSENCE = 4;
const HEXPLATE_TWIN_CHANCE = 0.04;
const HEXPLATE_ESSENCE_SURGE = 3;
const HEXPLATE_SOUL_CONDUIT = 1;
const HEXPLATE_OMEN_RARE_BONUS = 0.03;
const HEXPLATE_MAX_CHARGES = 5;
const SUNDERED_SKY_RARE_BONUS = 0.01;
const SERVER_MIN_REAP_GAP_MS = 550;
const SOUL_TTL_SECONDS = 90 * 24 * 60 * 60;
const RATE_TTL_SECONDS = 65 * 60;
const WISP_COOLDOWN_MS = 110 * 1000;
const WISP_COOLDOWN_TTL_SECONDS = 120;
const WISP_BUFF_TTL_SECONDS = 24 * 60 * 60;

const RARE_BASE_CHANCE = 0.02;
const RARE_SURGE_CHANCE = 0.05;
const BLACK_MIST_SURGE_START_UTC = 18;
const BLACK_MIST_SURGE_END_UTC = 24;
const VIEGO_DOUBLE_CHANCE = 0.1;

const ENCOUNTER_POOL = [
  { id: 'kalista', weight: 100 },
  { id: 'karthus', weight: 100 },
  { id: 'viego', weight: 100 },
];

function isBlackMistSurgeActive(nowMs) {
  const hour = new Date(nowMs).getUTCHours();
  return hour >= BLACK_MIST_SURGE_START_UTC && hour < BLACK_MIST_SURGE_END_UTC;
}

function rollTwoStageEncounter(nowMs, opts = {}) {
  const baseChance = isBlackMistSurgeActive(nowMs) ? RARE_SURGE_CHANCE : RARE_BASE_CHANCE;
  const bonusChance = Number(opts.rareChanceBonus) || 0;
  const stage1Multiplier = Number(opts.stage1Multiplier) || 1;
  const stage1Chance = Math.min(0.5, Math.max(0, (baseChance + bonusChance) * stage1Multiplier));
  if (!opts.skipStage1 && Math.random() >= stage1Chance) return null;

  const allowViego = opts.allowViego !== false;
  const allowSenna = Boolean(opts.allowSenna);
  const pool = allowSenna ? [...ENCOUNTER_POOL, { id: 'senna', weight: 100 }] : ENCOUNTER_POOL;
  const eligible = pool.filter((e) => e && e.weight > 0 && (allowViego || e.id !== 'viego'));
  const totalWeight = eligible.reduce((sum, e) => sum + e.weight, 0);
  if (!eligible.length || totalWeight <= 0) return null;

  let roll = Math.random() * totalWeight;
  for (const entry of eligible) {
    roll -= entry.weight;
    if (roll < 0) return entry.id;
  }
  return eligible[eligible.length - 1].id;
}

async function getActorKey(request, env, authUserKey, fallbackReaperKey = null) {
    if (authUserKey) return `acct:${authUserKey.slice(0, 64)}`;
    const ip = getClientIp(request);
    if (ip) return `ip:${await hashActorIdentifier(ip, env)}`;
    if (fallbackReaperKey) return `reaper:${fallbackReaperKey.slice(0, 64)}`;
    return 'anon';
}

function getRecordShieldUntil(rec) {
  if (!rec) return 0;
  if (typeof rec.shieldUntil === 'number' && rec.shieldUntil > 0) return rec.shieldUntil;
  return typeof rec.reapedAt === 'number' ? rec.reapedAt + COOLDOWN_MS : 0;
}

function sanitizeRegion(raw) {
  const clean = sanitizeText(raw, 12).toLowerCase();
  return VALID_REGIONS.has(clean) ? clean : null;
}

function sanitizeRitual(raw) {
  const clean = sanitizeText(raw, 24).toLowerCase();
  return BASE_RITUALS.has(clean) ? clean : 'lantern';
}

async function readSoulRecord(kv, key) {
  try {
    const raw = await kv.get(`soul:${key}`);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_err) {
    return null;
  }
}

function parseViegoState(raw, hourBucket, usedThisHour, resetAt, hourlyLimit = HOURLY_REAP_LIMIT) {
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object' || !parsed.active || parsed.hourBucket !== hourBucket) {
      return null;
    }
    if (usedThisHour >= hourlyLimit) return null;
    return {
      active: true,
      hourBucket,
      resetAt,
      triggeredAt: typeof parsed.triggeredAt === 'number' ? parsed.triggeredAt : Date.now(),
      triggeredTarget: sanitizeText(parsed.triggeredTarget, 48) || null,
      doubleProcs: Math.max(0, parseInt(parsed.doubleProcs || '0', 10) || 0),
      reapsUnderViego: Math.max(0, parseInt(parsed.reapsUnderViego || '0', 10) || 0),
      remainingReaps: Math.max(0, hourlyLimit - usedThisHour),
    };
  } catch (_err) {
    return null;
  }
}

function inactiveViegoState(hourBucket, resetAt, remainingReaps) {
  return { active: false, hourBucket, resetAt, remainingReaps };
}

export async function handleSoulGet(request, env, keyParam) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const url = new URL(request.url);

  if (!keyParam && url.searchParams.get('status') === '1') {
    const now = Date.now();
    const hourBucket = Math.floor(now / HOUR_MS);
    const resetAt = (hourBucket + 1) * HOUR_MS;
    const activeUser = await getAuthenticatedUserRecord(request, kv);
    const unlockedSenna = isSennaUnlocked(activeUser);
    const bonuses = computeAchievementBonuses(
      activeUser && activeUser.achievements,
      activeUser && activeUser.stats,
      { unlockedSenna }
    );
    let userShop = activeUser
      ? normalizeShopState({ ...(activeUser.shop || {}), unlockedSenna }, activeUser.upgrades)
      : normalizeShopState(null);
    if (activeUser && hasEquippedItem(userShop, 'experimental_hexplate')) {
      const alt = resolveHexplateState(userShop.itemState, now);
      if (alt.changed) {
        userShop = normalizeShopState({ ...userShop, itemState: alt.itemState }, userShop.upgrades);
        await kv.put(
          `user:${activeUser.usernameKey}`,
          JSON.stringify({ ...activeUser, shop: userShop, upgrades: userShop.upgrades })
        );
      }
    }
    const shopHourlyBonus = getShopHourlyBonus(userShop);
    const hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
      const actorKey = await getActorKey(
          request,
          env,
          activeUser && activeUser.usernameKey,
          normalizeSoulKey(url.searchParams.get('reaper')) || null
      );
    const [rawUsed, rawViego, rawWispBuff] = await kvGetMany(kv, [
      `rate:hour:${hourBucket}:${actorKey}`,
      `viego:hour:${hourBucket}:${actorKey}`,
      `wisp:buff:${actorKey}`,
    ]);
    const usedThisHour = Math.max(0, parseInt(rawUsed || '0', 10) || 0);
    const viegoState = parseViegoState(rawViego, hourBucket, usedThisHour, resetAt, hourlyLimit);
    const activeStats = activeUser ? normalizeUserStats(activeUser.stats) : null;
    const dailyContract = activeUser ? ensureDailyContract(activeUser.dailyContract, now).contract : null;

    return jsonResponse({
      hourly: { used: usedThisHour, limit: hourlyLimit, resetAt, hourBucket },
      viego: viegoState || inactiveViegoState(hourBucket, resetAt, Math.max(0, hourlyLimit - usedThisHour)),
      wispEmpowered: rawWispBuff === '1',
      wispCount: activeStats ? activeStats.wispCount : 0,
      blackMistSurge: isBlackMistSurgeActive(now),
      bonuses,
      unlockedSenna,
      shop: activeUser ? userShop : null,
      dailyContract,
      maxEquipped: activeUser ? getShopMaxEquipped(activeUser) : 3,
      shopHourlyBonus,
      scope: 'global',
    });
  }

  const key = normalizeSoulKey(
    keyParam || url.searchParams.get('q') || url.searchParams.get('key') || ''
  );
  if (!key) return jsonResponse({ error: 'missing_key', scope: 'global' }, 400);

  const publicRecord = toPublicSoulRecord(await readSoulRecord(kv, key), COOLDOWN_MS);
  return jsonResponse({
    key,
    record: publicRecord,
    records: publicRecord ? [publicRecord] : [],
    scope: 'global',
  });
}

export async function handleSoulPut(request, env, keyParam) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const originErr = enforceSameOrigin(request);
  if (originErr) return originErr;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const url = new URL(request.url);
  const key = normalizeSoulKey(
    keyParam || url.searchParams.get('key') || body.key || body.riotId || ''
  );
  const riotId = sanitizeText(body.riotId, 48);
  if (!key || !riotId) return jsonResponse({ error: 'missing_target', scope: 'global' }, 400);

  const now = Date.now();
  const [existing, activeUser] = await Promise.all([
    readSoulRecord(kv, key),
    getAuthenticatedUserRecord(request, kv),
  ]);

  // 1. Enforce active Soul Shield before consuming hourly quota
  if (existing) {
    const shieldUntil = getRecordShieldUntil(existing);
    if (shieldUntil > now) {
      return jsonResponse(
        {
          error: 'shielded',
          record: toPublicSoulRecord({ ...existing, shieldUntil }, COOLDOWN_MS),
          remainingMs: shieldUntil - now,
          scope: 'global',
        },
        409
      );
    }
  }

  // 2. Load authenticated user bonuses, enforce hourly limit & load persistent Viego state
  const sennaUnlocked = isSennaUnlocked(activeUser);
  let bonuses = computeAchievementBonuses(
    activeUser && activeUser.achievements,
    activeUser && activeUser.stats,
    { unlockedSenna: sennaUnlocked }
  );
  let userShop = activeUser
    ? normalizeShopState({ ...(activeUser.shop || {}), unlockedSenna: sennaUnlocked }, activeUser.upgrades)
    : normalizeShopState(null);
  let shopHourlyBonus = getShopHourlyBonus(userShop);
  let hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
  const effectiveCooldownMs = Math.max(5 * 60 * 1000, COOLDOWN_MS - bonuses.shieldReductionMs);

  const authUserKey = activeUser && activeUser.usernameKey ? activeUser.usernameKey : null;
  const reaperKey = authUserKey || normalizeSoulKey(body.lastReaperKey) || null;
  const hourBucket = Math.floor(now / HOUR_MS);
  const resetAt = (hourBucket + 1) * HOUR_MS;
  const actorKey = await getActorKey(request, env, authUserKey, reaperKey);
  const gapKey = `gap:reap:${actorKey}`;
  const rateKey = `rate:hour:${hourBucket}:${actorKey}`;
  const viegoKey = `viego:hour:${hourBucket}:${actorKey}`;
  const wispBuffKey = `wisp:buff:${actorKey}`;

  // Single atomic lock + 550ms minimum gap (1 write, 0 extra reads, auto-expires — no DELETE needed)
  const lockAcquired = await acquireActorLock(kv, gapKey, SERVER_MIN_REAP_GAP_MS);
  if (!lockAcquired) {
    return jsonResponse(
      {
        error: 'rate_limited',
        message: 'Too fast — wait a moment before harvesting again.',
        retryAfterMs: SERVER_MIN_REAP_GAP_MS,
        scope: 'global',
      },
      429
    );
  }

  // Atomically claim 1 hourly quota slot in parallel with Viego/Wisp reads (saves 1 DB read per reap; refunded if Kalista intervenes)
  const [quotaClaim, [rawViego, rawWispBuff]] = await Promise.all([
    tryConsumeHourlyQuota(kv, rateKey, hourlyLimit, RATE_TTL_SECONDS),
    kvGetMany(kv, [viegoKey, wispBuffKey]),
  ]);
  if (!quotaClaim.ok) {
    return jsonResponse(
      {
        error: 'hourly_limit',
        limit: hourlyLimit,
        used: hourlyLimit,
        resetAt,
        retryAfterMs: Math.max(1000, resetAt - now),
        scope: 'global',
      },
      429
    );
  }
  const hasWispBuff = rawWispBuff === '1';
  const nextUsed = quotaClaim.used;
  const usedThisHour = Math.max(0, nextUsed - 1);

  const activeViego = parseViegoState(rawViego, hourBucket, usedThisHour, resetAt, hourlyLimit);
  const region = sanitizeRegion(body.region) || (existing && existing.region) || null;
  const lastCrime = sanitizeText(body.lastCrime, 160) || (existing && existing.lastCrime) || '';
  const lastRitual = sanitizeRitual(body.lastRitual);
  const remainingBeforeReap = Math.max(0, hourlyLimit - usedThisHour);
  let remainingAfterReap = Math.max(0, hourlyLimit - nextUsed);
  let updatedUserRecord = activeUser ? { ...activeUser } : null;
  const deathsDanceRareBonus = getDeathsDanceRareBonus(userShop, now);
  const upgradeRareBonus = getUpgradeRareBonus(userShop);
  let hexplateMode = '';
  if (updatedUserRecord && hasEquippedItem(userShop, 'experimental_hexplate')) {
    const altRes = resolveHexplateState(userShop.itemState, now);
    hexplateMode = altRes.mode;
    if (altRes.changed) {
      userShop = normalizeShopState({ ...userShop, itemState: altRes.itemState }, userShop.upgrades);
    }
  }
  const hasFrozenHeartBuff = Boolean(updatedUserRecord && userShop.itemState.frozenHeartRareBuff);
  const hasSunderedSky = Boolean(updatedUserRecord && hasEquippedItem(userShop, 'sundered_sky'));
  const hasEquippedMuramana = Boolean(updatedUserRecord && hasEquippedItem(userShop, 'muramana'));
  const hasTransformedMuramana = Boolean(hasEquippedMuramana && isMuramanaTransformed(userShop));
  const hasHubris = Boolean(updatedUserRecord && hasEquippedItem(userShop, 'hubris'));
  const hubrisStacksBefore = hasHubris
    ? Math.max(0, Math.min(HUBRIS_MAX_STACKS, Math.floor(Number(userShop.itemState.hubrisStacks) || 0)))
    : 0;
  const hubrisCritChance = hasHubris ? Number((hubrisStacksBefore * HUBRIS_CRIT_PER_STACK).toFixed(6)) : 0;
  const hubrisKindredBonus = hasHubris ? Number((hubrisStacksBefore * HUBRIS_KINDRED_PER_STACK).toFixed(6)) : 0;
  const isSunderedSkyOpener = Boolean(
    hasSunderedSky &&
    userShop.itemState.sunderedSkyLastHour !== hourBucket
  );
  const hexplateOmenBonus = hexplateMode === 'omen_pulse' ? HEXPLATE_OMEN_RARE_BONUS : 0;
  const totalStage1RareBonus =
    bonuses.rareChanceBonus +
    upgradeRareBonus +
    deathsDanceRareBonus +
    (hasFrozenHeartBuff ? FROZEN_HEART_RARE_BONUS : 0) +
    hexplateOmenBonus +
    (hasSunderedSky ? SUNDERED_SKY_RARE_BONUS : 0) +
    (hasTransformedMuramana ? MURAMANA_RARE_BONUS : 0);
  const itemProcs = [];

  let isKarthusRequiem = false;
  let isViegoTriggered = false;
  let isViegoDouble = false;
  let isViegoEnded = false;
  let isSennaAbsolution = false;
  let isTwinHarvest = false;
  let isSunderedSkyProc = false;
  let nextViegoState = null;
  let bonusSouls = 1;
  const newlyUnlocked = [];

  function applyAchievementUnlocks(userRec, candidateIds, ts) {
    if (!userRec || !candidateIds.length) return userRec;
    const achMap = normalizeAchievements(userRec.achievements);
    const rewardedSet = new Set(normalizeRewardedAchievements(userRec.rewardedAchievements));
    let changed = false;
    let achEssence = 0;
    for (const id of candidateIds) {
      if (id && !achMap[id]) {
        achMap[id] = ts;
        newlyUnlocked.push(id);
        if (!rewardedSet.has(id)) {
          rewardedSet.add(id);
          achEssence += getAchievementEssenceReward(id);
        }
        changed = true;
      }
    }
    if (!changed) return userRec;
    if (achEssence > 0) {
      userShop = normalizeShopState(
        {
          ...userShop,
          essence: userShop.essence + achEssence,
        },
        userShop.upgrades
      );
    }
    return {
      ...userRec,
      achievements: achMap,
      rewardedAchievements: Array.from(rewardedSet),
      shop: userShop,
      upgrades: userShop.upgrades,
    };
  }

  const KINDRED_NORMAL_CHANCE = 0.005;
  const KINDRED_BOSS_HIJACK_CHANCE = 0.08;
  const KINDRED_VIEGO_ACTIVE_CHANCE = 0.01;

  function rollKindredSeparate(encounter, isUnderViego) {
    const baseChance = isUnderViego
      ? KINDRED_VIEGO_ACTIVE_CHANCE
      : encounter === 'karthus' || encounter === 'kalista' || encounter === 'viego'
        ? KINDRED_BOSS_HIJACK_CHANCE
        : KINDRED_NORMAL_CHANCE;
    const chance = Math.min(0.95, baseChance + hubrisKindredBonus);
    return Math.random() < chance;
  }

  let rolledEncounter = null;
  const hasGoldenChamp = Boolean(updatedUserRecord && userShop.itemState && userShop.itemState.goldenGuaranteedChamp);
  if (!activeViego) {
    rolledEncounter = rollTwoStageEncounter(now, {
      allowViego: remainingAfterReap > 0,
      allowSenna: sennaUnlocked,
      rareChanceBonus: totalStage1RareBonus,
      stage1Multiplier: isSunderedSkyOpener ? 2 : 1,
      skipStage1: hasGoldenChamp,
    });
    if (hasGoldenChamp && updatedUserRecord && rolledEncounter) {
      userShop = normalizeShopState(
        {
          ...userShop,
          itemState: { ...userShop.itemState, goldenGuaranteedChamp: false },
        },
        userShop.upgrades
      );
      itemProcs.push('golden_champ');
    }
    if (hasFrozenHeartBuff && updatedUserRecord) {
      userShop = normalizeShopState(
        {
          ...userShop,
          itemState: { ...userShop.itemState, frozenHeartRareBuff: false },
        },
        userShop.upgrades
      );
      if (rolledEncounter) itemProcs.push('frozen_heart_rare');
    }
    if (hexplateMode === 'omen_pulse' && rolledEncounter) {
      itemProcs.push('hexplate_omen');
    }
    if (hasSunderedSky && !isSunderedSkyOpener && rolledEncounter) {
      itemProcs.push('sundered_sky_passive');
    }
    if (hasTransformedMuramana && rolledEncounter) {
      itemProcs.push('muramana_encounter');
    }
  }

  // Separate, independent Kindred wildcard roll (bypasses Viego lock & never dilutes Kalista/Karthus/Viego odds)
  if (rollKindredSeparate(rolledEncounter, Boolean(activeViego))) {
    const kindredInterrupted = activeViego ? 'viego' : rolledEncounter || 'normal';
    const kindredCancelledChampion =
      kindredInterrupted === 'karthus' || kindredInterrupted === 'kalista' || kindredInterrupted === 'viego';
    const kindredWrites = [];
    if (activeViego && typeof kv.delete === 'function') {
      kindredWrites.push(kv.delete(viegoKey));
    }
    let nextStats = null;
    let kindredEssenceGained = 0;
    if (updatedUserRecord) {
      const prevStats = normalizeUserStats(updatedUserRecord.stats);
      nextStats = { ...prevStats, kindredWitnessed: true };
      const nextItemState = { ...userShop.itemState };
      if (hasEquippedItem(userShop, 'thornmail')) {
        kindredEssenceGained += THORNMAIL_BONUS_ESSENCE;
        itemProcs.push('thornmail');
      }
      if (hasEquippedItem(userShop, 'deaths_dance')) {
        const prevStacks = nextItemState.deathsDanceHourBucket === hourBucket ? nextItemState.deathsDanceStacks : 0;
        nextItemState.deathsDanceHourBucket = hourBucket;
        nextItemState.deathsDanceStacks = prevStacks + 1;
        itemProcs.push('deaths_dance');
      }
      if (hasHubris) {
        if (hubrisStacksBefore >= HUBRIS_MAX_STACKS) {
          nextItemState.hubrisStacks = 5;
          itemProcs.push('hubris_drop_5');
        } else {
          nextItemState.hubrisStacks = 0;
          itemProcs.push('hubris_drop_0');
        }
      }
      userShop = normalizeShopState(
        {
          ...userShop,
          essence: userShop.essence + kindredEssenceGained,
          itemState: nextItemState,
        },
        userShop.upgrades
      );
      updatedUserRecord = { ...updatedUserRecord, stats: nextStats, shop: userShop, upgrades: userShop.upgrades, unlockedSenna: sennaUnlocked };
      if (kindredCancelledChampion) {
        updatedUserRecord = applyAchievementUnlocks(
          updatedUserRecord,
          [ACHIEVEMENT_IDS.LAMBS_DENIAL],
          now
        );
      }
      bonuses = computeAchievementBonuses(updatedUserRecord.achievements, nextStats, {
        unlockedSenna: sennaUnlocked,
      });
      hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
      remainingAfterReap = Math.max(0, hourlyLimit - nextUsed);
      kindredWrites.push(kv.put(`user:${updatedUserRecord.usernameKey}`, JSON.stringify(updatedUserRecord)));
    }
    await Promise.all(kindredWrites);
    const feed = await appendFeedEvent(kv, {
      region: region || 'NA',
      ritualId: 'kindred_respite',
      crime: "Denied by Kindred's Respite (+0)",
      now,
    }).catch(() => null);

    return jsonResponse({
      ok: true,
      bundled: true,
      kindredDenied: true,
      kindredInterrupted,
      bonusSouls: 0,
      essenceGained: kindredEssenceGained,
      itemProcs,
      shop: updatedUserRecord ? userShop : null,
      newlyUnlocked,
      bonuses,
      stats: nextStats,
      hourly: { used: nextUsed, limit: hourlyLimit, resetAt },
      viego: inactiveViegoState(hourBucket, resetAt, remainingAfterReap),
      feed,
      scope: 'global',
    });
  }

  if (activeViego) {
    const echoChance = Math.min(0.5, VIEGO_DOUBLE_CHANCE + (bonuses.viegoEchoBonus || 0));
    isViegoDouble = Math.random() < echoChance;
    bonusSouls = isViegoDouble ? 2 : 1;
    const stillActive = remainingAfterReap > 0;
    isViegoEnded = !stillActive;
    nextViegoState = {
      active: stillActive,
      hourBucket,
      resetAt,
      triggeredAt: activeViego.triggeredAt,
      triggeredTarget: activeViego.triggeredTarget,
      doubleProcs: activeViego.doubleProcs + (isViegoDouble ? 1 : 0),
      reapsUnderViego: activeViego.reapsUnderViego + 1,
      remainingReaps: remainingAfterReap,
    };
  } else {
    const encounter = rolledEncounter;

    if (encounter === 'kalista') {
      const kalistaRecord = {
        key,
        riotId,
        region,
        reapedAt: existing && typeof existing.reapedAt === 'number' ? existing.reapedAt : now,
        shieldUntil: now + KALISTA_COOLDOWN_MS,
        shieldType: 'kalista',
        protectedBy: 'kalista',
        protectedAt: now,
        reapCount: existing && typeof existing.reapCount === 'number' ? existing.reapCount : 0,
        lastCrime: (existing && existing.lastCrime) || lastCrime,
        lastRitual: (existing && existing.lastRitual) || lastRitual,
        lastReaperKey: existing ? existing.lastReaperKey || null : null,
        lastReaperRiotId: existing ? existing.lastReaperRiotId || null : null,
        lastReaperRegion: existing ? existing.lastReaperRegion || null : null,
      };

      const kalWrites = [
        kv.put(`soul:${key}`, JSON.stringify(kalistaRecord), { expirationTtl: SOUL_TTL_SECONDS }),
        refundHourlyQuota(kv, rateKey),
      ];
      let nextStats = null;
      let kalEssenceGained = 0;

      if (updatedUserRecord) {
        const prevStats = normalizeUserStats(updatedUserRecord.stats);
        nextStats = {
          ...prevStats,
          kalistaStreak: prevStats.kalistaStreak + 1,
          karthusStreak: 0,
        };
        if (hasEquippedItem(userShop, 'thornmail')) {
          kalEssenceGained += THORNMAIL_BONUS_ESSENCE;
          itemProcs.push('thornmail');
        }
        userShop = normalizeShopState(
          {
            ...userShop,
            essence: userShop.essence + kalEssenceGained,
          },
          userShop.upgrades
        );
        updatedUserRecord = { ...updatedUserRecord, stats: nextStats, shop: userShop, upgrades: userShop.upgrades, unlockedSenna: sennaUnlocked };
        const kalCandidates = [ACHIEVEMENT_IDS.OATHSWORN_PIERCER];
        if (nextStats.kalistaStreak >= 2) kalCandidates.push(ACHIEVEMENT_IDS.TWICE_BOUND);
        updatedUserRecord = applyAchievementUnlocks(updatedUserRecord, kalCandidates, now);
        bonuses = computeAchievementBonuses(updatedUserRecord.achievements, nextStats, {
          unlockedSenna: sennaUnlocked,
        });
        hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
        kalWrites.push(kv.put(`user:${updatedUserRecord.usernameKey}`, JSON.stringify(updatedUserRecord)));
      }

      await Promise.all(kalWrites);
      const feed = await appendFeedEvent(kv, {
        region: region || 'NA',
        ritualId: 'kalista_save',
        crime: 'Saved by Kalista (12h Ward)',
        now,
      }).catch(() => null);

      return jsonResponse({
        ok: true,
        bundled: true,
        kalistaSaved: true,
        essenceGained: kalEssenceGained,
        itemProcs,
        shop: updatedUserRecord ? userShop : null,
        newlyUnlocked,
        bonuses,
        stats: nextStats,
        record: toPublicSoulRecord(kalistaRecord, COOLDOWN_MS),
        hourly: { used: usedThisHour, limit: hourlyLimit, resetAt },
        viego: inactiveViegoState(hourBucket, resetAt, Math.max(0, hourlyLimit - usedThisHour)),
        feed,
        scope: 'global',
      });
    }

    if (encounter === 'karthus') {
      isKarthusRequiem = true;
      bonusSouls = KARTHUS_BONUS_SOULS;
    } else if (encounter === 'senna') {
      isSennaAbsolution = true;
      bonusSouls += SENNA_ENCOUNTER_BONUS_SOULS;
    } else if (encounter === 'viego') {
      isViegoTriggered = true;
      nextViegoState = {
        active: remainingAfterReap > 0,
        hourBucket,
        resetAt,
        triggeredAt: now,
        triggeredTarget: riotId,
        doubleProcs: 0,
        reapsUnderViego: 0,
        remainingReaps: remainingAfterReap,
      };
      isViegoEnded = !nextViegoState.active;
    }
  }

  // Mist Essence & Shop item procs (strict 2x cap; Twin Harvest 1% + Infinity Edge 6% = 7% additive chance)
  let essenceGained = BASE_ESSENCE_PER_REAP;
  let isInfinityEdgeCrit = false;
  let isMuramanaTransformedNow = false;

  if (updatedUserRecord) {
    const nextItemState = { ...userShop.itemState };

    if (hasEquippedItem(userShop, 'essence_reaver')) {
      const nextCount = (nextItemState.essenceReaverCount || 0) + 1;
      if (nextCount >= 3) {
        essenceGained += 1;
        nextItemState.essenceReaverCount = 0;
        itemProcs.push('essence_reaver');
      } else {
        nextItemState.essenceReaverCount = nextCount;
        itemProcs.push('essence_reaver_stack');
      }
    }

    if (hasEquippedItem(userShop, 'the_collector') && remainingBeforeReap <= 2) {
      essenceGained += COLLECTOR_BONUS_ESSENCE;
      itemProcs.push('the_collector');
    }

    if (hasEquippedItem(userShop, 'rabadons_deathcap') && remainingBeforeReap <= 2) {
      itemProcs.push('rabadons_deathcap');
      if (remainingBeforeReap <= 1) {
        essenceGained += RABADON_LAST_REAP_ESSENCE;
        itemProcs.push('rabadons_deathcap_ess');
      }
    }

    if (sennaUnlocked && usedThisHour >= Math.floor(hourlyLimit / 2)) {
      essenceGained += SENNA_SECOND_HALF_ESSENCE;
      itemProcs.push('senna_absolution');
    }

    if (
      hasEquippedItem(userShop, 'thornmail') &&
      (isKarthusRequiem || isViegoTriggered || isSennaAbsolution)
    ) {
      essenceGained += THORNMAIL_BONUS_ESSENCE;
      itemProcs.push('thornmail');
    }

    if (hasEquippedItem(userShop, 'seraphs_embrace')) {
      const nextSeraphs = (nextItemState.seraphsCount || 0) + 1;
      if (nextSeraphs >= SERAPHS_TRIGGER_REAPS) {
        bonusSouls += 1;
        nextItemState.seraphsCount = 0;
        itemProcs.push('seraphs_embrace');
      } else {
        nextItemState.seraphsCount = nextSeraphs;
        itemProcs.push('seraphs_stack');
      }
    }

    if (hasEquippedItem(userShop, 'deaths_dance')) {
      const prevStacks = nextItemState.deathsDanceHourBucket === hourBucket ? nextItemState.deathsDanceStacks : 0;
      nextItemState.deathsDanceHourBucket = hourBucket;
      nextItemState.deathsDanceStacks = prevStacks + 1;
      itemProcs.push('deaths_dance');
    }

    // Manamune -> Muramana: +1 stack per valid harvest; transforms at 25/25 (+1 Ess every 2nd harvest, +1% rare, +1% Twin)
    if (hasEquippedMuramana) {
      if ((nextItemState.muramanaStacks || 0) < MURAMANA_TRANSFORM_STACKS) {
        const nextMuramana = (nextItemState.muramanaStacks || 0) + 1;
        nextItemState.muramanaStacks = nextMuramana;
        if (nextMuramana >= MURAMANA_TRANSFORM_STACKS) {
          isMuramanaTransformedNow = true;
          itemProcs.push('muramana_transform');
        } else {
          itemProcs.push('muramana_stack');
        }
      } else if (nextItemState.muramanaParity) {
        nextItemState.muramanaParity = false;
        essenceGained += 1;
        itemProcs.push('muramana_essence');
      } else {
        nextItemState.muramanaParity = true;
        itemProcs.push('muramana_charge');
      }
    }

    // Cull: +1 Ess every 5th harvest (always active); +10 Ess 1x-per-account cashout at 15 reaps
    if (hasEquippedItem(userShop, 'cull')) {
      const nextCull = (nextItemState.cullCount || 0) + 1;
      nextItemState.cullCount = nextCull;
      if (!nextItemState.cullClaimed && nextCull >= 15) {
        essenceGained += CULL_CASHOUT_ESSENCE;
        nextItemState.cullClaimed = true;
        itemProcs.push('cull_cashout');
      } else if (nextCull % 5 === 0) {
        essenceGained += CULL_STEP_ESSENCE;
        itemProcs.push('cull');
      } else {
        itemProcs.push('cull_stack');
      }
    }

    // Shadowflame: +2 bonus Mist Essence on Realm of Death during Black Mist Surge (18:00-00:00 UTC)
    if (hasEquippedItem(userShop, 'shadowflame') && isBlackMistSurgeActive(now) && lastRitual === 'realm_of_death') {
      essenceGained += SHADOWFLAME_SURGE_ESSENCE;
      itemProcs.push('shadowflame_surge');
    }

    // Trinity Force: 3 distinct standard rituals in a row grants +4 bonus Mist Essence
    if (hasEquippedItem(userShop, 'trinity_force') && STANDARD_RITUAL_IDS.includes(lastRitual)) {
      const hist = Array.isArray(nextItemState.trinityHistory)
        ? nextItemState.trinityHistory.filter((r) => STANDARD_RITUAL_IDS.includes(r))
        : [];
      if (hist.includes(lastRitual)) {
        nextItemState.trinityHistory = [lastRitual];
        itemProcs.push('trinity_stack');
      } else {
        hist.push(lastRitual);
        if (hist.length >= 3) {
          essenceGained += TRINITY_FORCE_BONUS_ESSENCE;
          nextItemState.trinityHistory = [];
          itemProcs.push('trinity_force');
        } else {
          nextItemState.trinityHistory = hist;
          itemProcs.push('trinity_stack');
        }
      }
    }

    // Hextech Hexplate active charge modes (first 5 valid harvests of the clock hour)
    if (hasEquippedItem(userShop, 'experimental_hexplate') && nextItemState.hexplateChargesUsed < HEXPLATE_MAX_CHARGES) {
      if (hexplateMode === 'essence_surge') {
        essenceGained += HEXPLATE_ESSENCE_SURGE;
        nextItemState.hexplateChargesUsed = (nextItemState.hexplateChargesUsed || 0) + 1;
        itemProcs.push('hexplate_essence');
      } else if (hexplateMode === 'soul_conduit') {
        bonusSouls += HEXPLATE_SOUL_CONDUIT;
        nextItemState.hexplateChargesUsed = (nextItemState.hexplateChargesUsed || 0) + 1;
        itemProcs.push('hexplate_soul');
      }
    }

    if (hasHubris) {
      let hubrisEssBonus = hubrisStacksBefore >= 6 ? 1 : 0;
      if (isKarthusRequiem || isViegoTriggered || isSennaAbsolution) {
        hubrisEssBonus += Math.floor(hubrisStacksBefore / 2);
      }
      if (hubrisEssBonus > 0) {
        essenceGained += hubrisEssBonus;
        itemProcs.push('hubris_payout');
      }
      nextItemState.hubrisStacks = Math.min(HUBRIS_MAX_STACKS, hubrisStacksBefore + 1);
      itemProcs.push('hubris_stack');
    }

    if (isSunderedSkyOpener) {
      nextItemState.sunderedSkyLastHour = hourBucket;
    }

    if (nextItemState.goldenEssenceX3) {
      essenceGained *= 3;
      nextItemState.goldenEssenceX3 = false;
      itemProcs.push('golden_essence_x3');
    }

    userShop = normalizeShopState(
      {
        ...userShop,
        itemState: nextItemState,
      },
      userShop.upgrades
    );
  }

  // Twin Soul / Double-Harvest (strictly capped at 2x total multiplier across all sources)
  const hasInfinityEdge = Boolean(updatedUserRecord && hasEquippedItem(userShop, 'infinity_edge'));
  const hasCollector = Boolean(updatedUserRecord && hasEquippedItem(userShop, 'the_collector'));
  const hasShadowflame = Boolean(updatedUserRecord && hasEquippedItem(userShop, 'shadowflame'));
  const hasAltTwinFlux = Boolean(
    updatedUserRecord &&
    hasEquippedItem(userShop, 'experimental_hexplate') &&
    hexplateMode === 'twin_flux'
  );
  const twinChance = bonuses.twinHarvestChance || 0;
  const upgradeTwinChance = updatedUserRecord ? getUpgradeTwinChance(userShop) : 0;
  const ieChance = hasInfinityEdge ? INFINITY_EDGE_PROC_CHANCE : 0;
  const collectorChance = hasCollector ? COLLECTOR_TWIN_CHANCE : 0;
  const sfChance = hasShadowflame ? SHADOWFLAME_TWIN_CHANCE : 0;
  const altTwinChance = hasAltTwinFlux ? HEXPLATE_TWIN_CHANCE : 0;
  const muramanaTwinChance = hasTransformedMuramana ? MURAMANA_TWIN_CHANCE : 0;
  const combinedDoubleChance = twinChance + upgradeTwinChance + ieChance + collectorChance + sfChance + altTwinChance + muramanaTwinChance + hubrisCritChance;

  if (isSunderedSkyOpener) {
    bonusSouls *= 2;
    essenceGained *= 2;
    isSunderedSkyProc = true;
    isTwinHarvest = true;
    itemProcs.push('sundered_sky');
  } else if (combinedDoubleChance > 0) {
    const doubleRoll = Math.random();
    if (doubleRoll < combinedDoubleChance) {
      bonusSouls *= 2;
      essenceGained *= 2;
      if (hasSunderedSky) {
        essenceGained += 1;
        itemProcs.push('sundered_sky_crit');
      }
      if (doubleRoll < twinChance) {
        isTwinHarvest = true;
      } else if (doubleRoll < twinChance + upgradeTwinChance) {
        isTwinHarvest = true;
      } else if (doubleRoll < twinChance + upgradeTwinChance + ieChance) {
        isInfinityEdgeCrit = true;
      } else {
        isTwinHarvest = true;
      }
      itemProcs.push('twin_harvest');
      if (hasInfinityEdge) itemProcs.push('infinity_edge');
      if (hasCollector) itemProcs.push('the_collector_crit');
      if (hasShadowflame) itemProcs.push('shadowflame');
      if (hasAltTwinFlux) itemProcs.push('hexplate_twin');
      if (hasTransformedMuramana) itemProcs.push('muramana_twin');
      if (hasHubris && hubrisStacksBefore > 0) itemProcs.push('hubris_crit');
    }
  }

  // Golden Frenzy (5% Golden Soul jackpot): next 3 harvests grant 2x Souls & 2x Mist Essence
  if (updatedUserRecord && userShop.itemState && userShop.itemState.goldenFrenzyCharges > 0) {
    bonusSouls *= 2;
    essenceGained *= 2;
    userShop = normalizeShopState(
      {
        ...userShop,
        itemState: {
          ...userShop.itemState,
          goldenFrenzyCharges: Math.max(0, userShop.itemState.goldenFrenzyCharges - 1),
        },
      },
      userShop.upgrades
    );
    itemProcs.push('golden_frenzy');
  }
  const prevUserStats = updatedUserRecord ? normalizeUserStats(updatedUserRecord.stats) : null;
  const streakResult = prevUserStats ? computeNextDailyStreak(prevUserStats, now, userShop) : null;

  // Apply Zhonya's Hourglass streak protection / recharge state if updated
  if (updatedUserRecord && streakResult && streakResult.nextItemState) {
    userShop = normalizeShopState({ ...userShop, itemState: streakResult.nextItemState }, userShop.upgrades);
    if (streakResult.zhonyaProtected) {
      itemProcs.push('zhonyas_hourglass');
    }
    if (streakResult.zhonyaRecharged) {
      itemProcs.push('zhonyas_recharged');
    }
  }

  // First daily reap that increments the streak grants +5 Mist Essence (zero extra DB calls; not doubled by IE/Twin Harvest)
  if (streakResult && streakResult.incremented) {
    essenceGained += DAILY_STREAK_BONUS_ESSENCE;
    itemProcs.push('daily_streak');
  }

  if (updatedUserRecord) {
    userShop = normalizeShopState(
      {
        ...userShop,
        essence: userShop.essence + essenceGained,
      },
      userShop.upgrades
    );
  }

  // Wisp Empowered buff: +1 bonus soul on top of normal harvest/encounter yield (no extra hourly charge)
  let isWispEmpowered = false;
  if (hasWispBuff) {
    isWispEmpowered = true;
    bonusSouls += 1;
  }

  // Update server-authoritative user stats & evaluate all harvest achievements
  let nextStats = null;
  if (updatedUserRecord) {
    const prevStats = prevUserStats;
    const dayKey = getHarvestDayKey(now);
    const utcDayKey = new Date(now).toISOString().slice(0, 10);
    const isSurge = isBlackMistSurgeActive(now);

    const nextDailySouls = (prevStats.dailyDayKey === dayKey ? prevStats.dailySouls : 0) + bonusSouls;
    const nextLifetimeSouls = prevStats.lifetimeSouls + bonusSouls;
    const nextMordeWindowSouls =
      prevStats.mordeWindowSouls + (lastRitual === 'realm_of_death' && isSurge ? bonusSouls : 0);
    const nextKarthusStreak = isKarthusRequiem ? prevStats.karthusStreak + 1 : 0;
    const nextSurgeKarthus =
      isKarthusRequiem && isSurge
        ? (prevStats.surgeDayKey === utcDayKey ? prevStats.surgeKarthusCount : 0) + 1
        : prevStats.surgeDayKey === utcDayKey
          ? prevStats.surgeKarthusCount
          : 0;

    const nextRitualCounts = { ...prevStats.ritualCounts };
    if (STANDARD_RITUAL_IDS.includes(lastRitual)) {
      nextRitualCounts[lastRitual] = (Number(nextRitualCounts[lastRitual]) || 0) + bonusSouls;
    }
    const nextRegionSet = new Set(prevStats.regionsHarvested || []);
    if (region && VALID_REGIONS.has(region)) nextRegionSet.add(region);
    const nextRegionsHarvested = Array.from(nextRegionSet);

    nextStats = {
      lifetimeSouls: nextLifetimeSouls,
      dailySouls: nextDailySouls,
      dailyDayKey: dayKey,
      mordeWindowSouls: nextMordeWindowSouls,
      viegoWitnessed: Boolean(prevStats.viegoWitnessed || isViegoTriggered),
      kindredWitnessed: Boolean(prevStats.kindredWitnessed),
      sennaWitnessed: Boolean(prevStats.sennaWitnessed || isSennaAbsolution),
      kalistaStreak: 0,
      karthusStreak: nextKarthusStreak,
      surgeKarthusCount: nextSurgeKarthus,
      surgeDayKey: isKarthusRequiem && isSurge ? utcDayKey : prevStats.surgeDayKey,
      dailyStreak: streakResult.count,
      bestDailyStreak: streakResult.bestCount,
      lastStreakDayKey: streakResult.lastDayKey,
      ritualCounts: nextRitualCounts,
      regionsHarvested: nextRegionsHarvested,
      wispCount: prevStats.wispCount,
      wispTrials: prevStats.wispTrials,
    };

    const harvestContract = advanceDailyContract(
      updatedUserRecord.dailyContract,
      { type: 'harvest', ritualId: lastRitual, crime: lastCrime },
      now
    );
    updatedUserRecord = {
      ...updatedUserRecord,
      stats: nextStats,
      shop: userShop,
      upgrades: userShop.upgrades,
      dailyContract: harvestContract.contract,
      unlockedSenna: sennaUnlocked,
    };
    const candidates = [];
    if (nextLifetimeSouls >= 1) candidates.push(ACHIEVEMENT_IDS.FIRST_SIN_SEALED);
    if (STANDARD_RITUAL_IDS.every((rId) => (Number(nextRitualCounts[rId]) || 0) >= 3)) {
      candidates.push(ACHIEVEMENT_IDS.CHAIN_APPRENTICE);
    }
    if (nextRegionsHarvested.length >= VALID_REGIONS.size) {
      candidates.push(ACHIEVEMENT_IDS.WORLD_REAPER);
    }
    if (nextMordeWindowSouls >= 10) candidates.push(ACHIEVEMENT_IDS.IRON_REVENANT);
    if (isKarthusRequiem) candidates.push(ACHIEVEMENT_IDS.CHORUS_DEATHSINGER);
    if (nextKarthusStreak >= 2) candidates.push(ACHIEVEMENT_IDS.ENCORE_DEATHSINGER);
    if (nextSurgeKarthus >= 3) candidates.push(ACHIEVEMENT_IDS.DARK_SOVEREIGNS_CHOSEN);
    if (nextViegoState && nextViegoState.reapsUnderViego >= 7) {
      candidates.push(ACHIEVEMENT_IDS.SOVEREIGNS_DOMINION);
    }
    if (nextDailySouls >= 100) candidates.push(ACHIEVEMENT_IDS.RELENTLESS_HARVESTER);
    if (nextLifetimeSouls >= 500) candidates.push(ACHIEVEMENT_IDS.TWIN_HARVEST);
    if (streakResult.count >= 7) candidates.push(ACHIEVEMENT_IDS.STREAK_7_DAYS);
    if (streakResult.count >= 30) candidates.push(ACHIEVEMENT_IDS.STREAK_30_DAYS);

    updatedUserRecord = applyAchievementUnlocks(updatedUserRecord, candidates, now);
    bonuses = computeAchievementBonuses(updatedUserRecord.achievements, nextStats, {
      unlockedSenna: sennaUnlocked,
    });
    hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
    remainingAfterReap = Math.max(0, hourlyLimit - nextUsed);
    if (nextViegoState) {
      nextViegoState.remainingReaps = remainingAfterReap;
      nextViegoState.active = remainingAfterReap > 0;
      isViegoEnded = !nextViegoState.active;
    }
  }

  const effectiveLastRitual = isKarthusRequiem
    ? 'karthus_requiem'
    : isViegoTriggered
      ? 'viego_domination'
      : isSennaAbsolution
        ? 'senna_absolution'
        : lastRitual;

  const record = {
    key,
    riotId,
    region,
    reapedAt: now,
    shieldUntil: now + effectiveCooldownMs,
    shieldType: 'standard',
    protectedBy: null,
    protectedAt: null,
    reapCount: (existing && typeof existing.reapCount === 'number' ? existing.reapCount : 0) + bonusSouls,
    lastCrime,
    lastRitual: effectiveLastRitual,
    lastReaperKey: reaperKey,
    lastReaperRiotId: sanitizeText(body.lastReaperRiotId, 48) || null,
    lastReaperRegion: sanitizeRegion(body.lastReaperRegion),
  };

  const writes = [
    kv.put(`soul:${key}`, JSON.stringify(record), { expirationTtl: SOUL_TTL_SECONDS }),
  ];

  if (updatedUserRecord) {
    writes.push(kv.put(`user:${updatedUserRecord.usernameKey}`, JSON.stringify(updatedUserRecord)));
  }

  if (nextViegoState) {
    writes.push(
      nextViegoState.active || typeof kv.delete !== 'function'
        ? kv.put(viegoKey, JSON.stringify(nextViegoState), { expirationTtl: RATE_TTL_SECONDS })
        : kv.delete(viegoKey)
    );
  }

  if (isWispEmpowered) {
    writes.push(
      typeof kv.delete === 'function'
        ? kv.delete(wispBuffKey)
        : kv.put(wispBuffKey, '0', { expirationTtl: 60 })
    );
  }

  const feedRitualId = isViegoDouble ? 'viego_echo' : effectiveLastRitual;
  const feedCrime = isKarthusRequiem
    ? 'Marked by Requiem (+3)'
    : isViegoTriggered
      ? 'Possessed by the Ruined King'
      : isSennaAbsolution
        ? 'Absolution by Senna (+1 Bonus Soul)'
        : isViegoDouble
          ? 'Ruined Echo (+2)'
          : lastCrime;

  const [, boardResult, feedResult, reapEvent] = await Promise.all([
    Promise.all(writes),
    recordLeaderboardAndDaily(kv, {
      now,
      wardenName: updatedUserRecord ? updatedUserRecord.username : 'Anonymous Warden',
      crime: lastCrime,
      amount: bonusSouls,
    }).catch(() => null),
    appendFeedEvent(kv, {
      region: region || 'NA',
      ritualId: feedRitualId,
      crime: feedCrime,
      now,
    }).catch(() => null),
    recordReapEvents(kv, {
      targetKey: key,
      targetRiotId: riotId,
      targetRegion: region,
      ritualId: effectiveLastRitual,
      crime: lastCrime,
      bonusSouls,
      timestamp: now,
      accountKey: updatedUserRecord ? updatedUserRecord.usernameKey : '',
    }).catch(() => null),
  ]);

  return jsonResponse({
    ok: true,
    bundled: true,
    karthusRequiem: isKarthusRequiem,
    viegoTriggered: isViegoTriggered,
    viegoActive: Boolean(nextViegoState && nextViegoState.active),
    viegoDouble: isViegoDouble,
    viegoEnded: isViegoEnded,
    sennaAbsolution: isSennaAbsolution,
    unlockedSenna: sennaUnlocked,
    twinHarvest: isTwinHarvest,
    infinityEdgeCrit: isInfinityEdgeCrit,
    sunderedSkyProc: isSunderedSkyProc,
    muramanaTransformed: isMuramanaTransformedNow,
    zhonyaProtected: Boolean(streakResult && streakResult.zhonyaProtected),
    hexplateMode: hexplateMode || null,
    essenceGained,
    itemProcs,
    shop: updatedUserRecord ? userShop : null,
    dailyContract: updatedUserRecord ? updatedUserRecord.dailyContract : null,
    maxEquipped: updatedUserRecord ? getShopMaxEquipped(updatedUserRecord) : 3,
    wispEmpoweredConsumed: isWispEmpowered,
    wispEmpowered: false,
    viego: nextViegoState || inactiveViegoState(hourBucket, resetAt, remainingAfterReap),
    bonusSouls,
    newlyUnlocked,
    bonuses,
    stats: nextStats,
    streak: streakResult,
    record: toPublicSoulRecord(record, effectiveCooldownMs),
    hourly: { used: nextUsed, limit: hourlyLimit, resetAt },
    daily: boardResult ? boardResult.daily : null,
    leaderboard: boardResult ? boardResult.leaderboard : null,
    feed: feedResult || null,
    reapEvent: reapEvent || null,
    scope: 'global',
  });
}

export async function handleWispClaim(request, env) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const originErr = enforceSameOrigin(request);
  if (originErr) return originErr;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (body.action === 'catch_wisp') {
    const activeUser = await getAuthenticatedUserRecord(request, kv);
    if (!activeUser) {
      return jsonResponse({ ok: true, persisted: false, wispCount: 0, scope: 'local' });
    }
    const wispShop = normalizeShopState(activeUser.shop, activeUser.upgrades);
    const maxStored = hasEquippedItem(wispShop, 'frozen_heart') ? 3 : 2;
    const prevStats = normalizeUserStats(activeUser.stats);
    const nextWispCount = Math.min(maxStored, prevStats.wispCount + 1);
    const nextStats = { ...prevStats, wispCount: nextWispCount };
    const updated = { ...activeUser, stats: nextStats };
    await kv.put(`user:${updated.usernameKey}`, JSON.stringify(updated));
    return jsonResponse({
      ok: true,
      persisted: true,
      wispCount: nextWispCount,
      stats: nextStats,
      scope: 'global',
    });
  }

  if (body.action !== 'claim_wisp') {
    return jsonResponse({ error: 'invalid_action', scope: 'global' }, 400);
  }

  const now = Date.now();
  const activeUser = await getAuthenticatedUserRecord(request, kv);
  const sennaUnlocked = isSennaUnlocked(activeUser);
  let bonuses = computeAchievementBonuses(
    activeUser && activeUser.achievements,
    activeUser && activeUser.stats,
    { unlockedSenna: sennaUnlocked }
  );
  let userShop = activeUser
    ? normalizeShopState(activeUser.shop, activeUser.upgrades)
    : normalizeShopState(null);
  let shopHourlyBonus = getShopHourlyBonus(userShop);
  let hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;

  const authUserKey = activeUser && activeUser.usernameKey ? activeUser.usernameKey : null;
  const reaperKey = authUserKey || normalizeSoulKey(body.reaperKey) || null;
  const hourBucket = Math.floor(now / HOUR_MS);
  const resetAt = (hourBucket + 1) * HOUR_MS;
  const actorKey = await getActorKey(request, env, authUserKey, reaperKey);

  const cooldownKey = `ratelimit:wisp:${actorKey}`;
  const wispLockKey = `lock:wisp:${actorKey}`;
  const rateKey = `rate:hour:${hourBucket}:${actorKey}`;
  const wispBuffKey = `wisp:buff:${actorKey}`;

  const wispLocked = await acquireActorLock(kv, wispLockKey, 3000);
  if (!wispLocked) {
    return jsonResponse({ error: 'wisp_cooldown', retryAfterMs: 1500, scope: 'global' }, 429);
  }

  const [rawLastClaim, rawUsed] = await kvGetMany(kv, [cooldownKey, rateKey]);
  const effectiveWispCooldownMs = hasEquippedItem(userShop, 'phantom_dancer')
    ? Math.max(1000, WISP_COOLDOWN_MS - PHANTOM_DANCER_WISP_COOLDOWN_REDUCTION_MS)
    : WISP_COOLDOWN_MS;
  const lastClaimTs = parseInt(rawLastClaim || '0', 10) || 0;
  if (lastClaimTs > 0 && now - lastClaimTs < effectiveWispCooldownMs) {
    return jsonResponse(
      {
        error: 'wisp_cooldown',
        retryAfterMs: Math.max(1000, effectiveWispCooldownMs - (now - lastClaimTs)),
        scope: 'global',
      },
      429
    );
  }

  const usedThisHour = Math.max(0, parseInt(rawUsed || '0', 10) || 0);
  const isAtHourlyLimit = usedThisHour >= hourlyLimit;

  const newlyUnlocked = [];
  let updatedUserRecord = activeUser ? { ...activeUser } : null;
  let userDirty = false;
  let nextStats = null;

  function unlockIds(candidateIds) {
    if (!updatedUserRecord || !candidateIds.length) return;
    const achMap = normalizeAchievements(updatedUserRecord.achievements);
    const rewardedSet = new Set(normalizeRewardedAchievements(updatedUserRecord.rewardedAchievements));
    let changed = false;
    let achEssence = 0;
    for (const id of candidateIds) {
      if (id && !achMap[id]) {
        achMap[id] = now;
        newlyUnlocked.push(id);
        if (!rewardedSet.has(id)) {
          rewardedSet.add(id);
          achEssence += getAchievementEssenceReward(id);
        }
        changed = true;
      }
    }
    if (changed) {
      if (achEssence > 0) {
        userShop = normalizeShopState(
          {
            ...userShop,
            essence: userShop.essence + achEssence,
          },
          userShop.upgrades
        );
      }
      updatedUserRecord = {
        ...updatedUserRecord,
        achievements: achMap,
        rewardedAchievements: Array.from(rewardedSet),
        shop: userShop,
        upgrades: userShop.upgrades,
      };
      userDirty = true;
    }
  }

  unlockIds([ACHIEVEMENT_IDS.WISPING]);

  const writes = [kv.put(cooldownKey, String(now), { expirationTtl: WISP_COOLDOWN_TTL_SECONDS })];
  let boardResult = null;
  let wispEmpowered = false;
  let wispBaseEssence = 0;
  let ludensEssenceGained = 0;
  let frozenHeartEssenceGained = 0;
  let ardentCenserEssenceGained = 0;
  let zhonyaProtected = false;
  let zhonyaRecharged = false;

  if (updatedUserRecord) {
    const wispRollHit = Math.random() < WISP_BASE_ESSENCE_CHANCE;
    wispBaseEssence = wispRollHit ? WISP_BASE_ESSENCE : 0;
    if (wispRollHit && hasEquippedItem(userShop, 'ludens_echo')) {
      ludensEssenceGained = LUDENS_BONUS_ESSENCE;
    }
    if (hasEquippedItem(userShop, 'ardent_censer')) {
      ardentCenserEssenceGained = ARDENT_CENSER_WISP_ESSENCE;
    }
    const nextItemState = { ...userShop.itemState };
    let fhChanged = false;
    if (hasEquippedItem(userShop, 'frozen_heart')) {
      frozenHeartEssenceGained = FROZEN_HEART_WISP_ESSENCE;
      nextItemState.frozenHeartRareBuff = true;
      fhChanged = true;
    }
    const totalWispEssence = wispBaseEssence + ludensEssenceGained + frozenHeartEssenceGained + ardentCenserEssenceGained;
    if (totalWispEssence > 0 || fhChanged) {
      userShop = normalizeShopState(
        {
          ...userShop,
          essence: userShop.essence + totalWispEssence,
          itemState: nextItemState,
        },
        userShop.upgrades
      );
      updatedUserRecord = { ...updatedUserRecord, shop: userShop, upgrades: userShop.upgrades };
      userDirty = true;
    }
  }

  if (updatedUserRecord) {
    const prevStats = normalizeUserStats(updatedUserRecord.stats);
    const nextWispTrials = prevStats.wispTrials + 1;
    if (isAtHourlyLimit) {
      const dayKey = getHarvestDayKey(now);
      const nextDailySouls = (prevStats.dailyDayKey === dayKey ? prevStats.dailySouls : 0) + 1;
      const nextLifetimeSouls = prevStats.lifetimeSouls + 1;
      const streakResult = computeNextDailyStreak(prevStats, now, userShop);
      zhonyaProtected = Boolean(streakResult.zhonyaProtected);
      zhonyaRecharged = Boolean(streakResult.zhonyaRecharged);
      if (streakResult.nextItemState) {
        userShop = normalizeShopState({ ...userShop, itemState: streakResult.nextItemState }, userShop.upgrades);
      }
      nextStats = {
        ...prevStats,
        lifetimeSouls: nextLifetimeSouls,
        dailySouls: nextDailySouls,
        dailyDayKey: dayKey,
        dailyStreak: streakResult.count,
        bestDailyStreak: streakResult.bestCount,
        lastStreakDayKey: streakResult.lastDayKey,
        wispCount: 0,
        wispTrials: nextWispTrials,
      };
      updatedUserRecord = { ...updatedUserRecord, stats: nextStats, shop: userShop, upgrades: userShop.upgrades };
      userDirty = true;

      const candidates = [];
      if (nextWispTrials >= 10) candidates.push(ACHIEVEMENT_IDS.FISHING_OF_THE_WISPING);
      if (nextLifetimeSouls >= 1) candidates.push(ACHIEVEMENT_IDS.FIRST_SIN_SEALED);
      if (nextDailySouls >= 100) candidates.push(ACHIEVEMENT_IDS.RELENTLESS_HARVESTER);
      if (nextLifetimeSouls >= 500) candidates.push(ACHIEVEMENT_IDS.TWIN_HARVEST);
      if (streakResult.count >= 7) candidates.push(ACHIEVEMENT_IDS.STREAK_7_DAYS);
      if (streakResult.count >= 30) candidates.push(ACHIEVEMENT_IDS.STREAK_30_DAYS);
      unlockIds(candidates);
    } else {
      nextStats = {
        ...prevStats,
        wispCount: 0,
        wispTrials: nextWispTrials,
      };
      updatedUserRecord = { ...updatedUserRecord, stats: nextStats };
      userDirty = true;
      if (nextWispTrials >= 10) unlockIds([ACHIEVEMENT_IDS.FISHING_OF_THE_WISPING]);
    }
    const wispContract = advanceDailyContract(
      updatedUserRecord.dailyContract,
      { type: 'wisp_trial' },
      now
    );
    updatedUserRecord = { ...updatedUserRecord, dailyContract: wispContract.contract };
    userDirty = true;
  }

  if (isAtHourlyLimit) {
    if (updatedUserRecord && userDirty) {
      bonuses = computeAchievementBonuses(
        updatedUserRecord.achievements,
        nextStats || updatedUserRecord.stats,
        { unlockedSenna: sennaUnlocked }
      );
      hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
      writes.push(kv.put(`user:${updatedUserRecord.usernameKey}`, JSON.stringify(updatedUserRecord)));
    }

    const [, lbRes] = await Promise.all([
      Promise.all(writes),
      recordLeaderboardAndDaily(kv, {
        now,
        wardenName: updatedUserRecord ? updatedUserRecord.username : 'Anonymous Warden',
        crime: '',
        amount: 1,
      }).catch(() => null),
    ]);
    boardResult = lbRes;
  } else {
    wispEmpowered = true;
    writes.push(kv.put(wispBuffKey, '1', { expirationTtl: WISP_BUFF_TTL_SECONDS }));
    if (updatedUserRecord && userDirty) {
      bonuses = computeAchievementBonuses(
        updatedUserRecord.achievements,
        nextStats || updatedUserRecord.stats,
        { unlockedSenna: sennaUnlocked }
      );
      hourlyLimit = HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus;
      writes.push(kv.put(`user:${updatedUserRecord.usernameKey}`, JSON.stringify(updatedUserRecord)));
    }
    await Promise.all(writes);
  }

  return jsonResponse({
    ok: true,
    mode: isAtHourlyLimit ? 'direct_soul' : 'empowered_buff',
    bonusSouls: isAtHourlyLimit ? 1 : 0,
    essenceGained: wispBaseEssence + ludensEssenceGained + frozenHeartEssenceGained + ardentCenserEssenceGained,
    wispBaseEssence,
    ludensEssenceGained,
    frozenHeartEssenceGained,
    ardentCenserEssenceGained,
    frozenHeartRareBuff: Boolean(userShop.itemState && userShop.itemState.frozenHeartRareBuff),
    ludensEchoProc: ludensEssenceGained > 0,
    zhonyaProtected,
    zhonyaRecharged,
    shop: updatedUserRecord ? userShop : null,
    dailyContract: updatedUserRecord ? updatedUserRecord.dailyContract : null,
    wispEmpowered,
    wispCount: 0,
    newlyUnlocked,
    bonuses,
    stats: nextStats || (updatedUserRecord ? updatedUserRecord.stats : null),
    daily: boardResult ? boardResult.daily : null,
    leaderboard: boardResult ? boardResult.leaderboard : null,
    hourly: { used: usedThisHour, limit: hourlyLimit, resetAt },
    scope: 'global',
  });
}

export async function onRequestGet({ request, env }) {
  return handleSoulGet(request, env, null);
}

export async function onRequestPut({ request, env }) {
  return handleSoulPut(request, env, null);
}

const GOLDEN_SOUL_MIN_COOLDOWN_MS = 240000;

export async function handleGoldenSoulClaim(request, env) {
  const originErr = enforceSameOrigin(request);
  if (originErr) return originErr;

  const kv = getKv(env);
  if (!kv) return jsonResponse({ error: 'KV unavailable' }, 503);

  const now = Date.now();
  const activeUser = await getAuthenticatedUserRecord(request, kv);
  const actorKey = await getActorKey(request, env, activeUser ? activeUser.usernameKey : null);
  const locked = await acquireActorLock(kv, `lock:golden:${actorKey}`, 1500);
  if (!locked) {
    return jsonResponse({ error: 'golden_busy' }, 429);
  }

  let userShop = activeUser ? normalizeShopState(activeUser.shop, activeUser.upgrades) : null;
  if (activeUser && userShop.itemState.lastGoldenSoulAt > 0 && now - userShop.itemState.lastGoldenSoulAt < GOLDEN_SOUL_MIN_COOLDOWN_MS) {
    return jsonResponse({
      error: 'golden_cooldown',
      retryAfterMs: GOLDEN_SOUL_MIN_COOLDOWN_MS - (now - userShop.itemState.lastGoldenSoulAt),
    }, 429);
  }

  const r = Math.random();
  let buffId = 'golden_souls_3';
  let bonusSouls = 0;
  if (r < 0.05) buffId = 'golden_frenzy';
  else if (r < 0.37) buffId = 'golden_essence_x3';
  else if (r < 0.69) buffId = 'golden_champ';
  else {
    buffId = 'golden_souls_3';
    bonusSouls = 3;
  }

  let updatedUser = activeUser;
  let nextStats = activeUser ? normalizeUserStats(activeUser.stats) : null;
  let boardResult = null;

  if (activeUser) {
    const nextItemState = {
      ...userShop.itemState,
      lastGoldenSoulAt: now,
    };
    if (buffId === 'golden_frenzy' || buffId === 'golden_essence_x3' || buffId === 'golden_champ') {
      nextItemState.goldenFrenzyCharges = buffId === 'golden_frenzy' ? 3 : 0;
      nextItemState.goldenEssenceX3 = buffId === 'golden_essence_x3';
      nextItemState.goldenGuaranteedChamp = buffId === 'golden_champ';
    }

    userShop = normalizeShopState({ ...userShop, itemState: nextItemState }, userShop.upgrades);
    if (bonusSouls > 0 && nextStats) {
      nextStats = {
        ...nextStats,
        lifetimeSouls: (Number(nextStats.lifetimeSouls) || 0) + bonusSouls,
      };
    }
    updatedUser = {
      ...activeUser,
      shop: userShop,
      upgrades: userShop.upgrades,
      stats: nextStats || activeUser.stats,
    };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
  }

  if (bonusSouls > 0) {
    boardResult = await recordLeaderboardAndDaily(kv, {
      now,
      wardenName: updatedUser ? updatedUser.username : 'Anonymous Warden',
      crime: '',
      amount: bonusSouls,
    }).catch(() => null);
  }

  return jsonResponse({
    ok: true,
    buffId,
    bonusSouls,
    shop: updatedUser ? userShop : null,
    stats: nextStats || null,
    daily: boardResult ? boardResult.daily : null,
    leaderboard: boardResult ? boardResult.leaderboard : null,
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const cloned = request.clone();
    const body = await cloned.json().catch(() => null);
    if (body && body.action === 'claim_golden_soul') {
      return handleGoldenSoulClaim(request, env);
    }
  } catch (_err) {
    // fall through to wisp claim
  }
  return handleWispClaim(request, env);
}
