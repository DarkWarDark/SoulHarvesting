/**
 * Cloudflare Pages Function: /api/shop
 * 9-Item League-Style Shop powered by Mist Essence.
 * Stores all state inside the existing user record (`user:<usernameKey>`)
 * with zero extra KV keys per item. Enforces strict 3-slot equipped cap
 * server-side (Slots 4-6 are reserved as "COMING SOON").
 */

import {
  SHOP_ITEMS,
  SHOP_ITEM_MAP,
  SHOP_MAX_EQUIPPED,
  SHOP_COMING_SOON_SLOTS,
  SENNA_SECRET_ID,
  SENNA_UNLOCK_COST,
  HOUR_MS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceSameOrigin,
  acquireActorLock,
  getHarvestDayKey,
  normalizeShopState,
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
const THORNMAIL_CHAMPION_ESSENCE = 5;

function buildShopPayload(shop, userRecord) {
  const unlockedSenna = isSennaUnlocked(userRecord) || isSennaUnlocked(shop);
  const normalizedShop = normalizeShopState({ ...(shop || {}), unlockedSenna });
  const bonuses = computeAchievementBonuses(
    userRecord && userRecord.achievements,
    userRecord && userRecord.stats,
    { unlockedSenna }
  );
  const shopHourlyBonus = getShopHourlyBonus(normalizedShop);
  return {
    ok: true,
    shop: normalizedShop,
    unlockedSenna,
    maxEquipped: SHOP_MAX_EQUIPPED,
    comingSoonSlots: SHOP_COMING_SOON_SLOTS,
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
        maxEquipped: SHOP_MAX_EQUIPPED,
        comingSoonSlots: SHOP_COMING_SOON_SLOTS,
        items: SHOP_ITEMS,
        scope: 'local',
      },
      401
    );
  }

  let activeUser = user;
  const sync = syncRetroactiveEssenceRewards(activeUser);
  if (sync.changed) {
    activeUser = sync.user;
    await kv.put(`user:${activeUser.usernameKey}`, JSON.stringify(activeUser));
  }
  const shop = normalizeShopState(activeUser.shop);
  return jsonResponse({
    ...buildShopPayload(shop, activeUser),
    items: SHOP_ITEMS,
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

  const shop = normalizeShopState(user.shop);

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

    if (body.slotIndex !== undefined && body.slotIndex !== null && body.slotIndex !== '') {
      const parsedSlot = parseInt(body.slotIndex, 10);
      if (!Number.isFinite(parsedSlot) || parsedSlot < 0) {
        return jsonResponse({ error: 'invalid_slot', message: 'Invalid loadout slot.' }, 400);
      }
      if (parsedSlot >= SHOP_MAX_EQUIPPED) {
        return jsonResponse(
          {
            error: 'slot_locked',
            message: 'Slots 4–6 are locked — future Sanctum expansion coming soon.',
            maxEquipped: SHOP_MAX_EQUIPPED,
          },
          400
        );
      }
    }

    if (shop.equippedItems.length >= SHOP_MAX_EQUIPPED) {
      return jsonResponse(
        {
          error: 'slots_full',
          message: 'All 3 active slots are full. Sell an item first to make room.',
          maxEquipped: SHOP_MAX_EQUIPPED,
        },
        400
      );
    }

    const nextEquipped = [...shop.equippedItems, itemId];
    const nextItemState = { ...shop.itemState };
    if (itemId === 'deaths_dance') {
      const curBucket = Math.floor(Date.now() / HOUR_MS);
      if (nextItemState.deathsDanceHourBucket !== curBucket) {
        nextItemState.deathsDanceHourBucket = curBucket;
        nextItemState.deathsDanceStacks = 0;
      }
    }

    const nextShop = normalizeShopState({
      ...shop,
      essence: shop.essence - item.cost,
      ownedItems: [...shop.ownedItems, itemId],
      equippedItems: nextEquipped,
      itemState: nextItemState,
    });
    const updatedUser = { ...user, shop: nextShop };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'buy',
      itemId,
      autoEquipped: true,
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
    if (itemId === 'deaths_dance') {
      nextItemState.deathsDanceStacks = 0;
      nextItemState.deathsDanceHourBucket = 0;
    } else if (itemId === 'essence_reaver') {
      nextItemState.essenceReaverCount = 0;
    } else if (itemId === 'seraphs_embrace') {
      nextItemState.seraphsCount = 0;
    }
    const nextShop = normalizeShopState({
      ...shop,
      essence: shop.essence + refund,
      ownedItems: shop.ownedItems.filter((id) => id !== itemId),
      equippedItems: shop.equippedItems.filter((id) => id !== itemId),
      itemState: nextItemState,
    });
    const updatedUser = { ...user, shop: nextShop };
    await kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser));
    return jsonResponse({
      ...buildShopPayload(nextShop, updatedUser),
      action: 'sell',
      itemId,
      refund,
    });
  }

  if (action === 'fiddle_encounter') {
    const todayKey = getHarvestDayKey(Date.now());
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
    const nextShop = normalizeShopState({
      ...shop,
      essence: shop.essence + THORNMAIL_CHAMPION_ESSENCE,
      itemState: {
        ...shop.itemState,
        lastFiddleThornmailDay: todayKey,
      },
    });
    const updatedUser = { ...user, shop: nextShop };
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
    const nextShop = normalizeShopState({
      ...shop,
      essence: shop.essence - SENNA_UNLOCK_COST,
      unlockedSenna: true,
    });
    const prevAchievements = normalizeAchievements(user.achievements);
    const newlyUnlocked = [];
    const nextAchievements = { ...prevAchievements };
    const rewardedSet = new Set(normalizeRewardedAchievements(user.rewardedAchievements));
    let achEssence = 0;
    if (!nextAchievements[ACHIEVEMENT_IDS.SENTINEL_REDEEMER]) {
      nextAchievements[ACHIEVEMENT_IDS.SENTINEL_REDEEMER] = Date.now();
      newlyUnlocked.push(ACHIEVEMENT_IDS.SENTINEL_REDEEMER);
      if (!rewardedSet.has(ACHIEVEMENT_IDS.SENTINEL_REDEEMER)) {
        rewardedSet.add(ACHIEVEMENT_IDS.SENTINEL_REDEEMER);
        achEssence = getAchievementEssenceReward(ACHIEVEMENT_IDS.SENTINEL_REDEEMER);
      }
    }
    const finalShop = achEssence > 0
      ? normalizeShopState({ ...nextShop, essence: nextShop.essence + achEssence })
      : nextShop;
    const updatedUser = {
      ...user,
      unlockedSenna: true,
      shop: finalShop,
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

  return jsonResponse({ error: 'invalid_action', message: 'Unsupported shop action.' }, 400);
}
