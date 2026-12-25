// functions/api/discord/interactions.js
import { handleSoulGet, handleSoulPut } from '../souls.js';
import { onRequestGet as dailyGet } from '../daily.js';
import { onRequestGet as boardGet, onRequestPost as boardPost } from '../leaderboard.js';
import { onRequestPost as feedPost } from '../feed.js';
import { onRequestPost as reapsPost } from '../reaps.js';
import { attachInternalAuthUser, findUserRecordByDiscordId } from '../auth.js';
import { RESET_HOUR_UTC, getHarvestDayKey, getKv } from '../_shared.js';

const DEFAULT_SITE_URL = 'https://soulharvester.org';
const PUBLIC_SITE_HOST = 'soulharvester.org';

const RITUAL_META = {
    lantern: { label: 'Banish to Lantern', color: 0x2de2b3 },
    shatter: { label: 'Soul Shatter', color: 0xef4444 },
    iron_curse: { label: 'Iron IV Curse', color: 0xc86d3b },
    perma_mute: { label: 'Perma-Mute Seal', color: 0x38bdf8 },
    realm_of_death: { label: 'Realm of Death', color: 0x769487 },
    karthus_requiem: { label: 'Karthus Requiem', color: 0x38bdf8 },
    viego_domination: { label: 'Ruined King Mode', color: 0x10b981 },
};

function hexToUint8Array(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
}

