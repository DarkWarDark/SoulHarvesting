// scripts/register-discord-commands.mjs
const APP_ID = process.env.DISCORD_APP_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

if (!APP_ID || !BOT_TOKEN) {
    console.error('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN before running.');
    process.exit(1);
}

const commands = [
    {
        name: 'daily',
        description: 'View today’s Soul Harvest count, Top Harvesters, and Most Wanted Sins.',
    },
    {
        name: 'vault',
        description: 'Check if a Riot ID is shielded or vulnerable in the Sanctum Vault.',
        options: [
            {
                name: 'target',
                description: 'Riot ID (e.g., Yasuo#010)',
                type: 3, // STRING
                required: true,
            },
        ],
    },
];

const res = await fetch(`https://discord.com/api/v10/applications/${APP_ID}/commands`, {
    method: 'PUT',
    headers: {
        Authorization: `Bot ${BOT_TOKEN}`,
        'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
});

const data = await res.json();
console.log(res.status, JSON.stringify(data, null, 2));