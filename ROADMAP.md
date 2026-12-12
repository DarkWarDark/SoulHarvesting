# Soul Harvest — Roadmap & Architecture Map

Blueprint for upcoming sessions on the static HTML/CSS/JS + Cloudflare Pages Functions (`SOUL_KV`) stack (zero build step).

---

## Completed Milestones
- [x] **Downloadable Soul Receipt & Vertical `9:16` Wanted Story Poster (PNG Export)** — `js/receiptCard.js` (`1200×630` receipt card + `1080×1920` *"WANTED BY THE BLACK MIST"* story poster), Save Card, Story Poster (9:16), & Copy Image buttons in `js/reapStage.js`.
- [x] **Global Vault, 1h Soul Shield & 14/hr User Limit (`/api/souls`)** — `functions/api/souls.js`, `functions/api/souls/[key].js`, `RemoteSoulAdapter` with offline fallback in `js/soulStore.js` & `js/soulShield.js`, plus visible `0/14` **Hourly Reaps** bar.
- [x] **Pre-Filled "Reap Link", Bounty Copy & Profile Check URL Params** — `/?target=...&region=...&crime=...&ritual=...`, `/?check=profile`, altar **Copy Bounty Link** button, and **Copy Challenge Link** in `js/profile.js` / `js/share.js`.
- [x] **Rotating Event & 5th Ritual: Mordekaiser *Realm of Death*** — Forged iron green-gray aesthetic, timed `00:00–03:00 UTC` unlock window with crossed-chain lock & live countdown, background silhouette glimpse (`img/morde-glimpse.jpg`), and custom voicelines.
- [x] **Daily Top Reapers & Top Sins Leaderboard (`/api/leaderboard`)** — `functions/api/leaderboard.js` (`03:00 UTC` reset, 48h TTL), Top 10 Harvesters & Top 5 Sins tabs in Sanctum Vault.
- [x] **Ko-fi "Tribute to the Lantern" (Support / Donations)** — `ns.KOFI` in `js/data.js`, floating bottom-left **"Feed the Lantern"** pill, **"Support the Reap Master"** modal, and subtle calm-down support link.
- [x] **Live "Mist Feed" (*Whispers from the Mist*)** — `functions/api/feed.js` (`feed:recent`, 15-item cap, 24h TTL), `getRecentFeed()` / `pushFeedEvent()` in `js/soulStore.js`, and collapsible live ticker in `index.html` / `js/app.js`.
- [x] **Dynamic Discord / OpenGraph Embeds for Shared Links** — `og-card.png` (`1200×630`), OG & Twitter Card meta tags, and `functions/_middleware.js` (`HTMLRewriter`) rewriting embed title, description, URL, and ritual `theme-color`.
- [x] **Interactive Lantern Easter Egg & Expanded Ritual Dialogue** — 23-poke lantern Easter egg, non-repeating shuffled pools of ritual messages, verdicts, and calm quotes, plus a rare encounter in the mist.
- [x] **SEO, Structured Data & Search Engine Indexing** — Canonical URL, `robots.txt`, `sitemap.xml`, JSON-LD `WebApplication` schema, Google Search Console & Bing Webmaster Tools verification.
- [x] **PWA App Manifest & Cloudflare Web Analytics** — `manifest.json`, Shadow Isles lantern icons (`img/icon.svg`, `img/icon-192.png`, `img/icon-512.png`), mobile web-app tags, and cookie-free Cloudflare Web Analytics.
- [x] **Single-Screen UI, Canvas Performance Overhaul & QoL** — Zero-scroll desktop layout, delta-time normalized canvas with cached `64×64` glow sprites & zero `shadowBlur`, cleaner HUD (no debug status pills), master volume slider (`localStorage`), smart League lobby/chat paste cleanup, auto-region detection on `#TAG`, `prefers-reduced-motion` polish, and `.gitattributes`.

---

