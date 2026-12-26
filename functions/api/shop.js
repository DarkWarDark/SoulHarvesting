/**
 * Cloudflare Pages Function: /api/shop
 * 20-Item League-Style Shop + Dedicated Relic Slot + Permanent Upgrades tab.
 * Stores all state inside the existing user record (`user:<usernameKey>`)
 * with zero extra KV keys per item or upgrade. Enforces 3 active slots
 * (4th unlocked at 50 lifetime account reaps; Slots 5–6 reserved as Coming Soon).
 */

import {
  SHOP_ITEMS,
  SHOP_ITEM_MAP,
  SHOP_UPGRADES,
  SHOP_UPGRADE_MAP,
  SHOP_COMING_SOON_SLOTS,
  SENNA_SECRET_ID,
  SENNA_UNLOCK_COST,
  HOUR_MS,
  SUNFIRE_INTERVAL_MS,
  SUNFIRE_MIN_SERVER_GAP_MS,
  SUNFIRE_MAX_CLAIMS_PER_HOUR,
  ZHONYA_MAX_CHARGES,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceSameOrigin,
  acquireActorLock,
  getHarvestDayKey,
  ensureDailyContract,
  normalizeShopState,
  normalizeUserStats,
  getShopMaxEquipped,
  resolveHexplateState,
  isSennaUnlocked,
  hasEquippedItem,
  getShopHourlyBonus,
  computeAchievementBonuses,
  ACHIEVEMENT_IDS,
  normalizeAchievements,
  normalizeRewardedAchievements,
  getAchievementEssenceReward,
  syncRetroactiveEssenceRewards,
} from './_shared.js';
import { getAuthenticatedUserRecord } from './auth.js';

const HOURLY_REAP_LIMIT = 14;
const THORNMAIL_CHAMPION_ESSENCE = 8;

