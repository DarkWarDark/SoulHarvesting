// functions/api/discord/interactions.js
import * as soulsModule from '../souls.js';

const RESET_HOUR_UTC = 3;
const DEFAULT_SITE_URL = 'https://soulharvesting.pages.dev';

const RITUAL_META = {
    lantern: { label: 'Banish to Lantern', color: 0x2de2b3 },
    shatter: { label: 'Soul Shatter', color: 0x38bdf8 },
    iron_curse: { label: 'Iron IV Curse', color: 0x94a3b8 },
    perma_mute: { label: 'Perma-Mute Seal', color: 0xf43f5e },
    realm_of_death: { label: 'Realm of Death', color: 0x10b981 },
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

function getHarvestDayKey(nowMs) {
    const shifted = new Date(nowMs - RESET_HOUR_UTC * 60 * 60 * 1000);
    const y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const d = String(shifted.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function getDiscordWardenName(interaction) {
    const user = interaction.member?.user || interaction.user || {};
    const raw =
        interaction.member?.nick ||
        user.global_name ||
        user.username ||
        'Discord Warden';
    return String(raw).replace(/[<>@#&]/g, '').trim().slice(0, 18) || 'Discord Warden';
}

function buildBountyUrl(origin, { target, region, ritual, crime }) {
    const params = new URLSearchParams();
    params.set('target', target);
    if (region) params.set('region', region);
    if (ritual) params.set('ritual', ritual);
    if (crime) params.set('crime', crime);
    return `${origin}/?${params.toString()}`;
}

function formatLeaderboardEntries(raw, kind) {
    if (!raw) return '';

    if (Array.isArray(raw)) {
        return raw
            .slice(0, kind === 'harvesters' ? 5 : 3)
            .map((item, i) => {
                const label = item.wardenName || item.name || item.crime || item.sin || 'Unknown';
                const count = item.count ?? item.total ?? 0;
                return kind === 'harvesters'
                    ? `**${i + 1}.** ${label} — \`${count}\``
                    : `• ${label} (\`${count}\`)`;
            })
            .join('\n');
    }

    return Object.entries(raw)
        .sort((a, b) => b[1] - a[1])
        .slice(0, kind === 'harvesters' ? 5 : 3)
        .map(([label, count], i) =>
            kind === 'harvesters'
                ? `**${i + 1}.** ${label} — \`${count}\``
                : `• ${label} (\`${count}\`)`
        )
        .join('\n');
}

async function handleReap(context, origin, interaction, options = []) {
    const getOpt = (name) => options.find((o) => o.name === name)?.value;
    const cleanTarget = String(getOpt('target') || '').trim();

    if (!cleanTarget.includes('#')) {
        return json({
            type: 4,
            data: {
                flags: 64,
                content: 'Enter a valid Riot ID with a tag, like `Yasuo#010`.',
            },
        });
    }

    const crime = String(getOpt('crime') || '0/10 Powerspike').trim().slice(0, 48);
    const region = String(getOpt('region') || 'euw').trim().toLowerCase();
    const ritual = String(getOpt('ritual') || 'lantern').trim().toLowerCase();
    const wardenName = getDiscordWardenName(interaction);
    const discordUserId = interaction.member?.user?.id || interaction.user?.id || 'anonymous';
    const [rawName, rawTag] = cleanTarget.split('#');

    const now = new Date();
    const localDayKey = now.toISOString().slice(0, 10);
    const localHour = now.getUTCHours();

    const bountyUrl = buildBountyUrl(origin, {
        target: cleanTarget,
        region,
        ritual,
        crime,
    });

    try {
        const internalReq = new Request(`${origin}/api/souls`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                Origin: origin,
                Referer: `${origin}/`,
                'CF-Connecting-IP': `discord:${discordUserId}`,
            },
            body: JSON.stringify({
                riotId: cleanTarget,
                target: cleanTarget,
                name: (rawName || '').trim(),
                tag: (rawTag || '').trim(),
                region,
                crime,
                sin: crime,
                ritual,
                reaperAlias: wardenName,
                wardenName,
                localDayKey,
                localHour,
            }),
        });

        const handler =
            soulsModule.onRequestPost ||
            soulsModule.onRequest ||
            soulsModule.default?.onRequestPost ||
            soulsModule.default?.onRequest ||
            (typeof soulsModule.default === 'function' ? soulsModule.default : null);

        let res;
        if (handler) {
            res = await handler({ ...context, request: internalReq });
        } else if (typeof soulsModule.default?.fetch === 'function') {
            res = await soulsModule.default.fetch(internalReq, context.env, context);
        } else {
            res = await fetch(internalReq);
        }

        const rawText = await res.text();
        let data = {};
        try {
            data = rawText ? JSON.parse(rawText) : {};
        } catch {
            data = {};
        }

        if (res.status === 429 || data.rateLimited) {
            return json({
                type: 4,
                data: {
                    flags: 64,
                    content:
                        data.error ||
                        data.message ||
                        'Your Lantern is full for this hour. Wait for your hourly harvest charges to recharge.',
                },
            });
        }

        if (res.status === 409 || data.shielded) {
            const record = data.record || data;
            const remainingMs =
                typeof record.remainingMs === 'number'
                    ? record.remainingMs
                    : (record.shieldUntil || 0) - Date.now();
            const remainingMin = Math.max(1, Math.ceil(remainingMs / 60000));

            return json({
                type: 4,
                data: {
                    embeds: [
                        {
                            title: `Soul Protected: ${record.riotId || cleanTarget}`,
                            url: bountyUrl,
                            color: 0x6366f1,
                            description: `This soul is already bound in the lantern for another **${remainingMin}m**.`,
                            fields: [
                                {
                                    name: 'Active Sin',
                                    value: record.crime || record.lastCrime || 'Unknown Sin',
                                    inline: true,
                                },
                                {
                                    name: 'Total Reaps',
                                    value: String(record.reapCount ?? record.count ?? 1),
                                    inline: true,
                                },
                            ],
                            footer: { text: 'soulharvesting.pages.dev • Soul Shield Active' },
                        },
                    ],
                },
            });
        }

        if (data.kindredDenied || data.encounter?.id === 'kindred') {
            return json({
                type: 4,
                data: {
                    embeds: [