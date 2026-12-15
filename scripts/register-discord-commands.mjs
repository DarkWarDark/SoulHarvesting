// scripts/register-discord-commands.mjs
const APP_ID = process.env.DISCORD_APP_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

if (!APP_ID || !BOT_TOKEN) {
    console.error('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN before running.');
    process.exit(1);
}

const commands = [
    {
        name: 'reap',
        description: 'Seal a tilted League player’s soul into the Shadow Isles lantern.',
        integration_types: [0, 1], // 0 = Server Install, 1 = Personal User Install
        contexts: [0, 1, 2],          // 0 = Server, 1 = Bot DM, 2 = Private/Group DM
        options: [
            {
                name: 'target',
                description: 'Riot ID with tag (e.g., Yasuo#010)',
                type: 3, // STRING
                required: true,
            },
            {
                name: 'crime',
                description: 'Their sin (e.g., 0/10 Powerspike, Stole Canon, Missed Smite)',
                type: 3, // STRING
                required: false,
            },
            {
                name: 'region',
                description: 'League server region',
                type: 3, // STRING
                required: false,
                choices: [
                    { name: 'EUW', value: 'euw' },
                    { name: 'NA', value: 'na' },
                    { name: 'EUNE', value: 'eune' },
                    { name: 'KR', value: 'kr' },
                    { name: 'BR', value: 'br' },
                    { name: 'LAN', value: 'lan' },
                    { name: 'LAS', value: 'las' },
                    { name: 'OCE', value: 'oce' },
                    { name: 'TR', value: 'tr' },
                    { name: 'JP', value: 'jp' },
                ],
            },
            {
                name: 'ritual',
                description: 'Execution ritual style',
                type: 3, // STRING
                required: false,
                choices: [
                    { name: 'Banish to Lantern', value: 'lantern' },
                    { name: 'Soul Shatter', value: 'shatter' },
                    { name: 'Iron IV Curse', value: 'iron_curse' },
                    { name: 'Perma-Mute Seal', value: 'perma_mute' },
                    { name: 'Realm of Death', value: 'realm_of_death' }
                ],
            },
        ],
    },
    {
        name: 'daily',
        description: 'View today’s Soul Harvest count, Top Harvesters, and Most Wanted Sins.',
        integration_types: [0, 1],
        contexts: [0, 1, 2],
    },
    {
        name: 'vault',
        description: 'Check if a Riot ID is shielded or vulnerable in the Sanctum Vault.',
        integration_types: [0, 1],
        contexts: [0, 1, 2],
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