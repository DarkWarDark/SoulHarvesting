# Soul Harvester — Planned Implementations Roadmap

Implementation blueprint for upcoming sessions. Everything below is designed for the existing pure static HTML/CSS/JS + Cloudflare Pages Functions (`SOUL_KV`) stack with zero build-step dependencies.

---

## Completed Milestones
- [x] **Downloadable Soul Receipt / Bounty Card (PNG Export)** — `js/receiptCard.js`, Save Card (PNG) & Copy Image buttons in `js/reapStage.js`.
- [x] **Global Vault, 1h Soul Shield & 14/hr User Limit (`/api/souls`)** — `functions/api/souls.js`, `functions/api/souls/[key].js`, auto-enabled `RemoteSoulAdapter` with offline fallback in `js/soulStore.js` and `js/soulShield.js`, plus visible `0/14` **Hourly Reaps** counter card.
- [x] **Pre-Filled "Reap Link" & Profile Check URL Params** — `/?target=...&region=...&crime=...`, `/?check=profile`, and **Copy Challenge Link** in `js/profile.js` / `js/share.js`.
- [x] **5th Ritual: Mordekaiser *Realm of Death*** — Purple `#a855f7`, timed `00:00–03:00 UTC` unlock window with crossed-chain lock & live *"Mordekaiser is coming in ..."* countdown, bespoke stage FX/SFX/mist, and ritual-colored 9–10 tilt chuckle banner.
- [x] **Daily Top Reapers & Top Sins Leaderboard (`/api/leaderboard`)** — `functions/api/leaderboard.js` reusing `03:00 UTC` helpers + 48h TTL from `daily.js`, single KV key `leaderboard:${dayKey}`, Top 10 Harvesters & Top 5 Sins tabs in Sanctum Vault with local fallback.
- [x] **Ko-fi "Tribute to the Lantern" (Support / Donations)** — `ns.KOFI` in `js/data.js` (`https://ko-fi.com/trefla`), bottom-left floating **"Feed the Lantern"** gold/obsidian pill + **"Support the Reap Master"** Tribute modal in `index.html` / `js/app.js` / `css/modals.css`, and subtle post-harvest calm-down support link in `js/reapStage.js`.
- [x] **Live "Mist Feed" (Recent Global Harvests Ticker)** — `functions/api/feed.js` (single KV key `feed:recent`, 15-item cap, 24h TTL), `getRecentFeed()` / `pushFeedEvent()` in `js/soulStore.js` with local fallback, and collapsible **"Whispers from the Mist"** ticker bar in `index.html` / `js/app.js` / `css/base.css` (auto-refreshes every 50s while visible).
- [x] **Dynamic Discord / OpenGraph Embeds for Shared Links** — `og-card.png` (`1200×630` Shadow Isles banner), OG & Twitter Card meta tags in `index.html`, and `functions/_middleware.js` using Cloudflare `HTMLRewriter` to dynamically rewrite embed title, description, URL, and ritual `theme-color` for `?target=` and `?check=profile` links.
- [x] **Interactive Lantern Easter Egg & Mordekaiser Voicelines** — Clickable lantern pokes with custom audio cues (`audio/lantern-poke-*.mp3`, `audio/morde-*.mp3`) and Mordekaiser background glimpse (`img/morde-glimpse.jpg`) while the event is active.
- [x] **SEO, Structured Data & Search Engine Indexing** — Canonical URL, `robots.txt`, `sitemap.xml`, JSON-LD `WebApplication` schema, Google Search Console & Bing Webmaster Tools verification, and crawler-friendly static HTML copy in `index.html`.
- [x] **PWA App Manifest & Cloudflare Web Analytics** — `manifest.json`, Shadow Isles lantern app icons (`img/icon.svg`, `img/icon-192.png`, `img/icon-512.png`), Apple/mobile web app meta tags, and privacy-friendly Cloudflare Web Analytics.
- [x] **Expanded Ritual Dialogue Variety** — Non-repeating shuffled pools of live ritual messages, verdict banners, and post-harvest calm quotes for every ritual.

---

## Next Up — Detailed Implementation Plan

### 1. Ko-fi "Tribute to the Lantern" (Support / Donations)
Add a tasteful, Shadow Isles-themed Ko-fi support flow so visitors can tip without breaking immersion.

- **UX / Placement:**
  - Subtle **"Feed the Lantern"** pill in the top bar or footer (`href="https://ko-fi.com/<your-handle>"` or opens a themed Tribute modal).
  - Compact one-line link on the post-harvest calm-down screen (e.g., *"Saved your LP mental? Toss a coin to the Warden"*).
  - Optional Tribute modal explaining what donations cover (domain, coffee, future rituals) with a prominent Ko-fi CTA button (`target="_blank" rel="noopener noreferrer"`).
- **Files to update:**
  - `js/data.js` — Add `ns.KOFI = { url: 'https://ko-fi.com/<handle>', label: 'Feed the Lantern' }` (single config source).
  - `index.html` — Add the footer/nav Tribute trigger and optional Tribute modal markup.
  - `js/reapStage.js` — Add subtle support footer link inside the calm-down panel.
  - `styles.css` — Gold/obsidian Tribute pill & modal styling.

---

### 2. Unlockable Lantern Themes Tied to Reaper Rank
Reward outgoing harvests and Reaper Ranks (*Wandering Wisp* → *Lord of the Black Mist*) with selectable visual themes that override the lantern and mist palette.

