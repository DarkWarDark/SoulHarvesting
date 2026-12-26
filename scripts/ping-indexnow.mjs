// scripts/ping-indexnow.mjs
// Zero-dependency IndexNow notifier for instant Bing, DuckDuckGo, Yandex & ChatGPT Search indexing.
// Run after deploying: node scripts/ping-indexnow.mjs

const HOST = 'soulharvester.org';
const KEY = 'a7f3c9d2e1b8405692a4c7d8e3f1b609';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const URL_LIST = [
  `https://${HOST}/`,
  `https://${HOST}/guide`,
  `https://${HOST}/armory`,
  `https://${HOST}/champions`,
  `https://${HOST}/discord-bot`,
  `https://${HOST}/privacy`,
  `https://${HOST}/terms`,
];

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList: URL_LIST,
  }),
});

const text = await res.text();
console.log(`IndexNow status: ${res.status}`, text || '(accepted)');
if (!res.ok) process.exit(1);
