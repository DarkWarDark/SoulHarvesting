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
- [x] **Karthus — *Requiem* (1% Rare Encounter)** — Mutually exclusive partitioned 1% RNG (`0.00–0.01` Kalista *Fate's Call* turquoise, `0.01–0.02` Karthus *Requiem* deep dark green `#16804a`, `0.02–1.00` normal), left-side Karthus apparition (`img/champions/karthus-cutout.png`), vertical sky-beam detonation for **Multiple Harvest (`+3 Souls`)** across My Souls, Sanctum Account, Daily Counter, Daily Leaderboard, and Mist Feed, plus champion background art on exported `1200×630` Cards & `9:16` Story Posters.
- [x] **Riot API Policy Compliance, Account Auth & Asset Organization** — Sanctum Register/Login (`/api/auth` PBKDF2-SHA256 + SHA-256 hashed `HttpOnly` sessions), session-verified `/api/reaps` & `/api/leaderboard`, anonymous-only Soul Alerts, masked preset-only Mist Feed & Top 5 Sins, trimmed Vault cooldown lookup, verbatim Riot Legal Jibber Jabber disclaimer, letter-by-letter typing animation, `audio/{thresh,mordekaiser,kalista,karthus,viego}/`, `img/champions/`, and `functions/api/_shared.js`.
- [x] **Champion Animation & SFX Polish** — Slowed Kalista & Karthus entrances into single continuous living-sway lifecycle keyframes (eliminating exit flicker), centered Banish-to-Lantern chains onto the lantern (`transform-origin: 300px 80px`), matched Kalista turquoise banners & removed middots/dots from champion cards, and upgraded Mordekaiser *Realm of Death* with a spiked Nightfall Q mace-slam hitbox/fracture animation + custom Q slam SFX (`audio/mordekaiser/morde-q-slam.ogg`).
- [x] **Viego — *Sovereign's Domination*, Scalable Two-Stage Weighted Encounter Pool & UI Polish** — Replaced flat RNG with a Two-Stage Weighted Roll (`2%` Stage 1 base, boosted to `5%` during Mordekaiser's `00:00–03:00 UTC` *Black Mist Surge*, Stage 2 weighted pool across Kalista / Karthus / Viego), implemented Viego's persistent **Ruined King Mode** across `SOUL_KV` (`GET /api/souls?status=1` + `viego:hour:*`) and `localStorage` so it survives refreshes until `14/14` or hour reset, enforced Exclusive Event Lock + 10% **Ruined Echo (`+2 Souls`)**, wired all 15 `audio/viego/*.ogg` clips (`viego-encounter-laugh.ogg` + 14-clip persisted shuffled deck), added `viego-cutout.png` + fallback Ruined Crown visual presence & Card/`9:16` export hooks, and completed UI polish (removed Mist Feed & lantern counter dots, ritual-colored Reaped Today number, `44.44%` Tilt-O-Meter `5` tick alignment, cleaner Sanctum Account header, removed per-soul Release button in My Souls, and added *Black Mist Surge* banner).

---

## Next Up — Upcoming Milestones

### 1. Viego Art & Polish Follow-Up
- Fine-tune `img/champions/viego-cutout.png` positioning/sizing if desired, and optionally convert `audio/viego/*.ogg` → `.mp3` for iOS Safari compatibility.
- Optionally retire the separate *My Souls* drawer later and bring Card/`9:16` export + search directly into **Sanctum Account → My Harvests**.

### 2. Kindred — *Lamb's Respite* (Future Ultra-Rare / Wildcard Intervention)
- **Theme Color:** Luminous spectral **white (`#f8fafc`)**.
- **Ultimate Troll / Lore-Accurate Denial:** Kindred can **bypass Viego's exclusive event lock** and appear on *any* encounter — cancelling **Viego** (ends Ruined King Mode), **Karthus** (denies `+3 Souls`), **Kalista** (cancels her 12h Oathsworn protection, leaving the target unwarded), or a **standard reap**. The current target's soul is **not harvested** (`+0` souls added to My Souls, Account, Daily Counter, or Leaderboard), while the attempt **still counts as `+1` toward your `14/hr` hourly reap limit** (unlike Kalista, who refunds your hourly reap).
- **Fake-Out Interruption Cinematic:** If another champion was triggered first (Karthus, Kalista, or Viego), that first champion **begins appearing as normal** — then Kindred steps in mid-ritual, casts *Lamb's Respite*, **cancels the first champion's animation**, and **transitions the entire stage color scheme from the first champion's accent to Kindred's white (`#f8fafc`)**.
- **Visual & Audio Direction:** Luminous white *Lamb's Respite* ground sigil and Lamb & Wolf apparition (`img/champions/kindred-cutout.png`, `audio/kindred/`).

### 3. Verified Riot ID Binding (Riot API / RSO Prototype)
Wire up the Riot ID binding flow inside **Sanctum Account** (Summoner Icon verification via `account-v1` + `summoner-v4` or Riot Sign-On) using a server-side Cloudflare Secret, test with a Development API key, add `/riot.txt`, and submit the Production API Key application.

### 4. Custom Domain + Dynamic OG Card Image
Connect a custom domain to Cloudflare Pages (stronger branding + dedicated Search Console quota) and optionally render dynamic Discord embed images.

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
- `functions/` — Cloudflare Pages Functions (`_middleware.js`, `api/_shared.js`, `api/auth.js`, `api/souls.js`, `api/daily.js`, `api/leaderboard.js`, `api/feed.js`, `api/reaps.js`).
