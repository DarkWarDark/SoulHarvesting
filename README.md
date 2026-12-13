# Soul Harvester — Shadow Isles Tilt Sanctum
https://soulharvesting.pages.dev/
A pure static HTML, CSS, and JavaScript web app (`soulharvesting.pages.dev`) with zero Python or build-step dependencies, ready for **Cloudflare Pages**.

## Project Structure

```text
SoulHarvesting/
├── index.html                   # Main Shadow Isles Sanctum page & modals
├── 404.html                     # Shadow Isles 404 fallback page
├── css/
│   ├── tokens.css               # Design tokens, layer scale, shared controls, focus & reduced motion
│   ├── sanctum.css              # Sanctum shell, top bar, lantern, altar form, Mist Feed & typing FX
│   ├── presences.css            # Ambient Mordekaiser & Viego presences, edge mist & Ruined King theme
│   ├── rituals.css              # Reap stage shell, 5 standard ritual FX, calm screen, self-reap & shield
│   ├── encounters.css           # Rare boss encounters (Kalista, Karthus, Viego) & Ruined Echo seal
│   └── modals.css               # Ledger drawer, Sanctum Vault, Account Profile & Ko-fi Tribute modal
├── audio/
│   ├── thresh/                  # Thresh voicelines, laughs & lantern poke clips
│   ├── mordekaiser/             # Mordekaiser Realm of Death voicelines & Nightfall Q slam SFX
│   ├── kalista/                 # Kalista Fate's Call voicelines
│   ├── karthus/                 # Karthus Requiem voicelines
│   └── viego/                   # Viego Sovereign's Domination laugh & 14 voicelines
├── img/
│   ├── champions/               # kalista-cutout.png, karthus-cutout.png, morde-cutout.png, viego-cutout.png
│   └── icon*.{svg,png}          # PWA & favicon assets
├── functions/
│   ├── _middleware.js           # Dynamic OpenGraph / Discord embed metadata
│   └── api/
│       ├── _shared.js           # Shared KV, JSON, sanitization, write guards & public record helpers
│       ├── auth.js              # Account Register/Login/Logout (PBKDF2-SHA256 + HttpOnly sessions)
│       ├── daily.js             # Global daily harvest counter (03:00 UTC reset, KV)
│       ├── feed.js              # Masked preset-only Whispers from the Mist ticker (KV)
│       ├── leaderboard.js       # Session-verified Daily Top Harvesters & Top 5 Sins (KV)
│       ├── reaps.js             # Session-verified My Harvests & anonymous Soul Alerts (KV)
│       └── souls.js             # Global 1h Soul Ward, 14/hr limit, 2-stage weighted RNG & Viego state (KV)
├── js/
│   ├── core/
│   │   ├── utils.js             # Shared escaping, storage, HTTP fetch timeout, decks, color & modal helpers
│   │   ├── data.js              # Ritual definitions, preset sins, tilt tiers, rare encounters & ranks
│   │   ├── soulStore.js         # Storage/backend adapter (SOUL_KV HTTP + localStorage fallback)
│   │   ├── soulShield.js        # Riot ID validation, rate limiting & 1h Soul Shield registry
│   │   └── share.js             # OP.GG URL builder, bounty links & shareable harvest receipts
│   ├── fx/
│   │   ├── audio.js             # Declarative Web Audio SFX recipes & shuffled champion voice decks
│   │   ├── mistCanvas.js        # Fullscreen spectral mist & ritual burst particle canvas
│   │   ├── lantern.js           # Interactive SVG Soul Lantern & orbiting wisps
│   │   ├── receiptCard.js       # 1200×630 PNG Receipt Card & 9:16 Story Poster exporter
│   │   └── typingFx.js          # Letter-by-letter spectral typing mirror & keystroke sparks
│   └── ui/
│       ├── reapStage.js         # Ritual playback, Kalista/Karthus/Viego encounters & calm-down screen
│       ├── ledger.js            # localStorage-backed "My Souls" drawer
│       ├── profile.js           # Sanctum Account modal: Register/Login, Soul Alerts & Riot binding
│       ├── vault.js             # Sanctum Vault: Daily Leaderboard & Soul Ward cooldown lookup
│       ├── mistFeed.js          # Collapsible "Whispers from the Mist" live ticker
│       ├── eventsHud.js         # Mordekaiser timed event, Viego Ruined King HUD & 1s ticker
│       ├── devPreview.js        # DevTools preview commands (SoulHarvester.preview*)
│       └── app.js               # Main Sanctum wiring, form handlers, URL params & audio controls
├── scripts/
│   └── verify.mjs               # Zero-dependency syntax, asset, CSS, frontend & API test runner
├── .vs/launch.vs.json           # Visual Studio 2026 F5 browser preview launcher
└── Open-VisualStudio.exe        # Double-click to open this folder in Visual Studio 2026
```

