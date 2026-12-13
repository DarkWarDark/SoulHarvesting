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
│   ├── presences.css            # Ambient Mordekaiser, Viego, Kindred's Gaze & Fiddlesticks Witching Hour presences
│   ├── rituals.css              # Reap stage shell, 5 standard ritual FX, calm screen, self-reap & shield
│   ├── encounters.css           # Rare boss encounters (Kalista, Karthus, Viego, Kindred) & Ruined Echo seal
│   └── modals.css               # Sanctum Vault, Compendium, Account Profile & Ko-fi Tribute modals
├── audio/
│   ├── thresh/                  # Thresh voicelines, laughs & lantern poke clips
│   ├── mordekaiser/             # Mordekaiser Realm of Death voicelines & Nightfall Q slam SFX
│   ├── kalista/                 # Kalista Fate's Call voicelines
│   ├── karthus/                 # Karthus Requiem voicelines
│   ├── viego/                   # Viego Sovereign's Domination laugh & 14 voicelines
│   ├── kindred/                 # Structured into champions/ (Karthus), encounters/ (6), easteregg/ (3 arrival + lantern)
│   └── fiddlesticks/            # 9 Witching Hour voicelines, trimmed scythe swing SFX & looping ambient horror music
├── img/
│   ├── champions/               # thresh, morde, kalista, karthus, viego, kindred-{ready,cutout,shot,gaze} & fiddlesticks 5-part rig
│   └── icon*.{svg,png}          # PWA & favicon assets
├── functions/
│   ├── _middleware.js           # Dynamic OpenGraph / Discord embed metadata for bounty links
│   └── api/
│       ├── _shared.js           # Shared KV, JSON, sanitization, write guards, achievement bonuses & public records
│       ├── achievements.js      # Server-authoritative achievement grants (e.g. lantern Easter egg)
│       ├── auth.js              # Discord-only session verify, logout & revoke_sessions (sessionVersion)
│       ├── auth/
│       │   ├── discord.js       # Discord OAuth2 redirect + HttpOnly CSRF state cookie & KV nonce
│       │   └── discord/callback.js # OAuth2 token exchange, Discord user lookup & session creation
│       ├── daily.js             # Global daily harvest counter (00:00 UTC reset, KV)
│       ├── feed.js              # Masked preset-only Whispers from the Mist ticker (KV)
│       ├── leaderboard.js       # Session-verified Daily Top Harvesters & Top 5 Sins (KV)
│       ├── reaps.js             # Session-verified Harvests & anonymous Soul Alerts (KV)
│       ├── souls.js             # Global Soul Ward, hourly cap, 2-stage weighted RNG, Viego & achievements (KV)
│       └── souls/[key].js       # Exact-key Soul Ward lookup & reap endpoint (KV)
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
│       ├── reapStage.js         # Ritual playback, Kalista/Karthus/Viego/Kindred encounters & calm-down screen
│       ├── profile.js           # Sanctum Account modal, 13-achievement tracker & 7-champion Compendium modal
│       ├── vault.js             # Sanctum Vault: Daily Leaderboard & Soul Ward cooldown lookup
│       ├── mistFeed.js          # Collapsible "Whispers from the Mist" live ticker
│       ├── eventsHud.js         # Mordekaiser timed event, dynamic Surge odds, Viego HUD, Kindred's Gaze & 1s ticker
│       ├── fiddlesticks.js      # 03:33–04:44 Witching Hour Crowstorm ambush, 5-part rig & interactive crow swarm
│       ├── devPreview.js        # DevTools preview & testing helpers (SoulHarvester.preview*)
│       └── app.js               # Main Sanctum wiring, form handlers, URL params & audio controls
├── scripts/
│   └── verify.mjs               # Zero-dependency syntax, asset, CSS, frontend & API test runner
├── .vs/launch.vs.json           # Visual Studio 2026 F5 browser preview launcher
└── Open-VisualStudio.exe        # Double-click to open this folder in Visual Studio 2026
```

## Soul Shield & Soul Registry

- Riot IDs are normalized to `gamename#tag` (trimmed, lowercased, whitespace collapsed) and used as lookup keys.
- Re-reaping a soul inside its standard **1-hour Soul Shield** cooldown (reducible down to **50m** via Kalista achievements, or **12-hour Kalista Ward**) is blocked with a live countdown; once it expires, the soul can be reaped again.
- Per-user hourly harvest limit is **14 reaps/hour** (upgradable up to **20/hr** via achievements; resets every clock hour).
- **Scalable Two-Stage Rare Encounters**: Stage 1 rolls a fixed total rare encounter chance (**2%** normally, boosted to **5%** during Mordekaiser's `20:00–00:00 UTC` *Black Mist Surge*, upgradable by up to **+0.6%** via achievements); Stage 2 picks from a weighted champion pool (**Kalista — *Fate's Call*** 12h ward, **Karthus — *Requiem*** `+3 Souls`, **Viego — *Sovereign's Domination*** persistent Ruined King Mode with **10%** → **12%** `+2 Souls` Ruined Echo & Exclusive Event Lock until cap or hour reset).
- **Kindred — *Lamb's Respite* (Separate Wildcard Intervention & Background Easter Egg)**: Rolled independently from the Stage 1/2 pool (**0.5%** on standard reaps, **8%** boss hijack when Karthus/Kalista/Viego spawns, **1%** per reap during active Viego Ruined King Mode — bypassing Viego's exclusive lock for `~0.65%` base / `~0.88%` Surge overall). Kindred enters from the opposite side, draws and shoots a spectral white/electric-blue arrow from her bow, cuts off the rival's voiceline, assimilates the card, denies the harvest (`+0 Souls`, target stays unwarded, ends Viego / cancels Karthus `+3` / shatters Kalista 12h ward), and still spends `+1` hourly quota. Cancelling a champion unlocks the Gold achievement **Lamb's Denial** (`+2` hourly reap cap). Separately, the rare **Kindred's Gaze** background Easter egg (`1.2%` on load / `0.8%` per minute, excluded during Mordekaiser, Viego, Fiddlesticks & active encounters) shifts the Sanctum to a frost-blue theme for 2–3 minutes with arrival audio and a 6-click lantern Easter egg.
- **Fiddlesticks — *03:33–04:44 Witching Hour* (Client-Side Crowstorm Ambush)**: Active exclusively between `03:33` and `04:44` local browser time (once per night via `sh_fiddle_ambush_<YYYY-MM-DD>`, pausing on hidden tabs, open modals, or active encounters/harvests, with Compendium-aware escalating probability curves and bidirectional Kindred's Gaze mutual exclusion). Launches a chaotic counter-rotating crow vortex, a 5-part articulated full-body scarecrow rig stalking the bottom edge with scythe lunge attacks, pitch-black darkness with peering glowing eyes, looping fade-in/out horror music, 9 cycling voicelines, interactive tattered crows, retaliation attacks on ritual/lantern/tribute clicks, a local Mist Feed mimicry whisper, a session `"03:33 TERRIFIED"` receipt stamp, and the hidden Mythic achievement **Harbinger of 03:33** (`+1` hourly reap cap & `+0.1%` rare chance).
- The Vault offers an exact-match Riot ID lookup showing **Warded / Exposed** cooldown status, last ritual, and realm (no public hall of shame or player crime logs).
- After harvesting (or a Kalista / Kindred intervention), the stage offers **Save Card (PNG)** (`1200×630`), **Story Poster (9:16)** (`1080×1920`), **Copy Image**, and **Copy Receipt** (including Kindred's spectral-white unwarded card and the forged **Iron-Clad Receipt Accent** once *Iron Revenant* is unlocked).
- All reads/writes go through `SoulStoreService` in `js/core/soulStore.js` with Cloudflare Pages Functions (`/api/*`) + `SOUL_KV` in production and automatic `localStorage` fallback when running offline.

## Global Daily Counter, Leaderboard & Mist Feed

- **Today's Harvest** & **Daily Top Reapers** reset automatically every day at **00:00 UTC** (`SOUL_KV`).
- **Top 10 Harvesters** displays logged-in **Sanctum account usernames** (never Riot IDs), and **Top 5 Sins** + **Whispers from the Mist** are masked and restricted to official preset sin pills so no player names or custom text are broadcast publicly.
- **How to enable Global persistence on Cloudflare Pages:**
  1. In Cloudflare Dashboard, create a **Workers KV** namespace (e.g. `soul-harvester-kv`).
  2. In your Cloudflare Pages project, open **Settings → Functions → KV namespace bindings** and add variable name `SOUL_KV` pointing to that namespace.
  3. Redeploy — all `/api/*` endpoints automatically switch from local fallback to global KV storage.

## Sanctum Account, Achievements & Shadow Isles Compendium

- Click **Sign In** in the top bar for one-click passwordless **Discord OAuth2** sign-in (`identify` scope only — no passwords, no email, no server list). Sessions use SHA-256 hashed `HttpOnly` cookies with CSRF `Sec-Fetch-Site` guards and `sessionVersion`-based **Sign Out All Devices** revocation (`functions/api/auth.js`, `functions/api/auth/discord.js`, `functions/api/auth/discord/callback.js`).
- **13 Achievements** (Bronze, Silver, Gold, Mythic — with Secret `?????` masking until unlocked and tier-specific Web Audio unlock chimes) grant permanent, stackable account upgrades enforced in `SOUL_KV`:
  - **Max stacked buffs:** `+0.6%` Stage 1 rare encounter chance (`2.6%` base / `5.6%` Surge), `-10m` Soul Shield cooldown (`60m → 50m`), `+6` Hourly Reap Cap (`14 → 20/hr`, including `+2` from Kindred's *Lamb's Denial* & `+1` from Fiddlesticks' *Harbinger of 03:33*), `+2%` Viego Ruined Echo chance (`10% → 12%`), `1%` **Twin Harvest** chance to double all souls on any reap (`1→2`, `2→4`, `3→6`), the **Iron-Clad Receipt Accent**, and the session **`03:33 TERRIFIED`** receipt stamp.
- **Shadow Isles Compendium**: Click **Compendium** in the top bar to view all 7 champions (**Thresh**, **Mordekaiser**, **Kalista**, **Karthus**, **Viego**, **Kindred**, **Fiddlesticks**) with portraits, lore, and encounter mechanics unlocked as you witness them.
- Inside **Sanctum Account**, view:
  - **Alerts** (private, strictly anonymous notifications once Riot ID binding via the Riot API is enabled — reapers are never named)
  - **Harvests** (session-verified personal harvest history & Reaper Rank from *Wandering Wisp* to *Lord of the Black Mist*, counting Karthus/Viego/Twin Harvest bonus souls)
  - **Achievements** (live perk summary & progress toward all 13 achievements)
  - **Security** (verified Discord identity & one-click Sign Out All Devices)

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
4. Bind a Workers KV namespace named `SOUL_KV` under **Settings → Functions → KV namespace bindings** (for both Production and Preview if using a `testing` branch).
5. Add `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` as encrypted secrets under **Settings → Variables and secrets**, and register `https://<your-domain>/api/auth/discord/callback` in the Discord Developer Portal OAuth2 Redirects.

## Opening in Visual Studio Enterprise (2026)

- **Open project folder:** Double-click `Open-VisualStudio.exe` inside this folder (launches Visual Studio `18` / 2026 directly on `d:\SoulHarvesting`).
- **Preview in browser from Visual Studio:** Select **Preview Soul Harvester (Browser)** in the toolbar and press **Ctrl+F5** / **F5**, or double-click `index.html` directly.
