/**
 * Cloudflare Pages Function: /api/achievements
 * Authenticated endpoint for client-triggered Easter egg achievements
 * (currently `whisper_lantern`). Encounter achievements (`oathsworn_piercer`,
 * `chorus_deathsinger`) are awarded strictly server-side inside /api/souls.
 */

import {
  ACHIEVEMENT_IDS,
  jsonResponse,
  kvUnavailableResponse,
  parseJsonBody,
  getKv,
  enforceWriteGuards,
  grantUserAchievement,
} from './_shared.js';
import { getAuthenticatedUserRecord, toPublicUser } from './auth.js';

const CLIENT_CLAIMABLE_ACHIEVEMENTS = new Set([
  ACHIEVEMENT_IDS.WHISPER_LANTERN,
  ACHIEVEMENT_IDS.HARBINGER_0333,
  ACHIEVEMENT_IDS.MIRROR_WARD,
  ACHIEVEMENT_IDS.UNKILLABLE_DEMON_KING,
]);

export async function onRequestPost({ request, env }) {
  const kv = getKv(env);
  if (!kv) return kvUnavailableResponse();

  const guardErr = await enforceWriteGuards(request, kv, 'achievements_unlock', 20);
  if (guardErr) return guardErr;

  const userRecord = await getAuthenticatedUserRecord(request, kv);
  if (!userRecord) {
    return jsonResponse(
      { error: 'unauthorized', message: 'Sign in to your Sanctum account to save achievements.' },
      401
    );
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const id = String((parsed.body && parsed.body.id) || '').trim().toLowerCase();
  if (!CLIENT_CLAIMABLE_ACHIEVEMENTS.has(id)) {
    return jsonResponse(
      { error: 'forbidden_achievement', message: 'This achievement can only be awarded by the Sanctum server.' },
      403
    );
  }

  if (id === ACHIEVEMENT_IDS.MIRROR_WARD && (!userRecord.riotVerified || !userRecord.boundKey)) {
    return jsonResponse(
      { error: 'riot_verification_required', message: 'Verify your Riot ID first to unlock this secret.' },
      403
    );
  }

  const res = await grantUserAchievement(kv, userRecord, id, Date.now());
  return jsonResponse(
    {
      ok: true,
      newlyUnlocked: res.granted ? [id] : [],
      essenceGained: res.essenceGained || 0,
      shop: res.user && res.user.shop ? res.user.shop : null,
      user: toPublicUser(res.user),
      scope: 'global',
    },
    200
  );
}
