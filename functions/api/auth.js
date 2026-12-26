/**
 * Cloudflare Pages Function: /api/auth
 * Discord-only Sanctum session management (Session / Logout / Revoke Sessions)
 * backed by Cloudflare DB1 (`SOUL_DB`) with SHA-256 hashed HttpOnly sessions.
 */

import {
    jsonResponse,
    kvUnavailableResponse,
    parseJsonBody,
    getKv,
    enforceWriteGuards,
    normalizeAchievements,
    normalizeUserStats,
    constantTimeEqual,
    isRiotApiConfigured,
    isTrustedBotRequest,
    computeAchievementBonuses,
    normalizeShopState,
    isSennaUnlocked,
    syncRetroactiveEssenceRewards,
    normalizeRewardedAchievements,
    ensureDailyContract,
} from './_shared.js';

export { constantTimeEqual, isRiotApiConfigured };

export const SESSION_COOKIE_NAME = 'sh_session';
export const HOST_SESSION_COOKIE_NAME = '__Host-sh_session';
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const TEXT_ENCODER = new TextEncoder();

export function isHttpsRequest(request) {
    try {
        return new URL(request.url).protocol === 'https:';
    } catch (_err) {
        return true;
    }
}

export function readSessionCookie(request) {
    const cookies = parseCookies(request);
    return cookies[HOST_SESSION_COOKIE_NAME] || cookies[SESSION_COOKIE_NAME] || '';
}

function toHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashSessionToken(token) {
    const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(String(token || '')));
    return toHex(new Uint8Array(digest));
}

export function generateToken(byteLen = 32) {
    const bytes = new Uint8Array(byteLen);
    crypto.getRandomValues(bytes);
    return toHex(bytes);
}

export function parseCookies(request) {
    const header = request.headers.get('Cookie') || '';
    const map = {};
    if (!header) return map;
    for (const part of header.split(';')) {
        const idx = part.indexOf('=');
        if (idx < 0) continue;
        const key = part.slice(0, idx).trim();
        const rawVal = part.slice(idx + 1).trim();
        if (!key) continue;
        try {
            map[key] = decodeURIComponent(rawVal);
        } catch (_err) {
            map[key] = rawVal;
        }
    }
    return map;
}

export function buildSessionCookie(request, token, maxAgeSeconds) {
    const isHttps = isHttpsRequest(request);
    const cookieName = isHttps ? HOST_SESSION_COOKIE_NAME : SESSION_COOKIE_NAME;
    const parts = [
        `${cookieName}=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${maxAgeSeconds}`,
    ];
    if (isHttps) parts.push('Secure');
    return parts.join('; ');
}

export function isDiscordOAuthConfigured(env) {
    return Boolean(
        env &&
        typeof env.DISCORD_CLIENT_ID === 'string' &&
        env.DISCORD_CLIENT_ID.trim() &&
        typeof env.DISCORD_CLIENT_SECRET === 'string' &&
        env.DISCORD_CLIENT_SECRET.trim()
    );
}

export function toPublicUser(user) {
    if (!user || !user.discordId) return null;
    const achievements = normalizeAchievements(user.achievements);
    const stats = normalizeUserStats(user.stats);
    const unlockedSenna = isSennaUnlocked(user);
    const shop = normalizeShopState({ ...(user.shop || {}), unlockedSenna }, user.upgrades);
    return {
        username: user.username,
        usernameKey: user.usernameKey,
        createdAt: user.createdAt,
        boundRiotId: user.boundRiotId || null,
        boundKey: user.boundKey || null,
        boundRegion: user.boundRegion || null,
        riotVerified: Boolean(user.riotVerified),
        discordId: user.discordId,
        discordUsername: user.discordUsername || null,
        discordAvatar: user.discordAvatar || null,
        achievements,
        rewardedAchievements: normalizeRewardedAchievements(user.rewardedAchievements),
        stats,
        unlockedSenna,
        bonuses: computeAchievementBonuses(achievements, stats, { unlockedSenna }),
        shop,
        upgrades: shop.upgrades,
        dailyContract: user.dailyContract || null,
    };
}

export async function createSessionCookie(request, kv, userRecord, extraWrites = []) {
    const token = generateToken(32);
    const tokenHash = await hashSessionToken(token);
    const sessionVersion = Number(userRecord.sessionVersion) || 1;
    const sessionRecord = {
        usernameKey: userRecord.usernameKey,
        sessionVersion,
        createdAt: Date.now(),
    };
    await Promise.all([
        ...extraWrites,
        kv.put(`session:${tokenHash}`, JSON.stringify(sessionRecord), {
            expirationTtl: SESSION_TTL_SECONDS,
        }),
    ]);
    return buildSessionCookie(request, token, SESSION_TTL_SECONDS);
}

const INTERNAL_AUTH_USERS = new WeakMap();

export function attachInternalAuthUser(request, userRecord) {
    if (request && userRecord && userRecord.discordId) {
        INTERNAL_AUTH_USERS.set(request, userRecord);
    }
    return request;
}