async function verifyDiscordSignature(request, rawBody, publicKeyHex) {
    const signatureHex = request.headers.get('X-Signature-Ed25519');
    const timestamp = request.headers.get('X-Signature-Timestamp');
    if (!signatureHex || !timestamp || !publicKeyHex) return false;

    const signature = hexToUint8Array(signatureHex);
    const message = new TextEncoder().encode(timestamp + rawBody);
    const keyBytes = hexToUint8Array(publicKeyHex);

    let cryptoKey;
    let algorithm = { name: 'Ed25519' };
    try {
        cryptoKey = await crypto.subtle.importKey('raw', keyBytes, algorithm, false, ['verify']);
    } catch {
        algorithm = { name: 'NODE-ED25519', namedCurve: 'NODE-ED25519' };
        cryptoKey = await crypto.subtle.importKey('raw', keyBytes, algorithm, false, ['verify']);
    }

    return crypto.subtle.verify(algorithm, cryptoKey, signature, message);
}

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function getWardenName(interaction, linkedUser) {
    if (linkedUser?.username) return linkedUser.username;
    const user = interaction.member?.user || interaction.user || {};
    const raw = interaction.member?.nick || user.global_name || user.username || 'Discord Warden';
    return String(raw).replace(/[<>@#&]/g, '').trim().slice(0, 18) || 'Discord Warden';
}

function buildBountyUrl(origin, { target, region, ritual, crime }) {
    const params = new URLSearchParams({ target, region, ritual, crime });
    return `${origin}/?${params.toString()}`;
}

function makeInternalReq(origin, path, method, discordUserId, bodyObj, linkedUser = null) {
    const init = {
        method,
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Origin: origin,
            Referer: `${origin}/`,
            'CF-Connecting-IP': `discord:${discordUserId}`,
        },
    };
    if (bodyObj !== undefined) init.body = JSON.stringify(bodyObj);
    const req = new Request(`${origin}${path}`, init);
    return linkedUser ? attachInternalAuthUser(req, linkedUser) : req;
}

async function handleReap(env, internalOrigin, interaction, options = []) {
    const getOpt = (name) => options.find((o) => o.name === name)?.value;
    const cleanTarget = String(getOpt('target') || '').trim();

    if (!cleanTarget.includes('#')) {
        return json({ type: 4, data: { flags: 64, content: 'Enter a valid Riot ID like `Yasuo#010`.' } });
    }

    const crime = String(getOpt('crime') || '0/10 Powerspike').trim().slice(0, 60);
    const region = String(getOpt('region') || 'euw').trim().toLowerCase();
    const ritual = String(getOpt('ritual') || 'lantern').trim().toLowerCase();
    const discordUserId = interaction.member?.user?.id || interaction.user?.id || 'anonymous';

    const kv = getKv(env);
    const linkedUser = await findUserRecordByDiscordId(env, kv, discordUserId);
    const wardenName = getWardenName(interaction, linkedUser);
    const bountyUrl = buildBountyUrl(DEFAULT_SITE_URL, { target: cleanTarget, region, ritual, crime });

    try {
        const putReq = makeInternalReq(
            internalOrigin,
            '/api/souls',
            'PUT',
            discordUserId,
            {
                riotId: cleanTarget,
                region,
                lastCrime: crime,
                lastRitual: ritual,
                lastReaperKey: linkedUser?.usernameKey || `discord:${discordUserId}`,
                lastReaperRiotId: linkedUser?.boundRiotId || wardenName,
                lastReaperRegion: linkedUser?.boundRegion || region,
            },
            linkedUser
        );

        const res = await handleSoulPut(putReq, env, null);
        const data = await res.json().catch(() => ({}));

        if (res.status === 429 || data.error === 'hourly_limit') {
            const used = data.used ?? data.limit ?? 14;
            const limit = data.limit ?? 14;
            const mins = Math.max(1, Math.ceil((data.retryAfterMs || 60000) / 60000));
            return json({
                type: 4,
                data: {
                    flags: 64,
                    content: `Your Lantern is full (**${used}/${limit}** this hour). Recharges in **${mins}m**.`,
                },
            });
        }

        if (res.status === 409 || data.error === 'shielded') {
            const record = data.record || {};
            const mins = Math.max(1, Math.ceil((data.remainingMs || 60000) / 60000));
            const shieldLabel = record.shieldType === 'kalista' ? 'Kalista 12h Ward' : 'Soul Shield';
            return json({
                type: 4,
                data: {
                    embeds: [{
                        title: `Soul Protected: ${record.riotId || cleanTarget}`,
                        url: bountyUrl,
                        color: 0x6366f1,
                        description: `Protected by **${shieldLabel}** for another **${mins}m**.`,
                        fields: [
                            { name: 'Region', value: (record.region || region).toUpperCase(), inline: true },
                            { name: 'Last Ritual', value: RITUAL_META[record.lastRitual]?.label || record.lastRitual || 'Lantern', inline: true },
                        ],
                        footer: { text: `${PUBLIC_SITE_HOST} • Soul Shield Active` },
                    }],
                },
            });
        }

        if (data.kindredDenied) {
            return json({
                type: 4,
                data: {
                    embeds: [{
                        title: `Lamb’s Respite: ${cleanTarget} Spared!`,
                        url: bountyUrl,
                        color: 0xf8fafc,
                        description: '**Kindred** intervened at the last second—the harvest was denied (+0 souls).',
                        footer: { text: `Harvester: ${wardenName} • ${PUBLIC_SITE_HOST}` },
                    }],
                },
            });
        }

        if (data.kalistaSaved) {
            if (!data.bundled) {
                await feedPost({
                    request: makeInternalReq(internalOrigin, '/api/feed', 'POST', discordUserId, {
                        region,
                        ritualId: 'kalista_save',
                        crime,
                    }),
                    env,
                }).catch(() => { });
            }

            return json({
                type: 4,
                data: {
                    embeds: [{
                        title: `Oathsworn Denial: ${cleanTarget} Saved!`,
                        url: bountyUrl,
                        color: 0x2dd4bf,
                        description: '**Kalista** bound this soul with a **12-hour Oathsworn Ward** (0 hourly charges spent).',
                        footer: { text: `Harvester: ${wardenName} • ${PUBLIC_SITE_HOST}` },
                    }],
                },
            });
        }

        if (!res.ok || !data.ok) {
            return json({
                type: 4,
                data: { flags: 64, content: `Ritual rejected (${res.status}): ${data.message || data.error || 'Unknown error'}` },
            });
        }

        const record = data.record || {};
        const bonusSouls = Number(data.bonusSouls) || 1;
        const feedRitual = data.karthusRequiem
            ? 'karthus_requiem'
            : data.viegoTriggered
                ? 'viego_domination'
                : data.viegoDouble
                    ? 'viego_echo'
                    : ritual;

        if (!data.bundled) {
            await Promise.allSettled([
                boardPost({ request: makeInternalReq(internalOrigin, '/api/leaderboard', 'POST', discordUserId, { crime, amount: bonusSouls }, linkedUser), env }),
                feedPost({ request: makeInternalReq(internalOrigin, '/api/feed', 'POST', discordUserId, { region, ritualId: feedRitual, crime }), env }),
                reapsPost({
                    request: makeInternalReq(
                        internalOrigin,
                        '/api/reaps',
                        'POST',
                        discordUserId,
                        {
                            targetKey: record.key || cleanTarget,
                            targetRiotId: record.riotId || cleanTarget,
                            targetRegion: (record.region || region).toUpperCase(),
                            ritualId: feedRitual,
                            crime,
                            bonusSouls,
                        },
                        linkedUser
                    ),
                    env,
                }),
            ]);
        }

        const ritualInfo = RITUAL_META[ritual] || RITUAL_META.lantern;
        const hourly = data.hourly ? `${data.hourly.used}/${data.hourly.limit}` : '1/14';

        const encounterNotes = [];
        if (data.karthusRequiem) encounterNotes.push('**Karthus — Requiem (+3 Souls)**');
        if (data.viegoTriggered) encounterNotes.push('**Viego — Ruined King Mode Activated!**');
        if (data.viegoDouble) encounterNotes.push('**Viego — Ruined Echo (+2 Souls)**');
        if (data.twinHarvest) encounterNotes.push('**Twin Harvest (2x Souls)**');

        const fields = [
            { name: 'Crime', value: crime, inline: true },
            { name: 'Ritual', value: ritualInfo.label, inline: true },
            { name: 'Region', value: (record.region || region).toUpperCase(), inline: true },
            { name: 'Harvester', value: wardenName, inline: true },
            { name: 'Souls Claimed', value: `+${bonusSouls}`, inline: true },
            { name: 'Hourly Charges', value: hourly, inline: true },
        ];
        if (encounterNotes.length) {
            fields.push({ name: 'Shadow Isles Encounter', value: encounterNotes.join('\n'), inline: false });
        }
        if (Array.isArray(data.newlyUnlocked) && data.newlyUnlocked.length) {
            fields.push({ name: 'Achievement Unlocked', value: data.newlyUnlocked.join(', '), inline: false });
        }

        const footerText = linkedUser
            ? `Sanctum Account Linked (${linkedUser.username}) • ${PUBLIC_SITE_HOST}`
            : `Guest Mode • Log in on ${PUBLIC_SITE_HOST} to use your bonuses`;

        return json({
            type: 4,
            data: {
                embeds: [{
                    title: `Soul Sealed: ${record.riotId || cleanTarget} [${(record.region || region).toUpperCase()}]`,
                    url: bountyUrl,
                    color: ritualInfo.color,
                    description: `Bound to the lantern by **${wardenName}**. [Open Bounty Dossier](${bountyUrl})`,
                    fields,
                    footer: { text: footerText },
                }],
            },
        });
    } catch (err) {
        return json({ type: 4, data: { flags: 64, content: `Ritual error: ${err?.message || 'Lantern unreachable.'}` } });
    }
}

async function handleDaily(env) {
    try {
        const [dailyRes, boardRes] = await Promise.all([dailyGet({ env }), boardGet({ env })]);
        const daily = dailyRes.ok ? await dailyRes.json() : {};
        const board = boardRes.ok ? await boardRes.json() : {};

        const totalToday = Math.max(0, Number(daily.count) || 0);
        const dayKey = daily.dayKey || board.dayKey || getHarvestDayKey(Date.now());
        const resetLabel = `${String(RESET_HOUR_UTC).padStart(2, '0')}:00 UTC`;

        const topHarvesters = (board.harvesters || [])
            .slice(0, 5)
            .map((h, i) => `**${i + 1}.** ${h.name} — \`${h.count}\``)
            .join('\n') || '_None yet._';

        const topSins = (board.sins || [])
            .slice(0, 3)
            .map((s) => `• ${s.name} (\`${s.count}\`)`)
            .join('\n') || '_None yet._';

        return json({
            type: 4,
            data: {
                embeds: [{
                    title: 'Soul Harvester — Daily Board',
                    url: DEFAULT_SITE_URL,
                    color: 0x2de2b3,
                    description: `**${totalToday}** souls sealed since the \`${resetLabel}\` reset.`,
                    fields: [
                        { name: 'Top Harvesters', value: topHarvesters, inline: true },
                        { name: 'Most Wanted Sins', value: topSins, inline: true },
                    ],
                    footer: { text: `${PUBLIC_SITE_HOST} • ${dayKey}` },
                }],
            },
        });
    } catch {
        return json({ type: 4, data: { flags: 64, content: 'Could not reach the Daily Board right now.' } });
    }
}

async function handleVault(env, internalOrigin, targetInput) {
    const clean = (targetInput || '').trim();
    if (!clean.includes('#')) {
        return json({ type: 4, data: { flags: 64, content: 'Enter a valid Riot ID like `Yasuo#010`.' } });
    }

    try {
        const req = new Request(`${internalOrigin}/api/souls?q=${encodeURIComponent(clean)}`);
        const res = await handleSoulGet(req, env, null);
        const data = res.ok ? await res.json() : {};
        const record = data.record || null;

        if (!record) {
            return json({
                type: 4,
                data: {
                    embeds: [{
                        title: `Vault Dossier: ${clean}`,
                        url: DEFAULT_SITE_URL,
                        color: 0x2de2b3,
                        description: 'This soul has **never been harvested**... yet.',
                        footer: { text: PUBLIC_SITE_HOST },
                    }],
                },
            });
        }

        const mins = Math.ceil(((record.shieldUntil || 0) - Date.now()) / 60000);
        const shieldText = mins > 0
            ? `${record.shieldType === 'kalista' ? 'Kalista Ward' : 'Shielded'} (${mins}m left)`
            : 'Vulnerable';

        return json({
            type: 4,
            data: {
                embeds: [{
                    title: `Vault Dossier: ${record.riotId || clean}`,
                    url: DEFAULT_SITE_URL,
                    color: mins > 0 ? 0x6366f1 : 0x2de2b3,
                    fields: [
                        { name: 'Status', value: shieldText, inline: true },
                        { name: 'Region', value: (record.region || 'N/A').toUpperCase(), inline: true },
                        { name: 'Last Ritual', value: RITUAL_META[record.lastRitual]?.label || record.lastRitual || 'Lantern', inline: true },
                    ],
                    footer: { text: PUBLIC_SITE_HOST },
                }],
            },
        });
    } catch {
        return json({ type: 4, data: { flags: 64, content: 'Could not query the Sanctum Vault right now.' } });
    }
}

export async function onRequestPost(context) {
    const { request, env } = context;
    const rawBody = await request.text();
    const isValid = await verifyDiscordSignature(request, rawBody, env.DISCORD_PUBLIC_KEY);
    if (!isValid) return new Response('Invalid request signature', { status: 401 });

    const interaction = JSON.parse(rawBody);
    if (interaction.type === 1) return json({ type: 1 });

    if (interaction.type === 2) {
        const internalOrigin = new URL(request.url).origin || DEFAULT_SITE_URL;
        const { name, options } = interaction.data;
        if (name === 'reap') return handleReap(env, internalOrigin, interaction, options);
        if (name === 'daily') return handleDaily(env);
        if (name === 'vault') return handleVault(env, internalOrigin, options?.find((o) => o.name === 'target')?.value || '');
    }

    return json({ type: 4, data: { content: 'Unknown command.' } });
}
// END OF FILE