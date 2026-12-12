# Soul Harvester — Shadow Isles Tilt Sanctum
https://soulharvesting.pages.dev/
A pure static HTML, CSS, and JavaScript web app (`soulharvesting.pages.dev`) with zero Python or build-step dependencies, ready for **Cloudflare Pages**.

## Project Structure

```text
SoulHarvesting/
├── index.html             # Main Shadow Isles Sanctum page & modals
├── styles.css             # Dark obsidian theme, 4 ritual animations & responsive layout
├── functions/
│   └── api/
│       ├── daily.js       # Cloudflare Pages Function for global daily harvest counter (KV)
│       └── reaps.js       # Cloudflare Pages Function for "who reaped whom" profile history (KV)
├── js/
│   ├── data.js            # Ritual definitions, crime pills, tilt tiers, Soul Shield config & reaper ranks
│   ├── soulStore.js       # Storage/backend adapter (localStorage offline + remote HTTP/Cloudflare/Supabase ready)
│   ├── soulShield.js      # Riot ID validation, client rate limiting & fixed 20h Soul Shield registry
│   ├── share.js           # OP.GG profile URL builder & shareable harvest receipt helpers
│   ├── audio.js           # Procedural Web Audio SFX + 9-10 tilt Thresh chuckle
│   ├── mistCanvas.js      # Fullscreen spectral mist & ritual burst particle canvas
│   ├── lantern.js         # Interactive SVG Soul Lantern & orbiting wisps
│   ├── reapStage.js       # 4 bespoke ritual animations + calm-down exhale screen
│   ├── ledger.js          # localStorage-backed "My Souls" drawer
│   ├── profile.js         # Sanctum Profile modal: Riot ID sign-in, Who Reaped Me, Blood Feuds & revenge
│   └── app.js             # App wiring & event handlers
├── .vs/launch.vs.json     # Visual Studio 2026 F5 browser preview launcher
└── Open-VisualStudio.exe  # Double-click to open this folder in Visual Studio 2026
```

## Soul Shield & Soul Registry

- Riot IDs are normalized to `gamename#tag` (trimmed, lowercased, whitespace collapsed) and used as lookup keys.
- Each reap stores `region`, `reapedAt`, `shieldUntil`, `reapCount`, `lastCrime`, and `lastRitual`.
- Re-reaping a soul inside its standard 20-hour Soul Shield cooldown is blocked with a "Soul Shielded" screen and a live countdown; once it expires, the soul can be reaped again.
- The Vault has an exact-match Riot ID search showing Shielded/Vulnerable status, server shard, reap count, latest crime, and a **View on OP.GG** link. There's no list or ranking of reaped players.
- After harvesting, the calm-down screen offers **Copy Receipt** (funny one-liner for Discord/X) and **View on OP.GG**.
- All reads/writes go through `SoulStoreService` (`getSoulRecord`, `upsertSoulRecord`, `searchSoulRecords`) in `js/soulStore.js`.
- By default it runs in **Local Sanctum (Offline)** mode using `localStorage` (`soul_harvester_shield_v1`), zero backend required for Cloudflare Pages.
- To enable shared global cooldowns later (e.g. a Cloudflare Pages Function with KV/D1, Supabase, or Firebase), set `window.SOUL_HARVESTER_BACKEND = { mode: 'remote', endpoint: '/api/souls' }` before the deferred scripts run. If the remote endpoint is unreachable, it degrades cleanly back to `localStorage`.
- Client-side Riot ID validation, crime sanitization, and sliding-window rate limiting reject malformed or spam submissions cleanly before touching storage.

## Global Daily Harvest Counter (03:00 UTC Reset)

- Displays **Today's Reaps** beneath the lantern and inside the **Sanctum Vault**, with a live reset countdown.
- Resets automatically every day at **03:00 UTC** using a shifted UTC day bucket (`YYYY-MM-DD`).
- **How to enable Global counting on Cloudflare Pages:**
  1. In Cloudflare Dashboard, create a **Workers KV** namespace (e.g. `soul-harvester-kv`).
  2. In your Cloudflare Pages project, open **Settings → Functions → KV namespace bindings** and add variable name `SOUL_KV` pointing to that namespace.
  3. Redeploy — `functions/api/daily.js` (`/api/daily`) will automatically serve and increment the shared global daily counter across all visitors.
- When running locally or before `SOUL_KV` is bound, it seamlessly falls back to `localStorage` (`soul_harvester_daily_v1`) with the same `03:00 UTC` daily reset.

## Sanctum Profile & Blood Feuds

- Click **Sign In** in the top bar to claim your Riot ID (`GameName#TAG`) and server shard — no password or Riot OAuth needed.
- Every harvest records who reaped whom locally (`soul_harvester_reap_graph_v1`) and syncs globally via `functions/api/reaps.js` (`/api/reaps`) using the same `SOUL_KV` Cloudflare KV binding.
- Inside **Sanctum Profile**, view:
  - **Who Reaped Me** (with a 1-click **Reap Back** revenge button and top-bar incoming badge)
  - **Souls I Reaped** (with Reaper Rank titles from *Wandering Wisp* to *Lord of the Black Mist*)
  - **Blood Feuds** (mutual rivalry scorecards whenever two summoners have reaped each other)
- Signed-in reaper attribution also appears in **Vault Soul Ward** lookups, the **Soul Shielded** screen, **Blood Feud Revenge** callouts on the calm-down screen, and shareable **Harvest Receipts**.

## Deploying to Cloudflare Pages

1. Connect this repository in **Cloudflare Pages** (or drag-and-drop `index.html`, `styles.css`, and `js/`).
2. Set **Framework preset** to `None`.
3. Leave **Build command** blank and set **Build output directory** to `/`.

## Opening in Visual Studio Enterprise (2026)

- **Open project folder:** Double-click `Open-VisualStudio.exe` inside this folder (launches Visual Studio `18` / 2026 directly on `d:\SoulHarvesting`).
- **Preview in browser from Visual Studio:** Select **Preview Soul Harvester (Browser)** in the toolbar and press **Ctrl+F5** / **F5**, or double-click `index.html` directly.
