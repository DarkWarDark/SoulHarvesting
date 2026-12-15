// functions/api/discord/interactions.js
const RESET_HOUR_UTC = 3;
const SITE_URL = 'https://soulharvesting.pages.dev';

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

    // Supports both modern Web Crypto ('Ed25519') and older Cloudflare compat dates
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

async function handleDaily(env) {
    if (!env?.SOUL_KV) {
        return json({ type: 4, data: { content: 'The Lantern is offline (SOUL_KV not bound).' } });
    }

    const dayKey = getHarvestDayKey(Date.now());
    const [rawCount, board] = await Promise.all([
        env.SOUL_KV.get(`daily:${dayKey}`),
        env.SOUL_KV.get(`leaderboard:${dayKey}`, { type: 'json' }),
    ]);

    const totalToday = Math.max(0, parseInt(rawCount || '0', 10) || 0);

    const topHarvesters = Object.entries(board?.harvesters || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count], i) => `**${i + 1}.** ${name} — \`${count}\``)
        .join('\n') || '_No harvesters yet today._';

    const topSins = Object.entries(board?.sins || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([sin, count]) => `• ${sin} (\`${count}\`)`)
        .join('\n') || '_No sins logged yet._';

    return json({
        type: 4,
        data: {
            embeds: [
                {
                    title: 'Soul Harvest — Daily Board',
                    url: SITE_URL,
                    color: 0x2de2b3,
                    description: `**${totalToday}** souls sealed since the \`03:00 UTC\` reset.`,
                    fields: [
                        { name: 'Top Harvesters', value: topHarvesters, inline: true },
                        { name: 'Most Wanted Sins', value: topSins, inline: true },
                    ],
                    footer: { text: `soulharvesting.pages.dev • ${dayKey}` },
                },
            ],
        },
    });
}

async function handleVault(env, targetInput) {
    if (!env?.SOUL_KV) {
        return json({ type: 4, data: { content: 'The Sanctum Vault is offline.' } });
    }

    const clean = (targetInput || '').trim();
    const key = clean.toLowerCase();

    if (!key.includes('#')) {
        return json({
            type: 4,
            data: {
                flags: 64, // Ephemeral (only visible to the user)
                content: 'Enter a valid Riot ID with a tag, like `Yasuo#010`.',
            },
        });
    }

    const record = await env.SOUL_KV.get(`soul:${key}`, { type: 'json' });
    if (!record) {
        return json({
            type: 4,
            data: {
                embeds: [
                    {
                        title: `Vault Dossier: ${clean}`,
                        url: SITE_URL,
                        color: 0x2de2b3,
                        description: 'This soul has **never been harvested**... yet.',
                        footer: { text: 'soulharvesting.pages.dev' },
                    },
                ],
            },
        });
    }

    const reapCount = record.reapCount || record.count || 1;
    const lastSin = record.crime || record.lastCrime || 'Unknown Sin';
    const shieldUntil = record.shieldUntil || (record.reapedAt ? record.reapedAt + 60 * 60 * 1000 : 0);
    const remainingMin = Math.ceil((shieldUntil - Date.now()) / 60000);
    const status = remainingMin > 0 ? `Shielded (${remainingMin}m left)` : 'Vulnerable';

    return json({
        type: 4,
        data: {
            embeds: [
                {
                    title: `Vault Dossier: ${record.riotId || clean}`,
                    url: SITE_URL,
                    color: remainingMin > 0 ? 0x6366f1 : 0x2de2b3,
                    fields: [
                        { name: 'Status', value: status, inline: true },
                        { name: 'Total Reaps', value: String(reapCount), inline: true },
                        { name: 'Latest Sin', value: lastSin, inline: false },
                    ],
                    footer: { text: 'soulharvesting.pages.dev' },
                },
            ],
        },
    });
}

export async function onRequestPost({ request, env }) {
    const rawBody = await request.text();
    const isValid = await verifyDiscordSignature(request, rawBody, env.DISCORD_PUBLIC_KEY);

    if (!isValid) {
        return new Response('Invalid request signature', { status: 401 });
    }

    const interaction = JSON.parse(rawBody);

    // Type 1: Discord PING verification
    if (interaction.type === 1) {
        return json({ type: 1 });
    }

    // Type 2: Slash Command
    if (interaction.type === 2) {
        const { name, options } = interaction.data;
        if (name === 'daily') return handleDaily(env);
        if (name === 'vault') {
            const target = options?.find((o) => o.name === 'target')?.value || '';
            return handleVault(env, target);
        }
    }

    return json({ type: 4, data: { content: 'Unknown command.' } });
}