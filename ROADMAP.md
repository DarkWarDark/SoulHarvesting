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
- [x] **Security, Polish & Self-Reap Mirror Ward Easter Egg** — First-play voice volume fix, per-IP write rate limiting + same-origin guards across `/api/*`, Cloudflare `_headers`, Shadow Isles `404.html`, *My Souls* search & Card/`9:16` export, mobile Web Share sheet for Story Posters, `:focus-visible` & modal focus restoration, and white-dark monochrome **Mirror Ward** self-reap popup.

---

## Next Up — Planned for Next Session

### 1. Karthus — *Requiem* (1% Rare Encounter)
- **Sky-Beam Ritual & Bonus:** Vertical Requiem sky-beam locks onto the target and detonates for a **Multiple Harvest (`+3 Souls`)** on the user's **My Souls** ledger, **Daily Harvest Counter**, and **Daily Leaderboard**, plus a special **"Marked by Requiem"** highlight broadcast in *Whispers from the Mist*.
- **Mutually Exclusive Exact 1% Rolls:** Use a single partitioned RNG roll (`0.00–0.01` Kalista *Fate's Call*, `0.01–0.02` Karthus *Requiem*, `0.02–1.00` normal harvest) in both `functions/api/souls.js` and local fallback so both rare encounters have an exact 1% chance and can never collide or interfere with each other.
- **Visual Apparition (Left-Side Entry):** Crop out Karthus cleanly like `img/kalista-cutout.png`, horizontally **invert/mirror** the image so he faces right, and animate him emerging from the **left side of the screen** (mirroring Kalista's right-side lunge).

### 2. Custom Domain + Dynamic OG Card Image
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