## Soul Shield & Soul Registry

- Riot IDs are normalized to `gamename#tag` (trimmed, lowercased, whitespace collapsed) and used as lookup keys.
- Re-reaping a soul inside its standard **1-hour Soul Shield** cooldown (or **12-hour Kalista Ward**) is blocked with a live countdown; once it expires, the soul can be reaped again.
- Per-user hourly harvest limit is **14 reaps/hour** (resets every clock hour).
- **Scalable Two-Stage Rare Encounters**: Stage 1 rolls a fixed total rare encounter chance (**2%** normally, boosted to **5%** during Mordekaiser's `00:00–03:00 UTC` *Black Mist Surge*); Stage 2 picks from a weighted champion pool (**Kalista — *Fate's Call*** 12h ward, **Karthus — *Requiem*** `+3 Souls`, **Viego — *Sovereign's Domination*** persistent Ruined King Mode with 10% `+2 Souls` Ruined Echo & Exclusive Event Lock until `14/14` or hour reset).
- The Vault offers an exact-match Riot ID lookup showing **Warded / Exposed** cooldown status, last ritual, and realm (no public hall of shame or player crime logs).
- After harvesting (or a Kalista intervention), the stage offers **Save Card (PNG)** (`1200×630`), **Story Poster (9:16)** (`1080×1920`), **Copy Image**, and **Copy Receipt**.
- All reads/writes go through `SoulStoreService` in `js/core/soulStore.js` with Cloudflare Pages Functions (`/api/*`) + `SOUL_KV` in production and automatic `localStorage` fallback when running offline.

## Global Daily Counter, Leaderboard & Mist Feed

- **Today's Harvest** & **Daily Top Reapers** reset automatically every day at **03:00 UTC** (`SOUL_KV`).
- **Top 10 Harvesters** displays logged-in **Sanctum account usernames** (never Riot IDs), and **Top 5 Sins** + **Whispers from the Mist** are masked and restricted to official preset sin pills so no player names or custom text are broadcast publicly.
- **How to enable Global persistence on Cloudflare Pages:**
  1. In Cloudflare Dashboard, create a **Workers KV** namespace (e.g. `soul-harvester-kv`).
  2. In your Cloudflare Pages project, open **Settings → Functions → KV namespace bindings** and add variable name `SOUL_KV` pointing to that namespace.
  3. Redeploy — all `/api/*` endpoints automatically switch from local fallback to global KV storage.

## Sanctum Account & Anonymous Soul Alerts

- Click **Sign In** in the top bar to **Register** or **Sign In** with a Sanctum username & password (`functions/api/auth.js` using PBKDF2-SHA256 salted hashes and SHA-256 hashed `HttpOnly` session cookies).
- Inside **Sanctum Account**, view:
  - **My Harvests** (session-verified personal harvest history & Reaper Rank from *Wandering Wisp* to *Lord of the Black Mist*, counting `+3` Karthus bonuses)
  - **Soul Alerts** (private, strictly anonymous notifications once Riot ID binding via the Riot API is enabled — reapers are never named)
  - **League Account Binding** (ready for Riot API / RSO summoner verification)

## Verification & Automated Tests

Run the zero-dependency verification suite anytime after editing files (requires Node 18+):

```bash
node scripts/verify.mjs
```

It validates frontend/backend syntax, HTML/CSS/JS asset links (including orphan asset detection), DOM ID cross-references, CSS brace/keyframe integrity, core frontend unit tests, and end-to-end Cloudflare Functions integration tests against an in-memory `SOUL_KV` mock.

## Deploying to Cloudflare Pages

1. Connect this repository in **Cloudflare Pages**.
2. Set **Framework preset** to `None`.
3. Leave **Build command** blank and set **Build output directory** to `/`.
4. Bind a Workers KV namespace named `SOUL_KV` under **Settings → Functions → KV namespace bindings**.

## Opening in Visual Studio Enterprise (2026)

- **Open project folder:** Double-click `Open-VisualStudio.exe` inside this folder (launches Visual Studio `18` / 2026 directly on `d:\SoulHarvesting`).
- **Preview in browser from Visual Studio:** Select **Preview Soul Harvester (Browser)** in the toolbar and press **Ctrl+F5** / **F5**, or double-click `index.html` directly.