- **Proposed Themes:**
  - **Shadow Isles Emerald** (`#2de2b3`, unlocked at 0 reaps — *Wandering Wisp*)
  - **Blood Moon Crimson** (`#ef4444`, unlocked at 3 reaps — *Chain Warden*)
  - **Spirit Blossom Violet** (`#a855f7`, unlocked at 7 reaps — *Lantern Keeper*)
  - **High Noon Ember** (`#f97316`, unlocked at 15 reaps — *Shadow Reaper*)
  - **Ruined King Gold** (`#facc15`, unlocked at 30 reaps — *Lord of the Black Mist*)
- **Behavior:**
  - Persist selection in `localStorage` (`soul_harvester_theme_v1`), with an option for **"Follow Ritual Accent"** (default) or a pinned unlocked theme.
  - Locked themes display a progress bar (`4/7 reaps to unlock`) and cannot be equipped until the threshold is met (using max of local ledger total & profile outgoing count).
- **Files to update:**
  - `js/data.js` — Add `ns.LANTERN_THEMES` with `id`, `name`, `accent`, `halo`, `minReaps`, and `rankTitle`.
  - `js/profile.js` — Add a compact **Lantern Theme Picker** grid inside the Sanctum Profile modal.
  - `js/lantern.js`, `js/mistCanvas.js`, `js/app.js` — Apply active theme override on load and when changed.
  - `styles.css` — Swatch cards, lock overlay, and active ring styling.

---

### 3. Live "Mist Feed" (Recent Global Harvests Ticker)
Make the Sanctum feel alive on first visit with a compact, toggleable feed of recent harvests across all users.

- **Backend Design (Single KV Key):**
  - `functions/api/feed.js` (new) — Uses `SOUL_KV` key `feed:recent` (JSON array capped at 15 items, 24h TTL).
  - `GET /api/feed` — Returns `{ items: [...], scope: 'global' }` (or `503 { error: 'kv_not_bound' }` when offline).
  - `POST /api/feed` — Accepts `{ wardenName, targetRiotId, region, ritualId, crime }`, sanitizes all strings (stripping HTML/URLs), prepends `{ id, wardenName, targetRiotId, region, ritualId, crime, timestamp }`, trims to 15 entries, and saves.
- **Frontend:**
  - `js/soulStore.js` — Add `getRecentFeed()` and `pushFeedEvent()` with local fallback (using existing local reap events).
  - `index.html`, `js/app.js`, `styles.css` — Add a sleek collapsible **"Whispers from the Mist"** ticker bar (above the footer or inside Vault) that auto-refreshes every 45–60 seconds while visible.

---

### 4. "Soul Graveyard" / Personal Tilt Analytics
Give players a fun personal stats recap built 100% client-side from their existing ledger & profile history (zero extra KV writes).

- **Metrics to compute:**
  - **Most Used Ritual** (with icon & percentage)
  - **Most Logged Sin** (top crime tag/note)
  - **Total Souls Sealed** & **Peak Tilt Released** / **Average Tilt** (store `tiltLevel` on ledger entries going forward)
  - **Nemesis Summary** (if signed into Sanctum Profile)
- **Files to update:**
  - `js/ledger.js` — Save `tiltLevel` on new ledger records and add a compact summary stats header inside the **My Souls** drawer (or a dedicated Stats tab in Profile).
  - `js/app.js` — Pass `state.tiltValue` into `ledger.record(...)`.
  - `styles.css` — Compact analytics stat pills inside the ledger drawer.

---

### 5. Rotating Event & Secret Tilt-10 Rituals
Build on the timed Mordekaiser (`00:00–03:00 UTC`) hook with additional special rituals that reward timing or extreme tilt.

- **Ideas:**
  - **Tilt 10/10 Secret Ritual** (e.g., *Viego's Ruination* or *Fiddlesticks Crowstorm*): Unlocks dynamically whenever the user drags the Tilt-O-Meter to `10/10 (Chat Restricted)`.
  - **Weekend Boss Rotation:** Swap or add a Friday–Sunday UTC special ritual alongside Mordekaiser's midnight window.
- **Files to update:**
  - `js/data.js` — Extend ritual gating rules (`minTilt: 10` or `utcDays: [5, 6, 0]`).
  - `js/reapStage.js`, `js/audio.js`, `js/mistCanvas.js`, `styles.css` — Stage FX, Web Audio SFX, and mist bursts for each new ritual.
  - `functions/api/souls.js` — Add new ritual IDs to `VALID_RITUALS`.

---

### 6. Dynamic Discord / OpenGraph Embeds for Shared Links
Turn plain URLs like `https://soulharvesting.pages.dev/?target=Yasuo%23EUW&crime=0/10+Powerspike` into rich Discord & X preview cards.

- **Implementation:**
  - Add static default `og:title`, `og:description`, `og:image`, `og:url`, and `twitter:card` (`summary_large_image`) tags in `index.html` plus a clean static `og-card.png` banner in the repo root.
  - Optional Cloudflare Pages Middleware (`functions/_middleware.js`) using `HTMLRewriter`: when `?target=` is present on `/`, dynamically rewrite `<meta property="og:title">` to *"Harvest Yasuo#EUW's Soul — Soul Harvester"* and `<meta property="og:description">` to include the sanitized crime quote so Discord embeds show the exact bounty!

---

## Future / Optional: Verified Riot ID Login
If Riot approves a Developer Portal product later:
- **Option A — Riot Sign-On (RSO):** Add `functions/api/auth/{login,callback,me,logout}.js` using `RIOT_CLIENT_ID`, `RIOT_CLIENT_SECRET`, and `SESSION_SECRET`, verifying identity via `GET /riot/account/v1/accounts/me`.
- **Option B — Summoner Icon Verification:** Use a standard Production Riot API key to confirm a user temporarily equipped a designated free profile icon, then issue a signed session cookie.