export async function findUserRecordByDiscordId(env, kv, discordId) {
    const id = String(discordId || '').trim();
    if (!id) return null;

    if (env?.SOUL_DB && typeof env.SOUL_DB.prepare === 'function') {
        try {
            const row = await env.SOUL_DB
                .prepare(
                    "SELECT value FROM kv_store WHERE key LIKE 'user:%' AND CAST(json_extract(value, '$.discordId') AS TEXT) = ? LIMIT 1"
                )
                .bind(id)
                .first();
            if (row && row.value) {
                const userRec = JSON.parse(row.value);
                if (userRec && String(userRec.discordId) === id) return userRec;
            }
        } catch (_err) {
            // Ignore query hiccups
        }
    }

    return null;
}

export async function getAuthenticatedUserRecord(request, kv) {
    if (!request || !kv) return null;

    const internalUser = INTERNAL_AUTH_USERS.get(request);
    if (internalUser && internalUser.discordId) {
        try {
            const freshRaw = await kv.get(`user:${internalUser.usernameKey}`);
            if (freshRaw) {
                const freshUser = JSON.parse(freshRaw);
                if (freshUser && freshUser.discordId) return freshUser;
            }
        } catch (_err) {
            // Fall back to attached record
        }
        return internalUser;
    }

    if (isTrustedBotRequest(request, kv)) {
        const discordId = String(request.headers.get('X-Discord-User-Id') || '').trim();
        if (discordId) {
            return findUserRecordByDiscordId(kv._env, kv, discordId);
        }
    }

    const token = readSessionCookie(request);
    if (!token) return null;

    try {
        const rawSession = await kv.get(`session:${await hashSessionToken(token)}`);
        if (!rawSession) return null;
        const session = JSON.parse(rawSession);
        if (!session || !session.usernameKey) return null;
        const rawUser = await kv.get(`user:${session.usernameKey}`);
        if (!rawUser) return null;
        const userRecord = JSON.parse(rawUser);
        if (!userRecord || !userRecord.discordId) return null;
        const expectedVersion = Number(userRecord.sessionVersion) || 1;
        const tokenVersion = Number(session.sessionVersion) || 1;
        if (tokenVersion !== expectedVersion) return null;
        return userRecord;
    } catch (_err) {
        return null;
    }
}

export async function getAuthenticatedUser(request, kv) {
    const record = await getAuthenticatedUserRecord(request, kv);
    return record ? toPublicUser(record) : null;
}

export async function onRequestGet({ request, env }) {
    const kv = getKv(env);
    const discordEnabled = isDiscordOAuthConfigured(env);
    const riotEnabled = isRiotApiConfigured(env);
    if (!kv) return kvUnavailableResponse({ authenticated: false, user: null, discordEnabled, riotEnabled });

    let record = await getAuthenticatedUserRecord(request, kv);
    let retroactiveEssenceGained = 0;
    if (record) {
        let dirty = false;
        const sync = syncRetroactiveEssenceRewards(record);
        if (sync.changed) {
            record = sync.user;
            retroactiveEssenceGained = Number(sync.essenceGained) || 0;
            dirty = true;
        }
        const contractRes = ensureDailyContract(record.dailyContract, Date.now());
        if (contractRes.changed) {
            record = { ...record, dailyContract: contractRes.contract };
            dirty = true;
        }
        if (dirty) {
            await kv.put(`user:${record.usernameKey}`, JSON.stringify(record));
        }
    }
    const user = record ? toPublicUser(record) : null;
    return jsonResponse(
        { authenticated: Boolean(user), user: user || null, retroactiveEssenceGained, discordEnabled, riotEnabled, scope: 'global' },
        200
    );
}

export async function onRequestPost({ request, env }) {
    const kv = getKv(env);
    if (!kv) return kvUnavailableResponse();

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) return parsed.response;
    const action = String((parsed.body && parsed.body.action) || '').trim().toLowerCase();

    if (action === 'logout') {
        const guardErr = await enforceWriteGuards(request, kv, 'auth_logout', 30);
        if (guardErr) return guardErr;

        const token = readSessionCookie(request);
        if (token) {
            try {
                await kv.delete(`session:${await hashSessionToken(token)}`);
            } catch (_err) {
                // Ignore deletion error
            }
        }
        const headers = new Headers({
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
        });
        headers.append('Set-Cookie', buildSessionCookie(request, '', 0));
        if (isHttpsRequest(request)) {
            headers.append('Set-Cookie', `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure`);
        }
        return new Response(
            JSON.stringify({ ok: true, authenticated: false, user: null, scope: 'global' }),
            { status: 200, headers }
        );
    }

    if (action === 'revoke_sessions') {
        const guardErr = await enforceWriteGuards(request, kv, 'auth_revoke', 10);
        if (guardErr) return guardErr;

        const userRecord = await getAuthenticatedUserRecord(request, kv);
        if (!userRecord) {
            return jsonResponse({ error: 'unauthorized', message: 'Sign in first to manage sessions.' }, 401);
        }

        const updatedUser = {
            ...userRecord,
            sessionVersion: (Number(userRecord.sessionVersion) || 1) + 1,
        };
        const cookie = await createSessionCookie(request, kv, updatedUser, [
            kv.put(`user:${updatedUser.usernameKey}`, JSON.stringify(updatedUser)),
        ]);

        return jsonResponse(
            { ok: true, authenticated: true, user: toPublicUser(updatedUser), scope: 'global' },
            200,
            { 'Set-Cookie': cookie }
        );
    }

    return jsonResponse({ error: 'unknown_action', message: 'Unsupported auth action.' }, 400);
}
// END OF FILE