function buildShopPayload(shop, userRecord) {
  const unlockedSenna = isSennaUnlocked(userRecord) || isSennaUnlocked(shop);
  const normalizedShop = normalizeShopState(
    { ...(shop || {}), unlockedSenna },
    userRecord && userRecord.upgrades
  );
  const stats = normalizeUserStats(userRecord && userRecord.stats);
  const bonuses = computeAchievementBonuses(
    userRecord && userRecord.achievements,
    stats,
    { unlockedSenna }
  );
  const maxEquipped = getShopMaxEquipped(stats);
  const shopHourlyBonus = getShopHourlyBonus(normalizedShop);
  return {
    ok: true,
    shop: normalizedShop,
    upgrades: normalizedShop.upgrades,
    dailyContract: userRecord && userRecord.dailyContract ? userRecord.dailyContract : null,
    unlockedSenna,
    maxEquipped,
    comingSoonSlots: SHOP_COMING_SOON_SLOTS,
    lifetimeSouls: stats.lifetimeSouls,
    shopHourlyBonus,
    hourlyLimit: HOURLY_REAP_LIMIT + bonuses.hourlyLimitBonus + shopHourlyBonus,
    scope: 'global',
  };
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const user = await getAuthenticatedUserRecord(request, kv);
  if (!user) {
    return jsonResponse(
      {
        error: 'unauthorized',
        message: 'Sign in with Discord to sync your Sanctum Shop.',
        maxEquipped: 3,
        comingSoonSlots: SHOP_COMING_SOON_SLOTS,
        items: SHOP_ITEMS,
        upgradesCatalog: SHOP_UPGRADES,
        scope: 'local',
      },
      401
    );
  }

  let activeUser = user;
  let dirty = false;
  const sync = syncRetroactiveEssenceRewards(activeUser);
  if (sync.changed) {
    activeUser = sync.user;
    dirty = true;
  }

  const now = Date.now();
  let shop = normalizeShopState(activeUser.shop, activeUser.upgrades);
  if (hasEquippedItem(shop, 'experimental_hexplate')) {
    const alt = resolveHexplateState(shop.itemState, now);
    if (alt.changed) {
      shop = normalizeShopState({ ...shop, itemState: alt.itemState }, shop.upgrades);
      activeUser = { ...activeUser, shop, upgrades: shop.upgrades };
      dirty = true;
    }
  }
  if (
    hasEquippedItem(shop, 'zhonyas_hourglass') &&
    shop.itemState.zhonyaRechargeAt > 0 &&
    now >= shop.itemState.zhonyaRechargeAt
  ) {
    shop = normalizeShopState(
      {
        ...shop,
        itemState: {
          ...shop.itemState,
          zhonyaCharges: ZHONYA_MAX_CHARGES,
          zhonyaRechargeAt: 0,
          zhonyaConsecutiveDays: 0,
        },
      },
      shop.upgrades
    );
    activeUser = { ...activeUser, shop, upgrades: shop.upgrades };
    dirty = true;
  }

  const contractRes = ensureDailyContract(activeUser.dailyContract, now);
  if (contractRes.changed) {
    activeUser = { ...activeUser, dailyContract: contractRes.contract };
    dirty = true;
  }

  if (dirty) {
    await kv.put(`user:${activeUser.usernameKey}`, JSON.stringify(activeUser));
  }

  return jsonResponse({
    ...buildShopPayload(shop, activeUser),
    items: SHOP_ITEMS,
    upgradesCatalog: SHOP_UPGRADES,
  });
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const originErr = enforceSameOrigin(request);
  if (originErr) return originErr;

  const user = await getAuthenticatedUserRecord(request, kv);
  if (!user) {
    return jsonResponse(
      { error: 'unauthorized', message: 'Sign in with Discord to use the Sanctum Shop.' },
      401
    );
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const action = String(body.action || '').trim().toLowerCase();
  const itemId = String(body.itemId || '').trim();
  const lockKey = `lock:shop:${user.usernameKey}`;
  // Single atomic lock + 650ms cooldown (1 write, 0 extra reads, auto-expires — no DELETE needed)
  const locked = await acquireActorLock(kv, lockKey, 650);
  if (!locked) {
    return jsonResponse(
      { error: 'rate_limited', message: 'Another shop transaction is in progress. Please wait.' },
      429
    );
  }

  const now = Date.now();
  const shop = normalizeShopState(user.shop, user.upgrades);
  const maxEquipped = getShopMaxEquipped(user);

  if (action === 'buy') {
    const item = SHOP_ITEM_MAP.get(itemId);
    if (!item) {
      return jsonResponse({ error: 'invalid_item', message: 'Unknown shop item.' }, 400);
    }
    if (shop.ownedItems.includes(itemId)) {
      return jsonResponse({ error: 'already_owned', message: 'You already own this item.' }, 409);
    }
    if (shop.essence < item.cost) {
      return jsonResponse(
        {
          error: 'insufficient_essence',
          message: `Need ${item.cost} Mist Essence (you have ${shop.essence}).`,
          essence: shop.essence,
          cost: item.cost,
        },
        400
      );
    }

    const nextItemState = { ...shop.itemState };
    const nextEquipped = [...shop.equippedItems];
    let autoEquipped = false;

    if (item.isRelic) {
      // Dedicated Relic slot (Zhonya's Hourglass) — does NOT consume an active farming slot
      if (itemId === 'zhonyas_hourglass') {
        if (nextItemState.zhonyaRechargeAt > 0 && now >= nextItemState.zhonyaRechargeAt) {
          nextItemState.zhonyaCharges = ZHONYA_MAX_CHARGES;
          nextItemState.zhonyaRechargeAt = 0;
          nextItemState.zhonyaConsecutiveDays = 0;
        } else if (nextItemState.zhonyaCharges === 0 && nextItemState.zhonyaRechargeAt === 0) {
          nextItemState.zhonyaCharges = ZHONYA_MAX_CHARGES;
        }
      }
    } else {
      if (body.slotIndex !== undefined && body.slotIndex !== null && body.slotIndex !== '') {
        const parsedSlot = parseInt(body.slotIndex, 10);
        if (!Number.isFinite(parsedSlot) || parsedSlot < 0) {
          return jsonResponse({ error: 'invalid_slot', message: 'Invalid loadout slot.' }, 400);
        }
        if (parsedSlot >= maxEquipped) {
          return jsonResponse(
            {
              error: 'slot_locked',
              message:
                parsedSlot === 3
                  ? 'Slot 4 unlocks after 50 lifetime account reaps.'
                  : 'Slots 5\u20136 are locked \u2014 future Sanctum expansion coming soon.',
              maxEquipped,
            },
            400
          );
        }
      }

      if (shop.equippedItems.length >= maxEquipped) {
        return jsonResponse(
          {
            error: 'slots_full',
            message:
              maxEquipped < 4
                ? 'All 3 active slots are full. Sell an item or reach 50 account reaps to unlock Slot 4.'
                : 'All 4 active slots are full. Sell an item first to make room.',
            maxEquipped,
          },
          400
        );
      }

      nextEquipped.push(itemId);
      autoEquipped = true;
      const curBucket = Math.floor(now / HOUR_MS);
      if (itemId === 'deaths_dance') {
        if (nextItemState.deathsDanceHourBucket !== curBucket) {
          nextItemState.deathsDanceHourBucket = curBucket;
          nextItemState.deathsDanceStacks = 0;
        }
      } else if (itemId === 'sunfire_cape') {
        if (nextItemState.sunfireHourBucket !== curBucket) {
          nextItemState.sunfireHourBucket = curBucket;
          nextItemState.sunfireClaimsThisHour = 0;
          nextItemState.sunfireAccumMs = 0;
        }
        nextItemState.sunfireLastClaimAt = now;
      } else if (itemId === 'experimental_hexplate') {
        const alt = resolveHexplateState(nextItemState, now);
        nextItemState.hexplateHour = alt.hourBucket;
        nextItemState.hexplateMode = alt.mode;
        nextItemState.hexplateChargesUsed = alt.chargesUsed;
      }
      // Note: cullClaimed / cullCount are intentionally NOT reset on buy.
    }

    let nextAchievements = normalizeAchievements(user.achievements);
    let rewardedSet = new Set(normalizeRewardedAchievements(user.rewardedAchievements));
    const unlockedAchievements = [];
    let achEssence = 0;
    if (
      !item.isRelic &&
      nextEquipped.length >= 3 &&
      !nextAchievements[ACHIEVEMENT_IDS.THRICE_ARSENAL]
    ) {
      nextAchievements = { ...nextAchievements, [ACHIEVEMENT_IDS.THRICE_ARSENAL]: now };
      unlockedAchievements.push(ACHIEVEMENT_IDS.THRICE_ARSENAL);
      if (!rewardedSet.has(ACHIEVEMENT_IDS.THRICE_ARSENAL)) {
        rewardedSet.add(ACHIEVEMENT_IDS.THRICE_ARSENAL);
        achEssence = getAchievementEssenceReward(ACHIEVEMENT_IDS.THRICE_ARSENAL);
      }
    }

    const nextShop = normalizeShopState(
      {
        ...shop,
        essence: shop.essence - item.cost + achEssence,
        ownedItems: [...shop.ownedItems, itemId],
        equippedItems: nextEquipped,
        itemState: nextItemState,
      },
      shop.upgrades
    );
    const updatedUser = unlockedAchievements.length
      ? {
          ...user,
          achievements: nextAchievements,
          rewardedAchievements: Array.from(rewardedSet),
          shop: nextShop,
          upgrades: nextShop.upgrades,
        }
      : { ...user, shop: nextShop, upgrades: nextShop.upgrades };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'buy',
      itemId,
      autoEquipped,
      isRelic: Boolean(item.isRelic),
      unlockedAchievements,
    });
  }

  if (action === 'sell') {
    const item = SHOP_ITEM_MAP.get(itemId);
    if (!item) {
      return jsonResponse({ error: 'invalid_item', message: 'Unknown shop item.' }, 400);
    }
    if (!shop.ownedItems.includes(itemId)) {
      return jsonResponse({ error: 'not_owned', message: 'You do not own this item.' }, 400);
    }
    const refund = Math.floor(item.cost * 0.5);
    const nextItemState = { ...shop.itemState };
    let nextStats = null;
    if (itemId === 'deaths_dance') {
      nextItemState.deathsDanceStacks = 0;
      nextItemState.deathsDanceHourBucket = 0;
    } else if (itemId === 'essence_reaver') {
      nextItemState.essenceReaverCount = 0;
    } else if (itemId === 'seraphs_embrace') {
      nextItemState.seraphsCount = 0;
    } else if (itemId === 'trinity_force') {
      nextItemState.trinityHistory = [];
    } else if (itemId === 'hubris') {
      nextItemState.hubrisStacks = 0;
    } else if (itemId === 'frozen_heart') {
      nextItemState.frozenHeartRareBuff = false;
      const curStats = normalizeUserStats(user.stats);
      if (curStats.wispCount >= 3) {
        nextStats = { ...curStats, wispCount: 2 };
      }
    } else if (itemId === 'sunfire_cape') {
      const curBucket = Math.floor(now / HOUR_MS);
      if (nextItemState.sunfireHourBucket === curBucket && nextItemState.sunfireLastClaimAt > 0) {
        const serverMaxMs = Math.min(
          SUNFIRE_INTERVAL_MS,
          (nextItemState.sunfireAccumMs || 0) + Math.max(0, now - nextItemState.sunfireLastClaimAt)
        );
        const rawSec = Number(body.sunfireElapsedSec);
        if (body.sunfireElapsedSec !== undefined && Number.isFinite(rawSec) && rawSec >= 0) {
          nextItemState.sunfireAccumMs = Math.min(serverMaxMs, Math.floor(rawSec * 1000));
        } else {
          nextItemState.sunfireAccumMs = serverMaxMs;
        }
        nextItemState.sunfireLastClaimAt = 0;
      } else if (nextItemState.sunfireHourBucket !== curBucket) {
        nextItemState.sunfireAccumMs = 0;
        nextItemState.sunfireLastClaimAt = 0;
      }
    }
    // Intentionally preserve: cullClaimed/cullCount, sunfire hourly claims/bucket,
    // hexplate locked hour/mode/charges, sunderedSkyLastHour, zhonya charges/recharge,
    // muramanaStacks & muramanaParity.
    const nextShop = normalizeShopState(
      {
        ...shop,
        essence: shop.essence + refund,
        ownedItems: shop.ownedItems.filter((id) => id !== itemId),
        equippedItems: shop.equippedItems.filter((id) => id !== itemId),
        itemState: nextItemState,
      },
      shop.upgrades
    );
    const updatedUser = nextStats
      ? { ...user, stats: nextStats, shop: nextShop, upgrades: nextShop.upgrades }
      : { ...user, shop: nextShop, upgrades: nextShop.upgrades };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'sell',
      itemId,
      refund,
    });
  }

  if (action === 'sunfire_claim') {
    if (!hasEquippedItem(shop, 'sunfire_cape')) {
      return jsonResponse(
        { error: 'not_equipped', message: 'Equip Sunfire Aegis to claim passive Mist Essence.' },
        400
      );
    }
    const curBucket = Math.floor(now / HOUR_MS);
    const sameHour = shop.itemState.sunfireHourBucket === curBucket;
    const claimsThisHour = sameHour ? shop.itemState.sunfireClaimsThisHour : 0;
    if (claimsThisHour >= SUNFIRE_MAX_CLAIMS_PER_HOUR) {
      return jsonResponse(
        {
          error: 'sunfire_hourly_cap',
          message: 'Sunfire Aegis hourly cap reached (10/10).',
          claimsThisHour: SUNFIRE_MAX_CLAIMS_PER_HOUR,
        },
        429
      );
    }
    const accumMs = sameHour ? (shop.itemState.sunfireAccumMs || 0) : 0;
    const sinceResumeMs = shop.itemState.sunfireLastClaimAt > 0 ? Math.max(0, now - shop.itemState.sunfireLastClaimAt) : 0;
    const effectiveElapsedMs = accumMs + sinceResumeMs;
    if (shop.itemState.sunfireLastClaimAt > 0 && effectiveElapsedMs < SUNFIRE_MIN_SERVER_GAP_MS) {
      return jsonResponse(
        {
          error: 'sunfire_too_early',
          message: 'Sunfire Aegis is still charging.',
          retryAfterMs: Math.max(1000, SUNFIRE_MIN_SERVER_GAP_MS - effectiveElapsedMs),
        },
        429
      );
    }
    const nextItemState = {
      ...shop.itemState,
      sunfireHourBucket: curBucket,
      sunfireClaimsThisHour: claimsThisHour + 1,
      sunfireLastClaimAt: now,
      sunfireAccumMs: 0,
    };
    const nextShop = normalizeShopState(
      {
        ...shop,
        essence: shop.essence + 1,
        itemState: nextItemState,
      },
      shop.upgrades
    );
    const updatedUser = { ...user, shop: nextShop, upgrades: nextShop.upgrades };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'sunfire_claim',
      essenceGained: 1,
      claimsThisHour: nextItemState.sunfireClaimsThisHour,
    });
  }

  if (action === 'upgrade') {
    const upgradeId = String(body.upgradeId || '').trim();
    const upgrade = SHOP_UPGRADE_MAP.get(upgradeId);
    if (!upgrade) {
      return jsonResponse({ error: 'invalid_upgrade', message: 'Unknown permanent upgrade.' }, 400);
    }
    const curTier = Math.max(0, Math.floor(Number(shop.upgrades[upgradeId]) || 0));
    if (curTier >= upgrade.tiers.length) {
      return jsonResponse(
        { error: 'upgrade_maxed', message: `${upgrade.name} is already maxed out.` },
        409
      );
    }
    const cost = upgrade.tiers[curTier];
    if (shop.essence < cost) {
      return jsonResponse(
        {
          error: 'insufficient_essence',
          message: `Need ${cost} Mist Essence (you have ${shop.essence}).`,
          essence: shop.essence,
          cost,
        },
        400
      );
    }
    const nextUpgrades = {
      ...shop.upgrades,
      [upgradeId]: curTier + 1,
    };
    if (upgradeId === 'sanctum_cosmetics' && Array.isArray(upgrade.borderIds)) {
      nextUpgrades.activeCosmeticBorder = upgrade.borderIds[curTier] || nextUpgrades.activeCosmeticBorder;
    }
    const nextShop = normalizeShopState(
      {
        ...shop,
        essence: shop.essence - cost,
        upgrades: nextUpgrades,
      },
      nextUpgrades
    );
    const updatedUser = { ...user, shop: nextShop, upgrades: nextShop.upgrades };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'upgrade',
      upgradeId,
      tier: curTier + 1,
      cost,
    });
  }

  if (action === 'select_cosmetic') {
    const borderId = String(body.borderId || 'none').trim();
    const cosmeticTier = shop.upgrades.sanctum_cosmetics || 0;
    const borderIds = ['obsidian_mist', 'shadow_sovereign', 'crimson_ward'];
    const unlocked = new Set(['none', ...borderIds.slice(0, cosmeticTier)]);
    if (!unlocked.has(borderId)) {
      return jsonResponse(
        { error: 'cosmetic_locked', message: 'Unlock that cosmetic border in Upgrades first.' },
        403
      );
    }
    const nextUpgrades = { ...shop.upgrades, activeCosmeticBorder: borderId };
    const nextShop = normalizeShopState({ ...shop, upgrades: nextUpgrades }, nextUpgrades);
    const updatedUser = { ...user, shop: nextShop, upgrades: nextShop.upgrades };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'select_cosmetic',
      borderId,
    });
  }

  if (action === 'fiddle_encounter') {
    const todayKey = getHarvestDayKey(now);
    if (!hasEquippedItem(shop, 'thornmail')) {
      return jsonResponse({
        ...buildShopPayload(shop, user),
        action: 'fiddle_encounter',
        essenceGained: 0,
      });
    }
    if (shop.itemState.lastFiddleThornmailDay === todayKey) {
      return jsonResponse({
        ...buildShopPayload(shop, user),
        action: 'fiddle_encounter',
        essenceGained: 0,
        alreadyClaimed: true,
      });
    }
    const nextShop = normalizeShopState(
      {
        ...shop,
        essence: shop.essence + THORNMAIL_CHAMPION_ESSENCE,
        itemState: {
          ...shop.itemState,
          lastFiddleThornmailDay: todayKey,
        },
      },
      shop.upgrades
    );
    const updatedUser = { ...user, shop: nextShop, upgrades: nextShop.upgrades };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'fiddle_encounter',
      essenceGained: THORNMAIL_CHAMPION_ESSENCE,
    });
  }

  if (action === 'buy_secret') {
    const secretId = String(body.id || body.itemId || '').trim();
    if (secretId !== SENNA_SECRET_ID) {
      return jsonResponse({ error: 'invalid_item', message: 'Unknown secret unlock.' }, 400);
    }
    if (user.unlockedSenna || shop.unlockedSenna) {
      return jsonResponse(
        { error: 'already_unlocked', message: 'Senna is already permanently unlocked.' },
        409
      );
    }
    if (shop.essence < SENNA_UNLOCK_COST) {
      return jsonResponse(
        {
          error: 'insufficient_essence',
          message: `Need ${SENNA_UNLOCK_COST} Mist Essence (you have ${shop.essence}).`,
          essence: shop.essence,
          cost: SENNA_UNLOCK_COST,
        },
        400
      );
    }
    const nextShop = normalizeShopState(
      {
        ...shop,
        essence: shop.essence - SENNA_UNLOCK_COST,
        unlockedSenna: true,
      },
      shop.upgrades
    );
    const prevAchievements = normalizeAchievements(user.achievements);
    const newlyUnlocked = [];
    const nextAchievements = { ...prevAchievements };
    const rewardedSet = new Set(normalizeRewardedAchievements(user.rewardedAchievements));
    let achEssence = 0;
    if (!nextAchievements[ACHIEVEMENT_IDS.SENTINEL_REDEEMER]) {
      nextAchievements[ACHIEVEMENT_IDS.SENTINEL_REDEEMER] = now;
      newlyUnlocked.push(ACHIEVEMENT_IDS.SENTINEL_REDEEMER);
      if (!rewardedSet.has(ACHIEVEMENT_IDS.SENTINEL_REDEEMER)) {
        rewardedSet.add(ACHIEVEMENT_IDS.SENTINEL_REDEEMER);
        achEssence = getAchievementEssenceReward(ACHIEVEMENT_IDS.SENTINEL_REDEEMER);
      }
    }
    const finalShop = achEssence > 0
      ? normalizeShopState({ ...nextShop, essence: nextShop.essence + achEssence }, nextShop.upgrades)
      : nextShop;
    const updatedUser = {
      ...user,
      unlockedSenna: true,
      shop: finalShop,
      upgrades: finalShop.upgrades,
      achievements: nextAchievements,
      rewardedAchievements: Array.from(rewardedSet),
    };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(finalShop, updatedUser),
      action: 'buy_secret',
      id: secretId,
      unlockedSenna: true,
      unlockedAchievements: newlyUnlocked,
      achievementEssenceGained: achEssence,
    });
  }

  if (action === 'claim_contract') {
    const ensured = ensureDailyContract(user.dailyContract, now);
    const contract = ensured.contract;
    if (!contract.completed) {
      return jsonResponse(
        { error: 'contract_not_completed', message: 'Complete your Daily Contract before claiming.' },
        400
      );
    }
    if (contract.claimed) {
      return jsonResponse(
        { error: 'contract_already_claimed', message: 'Daily Contract reward already claimed today.' },
        400
      );
    }
    const reward = Math.max(5, Math.min(10, Math.floor(Number(contract.reward) || 5)));
    const nextContract = { ...contract, claimed: true };
    const nextShop = normalizeShopState(
      { ...shop, essence: shop.essence + reward },
      shop.upgrades
    );
    const updatedUser = {
      ...user,
      dailyContract: nextContract,
      shop: nextShop,
      upgrades: nextShop.upgrades,
    };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'claim_contract',
      reward,
    });
  }

  return jsonResponse({ error: 'invalid_action', message: 'Unsupported shop action.' }, 400);
}
