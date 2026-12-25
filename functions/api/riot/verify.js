/**
 * Cloudflare Pages Function: /api/riot/verify
 * Verifies League of Legends Riot ID ownership using a Riot Personal API Key (`RIOT_API_KEY`)
 * via the starter Profile Icon challenge (Account-v1 + Summoner-v4).
 *
 * Actions (POST, authenticated):
 * - start:   { action: 'start', riotId: 'Name#TAG', region: 'euw' } -> creates a 15m icon challenge
 * - confirm: { action: 'confirm' } -> re-checks Summoner-v4 profileIconId and binds the Riot ID
 * - cancel:  { action: 'cancel' }  -> cancels any pending challenge
 * - unbind:  { action: 'unbind' }  -> removes the currently bound Riot ID from the account
 */

import {
  VALID_REGIONS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
  sanitizeText,
  normalizeSoulKey,
  isRiotApiConfigured,
  RIOT_BIND_BONUS_ESSENCE,
  normalizeShopState,
} from '../_shared.js';
import { getAuthenticatedUserRecord, toPublicUser } from '../auth.js';

const CHALLENGE_TTL_SECONDS = 30 * 60;
const DDRAGON_VERSION = '14.24.1';
const STARTER_ICON_IDS = [0, 1, 6, 7, 10, 19, 20, 23, 28];

const REGION_ROUTING = {
  euw: { platform: 'euw1', regional: 'europe' },
  eune: { platform: 'eun1', regional: 'europe' },
  tr: { platform: 'tr1', regional: 'europe' },
  ru: { platform: 'ru', regional: 'europe' },
  na: { platform: 'na1', regional: 'americas' },
  br: { platform: 'br1', regional: 'americas' },
  lan: { platform: 'la1', regional: 'americas' },
  las: { platform: 'la2', regional: 'americas' },
  kr: { platform: 'kr', regional: 'asia' },
  jp: { platform: 'jp1', regional: 'asia' },
  oce: { platform: 'oc1', regional: 'sea' },
};

