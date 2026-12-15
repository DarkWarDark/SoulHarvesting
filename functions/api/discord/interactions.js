// functions/api/discord/interactions.js
const RESET_HOUR_UTC = 3;
const DEFAULT_SITE_URL = 'https://soulharvesting.pages.dev';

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

async function handleDaily(origin) {
    try {
        const [dailyRes, boardRes] = await Promise.all([
            fetch(`${origin}/api/daily`, { headers: { Accept: 'application/json' } }),
            fetch(`${origin}/api/leaderboard`, { headers: { Accept: 'application/json' } }),
        ]);

        const daily = dailyRes.ok ? await dailyRes.json() : {};
        const board = boardRes.ok ? await boardRes.json() : {};

        const totalToday = Math.max(
            0,
            Number(daily.count ?? daily.dailyCount ?? daily.total ?? 0) || 0
        );
        const dayKey = daily.dayKey || board.dayKey || getHarvestDayKey(Date.now());

        const topHarvesters =
            formatLeaderboardEntries(board.harvesters || board.topHarvesters, 'harvesters') ||
            '_No harvesters yet today._';

        const topSins =
            formatLeaderboardEntries(board.sins || board.topSins, 'sins') ||
            '_No sins logged yet._';

        return json({
            type: 4,
            data: {
                embeds: [
                    {
                        title: 'Soul Harvest — Daily Board',
                        url: origin,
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
    } catch {
        return json({
            type: 4,
            data: {
                flags: 64,
                content: 'Could not reach the Daily Board right now. Try again in a moment.',
            },
        });
    }
}

async function handleVault(origin, targetInput) {
    const clean = (targetInput || '').trim();
    if (!clean.includes('#')) {
        return json({
            type: 4,
            data: {
                flags: 64,
                content: 'Enter a valid Riot ID with a tag, like `Yasuo#010`.',
            },
        });
    }

    try {
        const res = await fetch(`${origin}/api/souls?q=${encodeURIComponent(clean)}`, {
            headers: { Accept: 'application/json' },
        });
        const data = res.ok ? await res.json() : {};
        const record = data.record || (data.found ? data : null);

        if (!record) {
            return json({
                type: 4,
                data: {
                    embeds: [
                        {
                            title: `Vault Dossier: ${clean}`,
                            url: origin,
                            color: 0x2de2b3,
                            description: 'This soul has **never been harvested**... yet.',
                            footer: { text: 'soulharvesting.pages.dev' },
                        },
                    ],
                },
            });
        }

        const reapCount = record.reapCount ?? record.count ?? 1;
        const lastSin = record.crime || record.lastCrime || 'Unknown Sin';
        const remainingMs =
            typeof record.remainingMs === 'number'
                ? record.remainingMs
                : (record.shieldUntil || (record.reapedAt ? record.reapedAt + 60 * 60 * 1000 : 0)) -
                Date.now();
        const remainingMin = Math.ceil(remainingMs / 60000);
        const status = remainingMin > 0 ? `Shielded (${remainingMin}m left)` : 'Vulnerable';

        return json({
            type: 4,
            data: {
                embeds: [
                    {
                        title: `Vault Dossier: ${record.riotId || clean}`,
                        url: origin,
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
    } catch {
        return json({
            type: 4,
            data: {
                flags: 64,
                content: 'Could not query the Sanctum Vault right now. Try again in a moment.',
            },
        });
    }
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
        const origin = new URL(request.url).origin || DEFAULT_SITE_URL;
        const { name, options } = interaction.data;

        if (name === 'daily') return handleDaily(origin);
        if (name === 'vault') {
            const target = options?.find((o) => o.name === 'target')?.value || '';
            return handleVault(origin, target);
        }
    }

    return json({ type: 4, data: { content: 'Unknown command.' } });
}