## Next Up — Cool Feature Ideas

### 1. Duo / "Bot Diff" Multi-Soul Harvest
Add an optional **"Harvest a Duo"** toggle on the altar so players can seal **two teammates at once** (e.g., an inting ADC + Support) in a single combo ritual with a dual-name bounty receipt card.

### 2. Role-Filtered Sin Presets
Organize quick-pick crime chips by League role (**Top / Jungle / Mid / ADC / Support**) so tilted players can one-click role-specific classics (*"Smited my cannon"*, *"Never roamed"*, *"0/10 powerspike"*, *"Support stole 3 kills"*, *"Split-pushed during Elder"*).

### 3. "Forgive & Release" Redemption Ritual
Add a **"Forgive & Release"** button inside **My Souls** for when a duo friend carries the next game (or you mistyped a name) — triggers a golden absolution flash and chime to free their spirit from your lantern.

### 4. Live Global "Rift Tilt Forecast"
Derive a lightweight daily weather line from `/api/leaderboard` showing today's Rift mood (e.g., *"Forecast: Severe Black Mist — #1 sin today: Blames Jungler"*).

### 5. Keyboard Shortcuts for Between-Queue Speed
Add quick hotkeys when not typing in an input: `1`–`5` to pick rituals, `/` to focus the Riot ID box, `M` to toggle mute, and `Esc` to close any open modal.

### 6. Custom Domain + Dynamic OG Card Image
Connect a custom domain to Cloudflare Pages (stronger branding + dedicated Search Console quota) and optionally render dynamic Discord embed images showing the exact target Riot ID and ritual color on the card itself.

---

## Future / Optional: Verified Riot ID Login
If Riot approves a Developer Portal product later:
- **Option A — Riot Sign-On (RSO):** Add `functions/api/auth/{login,callback,me,logout}.js` using `RIOT_CLIENT_ID`, `RIOT_CLIENT_SECRET`, and `SESSION_SECRET`, verifying identity via `GET /riot/account/v1/accounts/me`.
- **Option B — Summoner Icon Verification:** Use a Production Riot API key to confirm a user temporarily equipped a designated free profile icon, then issue a signed session cookie.

---

## Quick File Map (for Fast Navigation)
- `index.html` — Page shell, SEO/JSON-LD, PWA manifest links, modals, and altar form.
- `css/base.css` — Layout, top bar, volume pill, lantern, altar card, Mist Feed, and Mordekaiser aura.
- `css/rituals.css` — Stage overlays, ritual animations, shielded modals, and rare encounter visuals.
- `css/modals.css` — Vault, Profile, Ledger drawer, and Ko-fi Tribute modal styles.
- `js/data.js` — Ritual definitions, shuffled copy decks, tilt tiers, regions, and event configs.
- `js/soulStore.js` — `SOUL_KV` HTTP adapters + `localStorage` offline fallbacks (souls, daily, leaderboard, feed).
- `js/soulShield.js` — Riot ID validation, League chat paste cleanup, rate limits, and cooldown enforcement.
- `js/reapStage.js` — Full ritual playback, calm-down screen, shielded countdowns, and rare encounter stage.
- `js/audio.js` — Procedural Web Audio SFX, master volume `GainNode`, and shuffled voiceline decks.
- `js/mistCanvas.js` — Delta-time normalized background mist & burst particle engine.
- `js/lantern.js` — Interactive SVG lantern, orbiting wisps, and 23-poke Easter egg.
- `js/vault.js` / `js/profile.js` / `js/ledger.js` / `js/share.js` / `js/receiptCard.js` — Feature controllers & PNG export.
- `js/app.js` — Main wiring, form events, URL params, Mist Feed, and audio controls.
- `functions/` — Cloudflare Pages Functions (`_middleware.js`, `api/souls.js`, `api/daily.js`, `api/leaderboard.js`, `api/feed.js`, `api/reaps.js`).