function buildIconUrl(iconId) {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/profileicon/${iconId}.png`;
}

function parseRiotIdParts(raw) {
  const clean = sanitizeText(raw, 48);
  if (!clean) return null;
  const hashIdx = clean.indexOf('#');
  if (hashIdx <= 0) return null;
  const gameName = clean.slice(0, hashIdx).trim();
  const tagLine = clean.slice(hashIdx + 1).replace(/[\s#]+/g, '').trim();
  if (gameName.length < 2 || gameName.length > 32) return null;
  if (!tagLine || tagLine.length > 10 || !/^[a-zA-Z0-9]+$/.test(tagLine)) return null;
  return { gameName, tagLine };
}

function pickChallengeIconId(currentIconId) {
  const candidates = STARTER_ICON_IDS.filter((id) => id !== currentIconId);
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx] !== undefined ? candidates[idx] : 7;
}

async function riotFetchJson(url, apiKey) {
  try {
    const res = await fetch(url, {
      cf: { cacheTtl: 0, cacheEverything: false },
      headers: {
        'X-Riot-Token': apiKey,
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_err) {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch (_err) {
    return { ok: false, status: 502, data: null };
  }
}

function mapRiotHttpError(status, notFoundMessage) {
  if (status === 404) {
    return jsonResponse({ error: 'riot_not_found', message: notFoundMessage }, 404);
  }
  if (status === 401 || status === 403) {
    return jsonResponse(
      {
        error: 'riot_key_invalid',
        message: 'The Sanctum Riot API key is expired or unauthorized. Please try again later.',
      },
      502
    );
  }
  if (status === 429) {
    return jsonResponse(
      {
        error: 'riot_rate_limited',
        message: 'Riot API rate limit reached. Wait a few seconds and try again.',
      },
      429
    );
  }
  return jsonResponse(
    {
      error: 'riot_upstream_error',
      message: 'Could not reach Riot Games right now. Please try again shortly.',
    },
    502
  );
}

export async function onRequestGet({ request, env }) {
  const kv = getKv(env);
  const riotEnabled = isRiotApiConfigured(env);
  if (!kv) return kvUnavailableResponse({ riotEnabled, pending: null });

  const userRecord = await getAuthenticatedUserRecord(request, kv);
  if (!userRecord) {
    return jsonResponse({ error: 'unauthorized', riotEnabled, pending: null }, 401);
  }

  let pending = null;
  try {
    const raw = await kv.get(`riot_verify:${userRecord.usernameKey}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now()) {
        pending = {
          riotId: parsed.riotId,
          region: parsed.region,
          targetIconId: parsed.targetIconId,
          iconUrl: buildIconUrl(parsed.targetIconId),
          expiresAt: parsed.expiresAt,
        };
      }
    }
  } catch (_err) {
    pending = null;
  }

  return jsonResponse({ ok: true, riotEnabled, pending, scope: 'global' }, 200);
}

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const guardErr = await enforceWriteGuards(request, kv, 'riot_verify_v2', 60);
  if (guardErr) return guardErr;

  const userRecord = await getAuthenticatedUserRecord(request, kv);
  if (!userRecord) {
    return jsonResponse({ error: 'unauthorized', message: 'Sign in with Discord first to bind a Riot ID.' }, 401);
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body || {};
  const action = String(body.action || '').trim().toLowerCase();
  const challengeKey = `riot_verify:${userRecord.usernameKey}`;

  if (action === 'cancel') {
    await kv.delete(challengeKey).catch(() => {});
    return jsonResponse({ ok: true, pending: null, scope: 'global' }, 200);
  }

  if (action === 'unbind') {
    const prevPuuid = userRecord.boundPuuid ? String(userRecord.boundPuuid) : '';
    const updatedUser = {
      ...userRecord,
      boundRiotId: null,
      boundKey: null,
      boundRegion: null,
      boundPuuid: null,
      riotVerified: false,
    };
    const writes = [
      kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser)),
      kv.delete(challengeKey).catch(() => {}),
    ];
    if (prevPuuid) {
      writes.push(kv.delete(`riot_puuid:${prevPuuid}`).catch(() => {}));
    }
    await Promise.all(writes);
    return jsonResponse({ ok: true, user: toPublicUser(updatedUser), scope: 'global' }, 200);
  }

  if (!isRiotApiConfigured(env)) {
    return jsonResponse(
      {
        error: 'riot_unconfigured',
        message: 'Riot API verification is not configured on this deployment yet.',
      },
      503
    );
  }

  const apiKey = env.RIOT_API_KEY.trim();

  if (action === 'start') {
    const parts = parseRiotIdParts(body.riotId);
    if (!parts) {
      return jsonResponse(
        { error: 'invalid_riot_id', message: 'Enter a full Riot ID including #TAG (e.g. Yasuo#EUW).' },
        400
      );
    }

    const region = sanitizeText(body.region, 12).toLowerCase();
    if (!VALID_REGIONS.has(region) || !REGION_ROUTING[region]) {
      return jsonResponse({ error: 'invalid_region', message: 'Select a valid League region.' }, 400);
    }

    const route = REGION_ROUTING[region];
    const acctUrl =
      `https://${route.regional}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/` +
      `${encodeURIComponent(parts.gameName)}/${encodeURIComponent(parts.tagLine)}`;
    const acctRes = await riotFetchJson(acctUrl, apiKey);
    if (!acctRes.ok) {
      return mapRiotHttpError(acctRes.status, `No Riot account found for ${parts.gameName}#${parts.tagLine}.`);
    }
    const puuid = acctRes.data && typeof acctRes.data.puuid === 'string' ? acctRes.data.puuid : '';
    const canonicalName =
      acctRes.data && acctRes.data.gameName && acctRes.data.tagLine
        ? `${acctRes.data.gameName}#${acctRes.data.tagLine}`
        : `${parts.gameName}#${parts.tagLine}`;
    if (!puuid) {
      return jsonResponse({ error: 'riot_not_found', message: 'Could not resolve Riot PUUID.' }, 404);
    }

    // Check if already bound to a different Sanctum account
    try {
      const existingOwner = await kv.get(`riot_puuid:${puuid}`);
      if (existingOwner && existingOwner !== userRecord.usernameKey) {
        return jsonResponse(
          {
            error: 'riot_already_bound',
            message: 'This League account is already bound to another Sanctum profile.',
          },
          409
        );
      }
    } catch (_err) {
      // Ignore lookup hiccup
    }

    const summonerUrl =
      `https://${route.platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/` +
      `${encodeURIComponent(puuid)}`;
    const sumRes = await riotFetchJson(summonerUrl, apiKey);
    if (!sumRes.ok) {
      return mapRiotHttpError(
        sumRes.status,
        `No League of Legends summoner found for ${canonicalName} on ${region.toUpperCase()}. Double-check the region.`
      );
    }

    const currentIconId = Number(sumRes.data && sumRes.data.profileIconId);
    const targetIconId = pickChallengeIconId(Number.isFinite(currentIconId) ? currentIconId : -1);
    const expiresAt = Date.now() + CHALLENGE_TTL_SECONDS * 1000;

    const challenge = {
      puuid,
      riotId: canonicalName,
      boundKey: normalizeSoulKey(canonicalName),
      region,
      platform: route.platform,
      initialIconId: Number.isFinite(currentIconId) ? currentIconId : null,
      targetIconId,
      expiresAt,
    };

    await kv.put(challengeKey, JSON.stringify(challenge), { expirationTtl: CHALLENGE_TTL_SECONDS });

    return jsonResponse(
      {
        ok: true,
        pending: {
          riotId: challenge.riotId,
          region: challenge.region,
          targetIconId: challenge.targetIconId,
          iconUrl: buildIconUrl(challenge.targetIconId),
          expiresAt: challenge.expiresAt,
        },
        scope: 'global',
      },
      200
    );
  }

  if (action === 'confirm') {
    let challenge = null;
    try {
      const raw = await kv.get(challengeKey);
      challenge = raw ? JSON.parse(raw) : null;
    } catch (_err) {
      challenge = null;
    }

    if (!challenge || !challenge.puuid || !challenge.platform || challenge.expiresAt <= Date.now()) {
      await kv.delete(challengeKey).catch(() => {});
      return jsonResponse(
        {
          error: 'challenge_expired',
          message: 'Verification challenge expired. Start a new Riot ID check.',
        },
        410
      );
    }

    const summonerUrl =
      `https://${challenge.platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/` +
      `${encodeURIComponent(challenge.puuid)}`;
    const sumRes = await riotFetchJson(summonerUrl, apiKey);
    if (!sumRes.ok) {
      return mapRiotHttpError(sumRes.status, 'Could not verify your League summoner right now.');
    }

    const liveIconId = Number(sumRes.data && sumRes.data.profileIconId);
    const matchedTarget = Number.isFinite(liveIconId) && liveIconId === challenge.targetIconId;
    const matchedDifferentStarter =
      Number.isFinite(liveIconId) &&
      liveIconId >= 0 &&
      liveIconId <= 28 &&
      challenge.initialIconId !== null &&
      challenge.initialIconId !== undefined &&
      liveIconId !== challenge.initialIconId;

    if (!matchedTarget && !matchedDifferentStarter) {
      const seenLabel = Number.isFinite(liveIconId) ? `#${liveIconId}` : 'unknown';
      return jsonResponse(
        {
          error: 'icon_mismatch',
          currentIconId: Number.isFinite(liveIconId) ? liveIconId : null,
          targetIconId: challenge.targetIconId,
          message: `Riot's API still sees icon ${seenLabel} (waiting for #${challenge.targetIconId}). Riot caches profile icons for up to ~5 minutes — keep the icon equipped and click Verify again shortly.`,
        },
        409
      );
    }

    // Re-check uniqueness before writing
    const existingOwner = await kv.get(`riot_puuid:${challenge.puuid}`).catch(() => null);
    if (existingOwner && existingOwner !== userRecord.usernameKey) {
      return jsonResponse(
        {
          error: 'riot_already_bound',
          message: 'This League account is already bound to another Sanctum profile.',
        },
        409
      );
    }

    const prevPuuid = userRecord.boundPuuid ? String(userRecord.boundPuuid) : '';
    const needsBindReward = !userRecord.riotBindRewarded;
    const baseShop = normalizeShopState(userRecord.shop);
    const nextShop = needsBindReward
      ? normalizeShopState({ ...baseShop, essence: baseShop.essence + RIOT_BIND_BONUS_ESSENCE })
      : baseShop;
    const essenceGained = needsBindReward ? RIOT_BIND_BONUS_ESSENCE : 0;
    const updatedUser = {
      ...userRecord,
      boundRiotId: challenge.riotId,
      boundKey: challenge.boundKey,
      boundRegion: challenge.region,
      boundPuuid: challenge.puuid,
      riotVerified: true,
      ...(needsBindReward ? { riotBindRewarded: true, shop: nextShop } : {}),
    };

    const writes = [
      kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser)),
      kv.put(`riot_puuid:${challenge.puuid}`, updatedUser.usernameKey),
      kv.delete(challengeKey).catch(() => {}),
    ];
    if (prevPuuid && prevPuuid !== challenge.puuid) {
      writes.push(kv.delete(`riot_puuid:${prevPuuid}`).catch(() => {}));
    }
    await Promise.all(writes);

    return jsonResponse(
      {
        ok: true,
        essenceGained,
        shop: updatedUser.shop || nextShop,
        user: toPublicUser(updatedUser),
        scope: 'global',
      },
      200
    );
  }

  return jsonResponse({ error: 'unknown_action', message: 'Unsupported Riot verification action.' }, 400);
}
