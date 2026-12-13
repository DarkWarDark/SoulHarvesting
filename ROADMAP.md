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
- [x] **Viego — *Sovereign's Domination*, Scalable Two-Stage Weighted Encounter Pool & UI Polish** — Replaced flat RNG with a Two-Stage Weighted Roll (`2%` Stage 1 base, boosted to `5%` during Mordekaiser's `00:00–03:00 UTC` *Black Mist Surge*, Stage 2 weighted pool across Kalista / Karthus / Viego), implemented Viego's persistent **Ruined King Mode** across `SOUL_KV` (`GET /api/souls?status=1` + `viego:hour:*`) and `localStorage` so it survives refreshes until cap or hour reset, enforced Exclusive Event Lock + 10% **Ruined Echo (`+2 Souls`)**, wired all 15 `audio/viego/*.ogg` clips (`viego-encounter-laugh.ogg` + 14-clip persisted shuffled deck), added `viego-cutout.png` + fallback Ruined Crown visual presence & Card/`9:16` export hooks, and completed UI polish.
- [x] **Discord-Only Passwordless OAuth2 & Account Security Hardening** — Replaced legacy username/password auth with one-click Discord OAuth2 (`identify` scope) via `functions/api/auth/discord.js` & `callback.js` (HttpOnly CSRF state cookie + KV nonce), added `sessionVersion`-based **Sign Out All Devices** (`revoke_sessions`) and `Sec-Fetch-Site` CSRF guards in `functions/api/auth.js`, and removed all legacy password code.
- [x] **11-Achievement Progression System, Stacked Passive Buffs & Iron-Clad Receipt Accent** — Added 11 server-authoritative achievements (Bronze / Silver / Gold / Mythic, with Secret `?????` masking and rarity-tiered Web Audio unlock chimes) via `functions/api/_shared.js`, `functions/api/achievements.js`, and `functions/api/souls.js`: max stacked buffs of `+0.5%` rare encounter chance (`2.5%` base / `5.5%` Surge), `-10m` Soul Shield (`60m → 50m`), `+3` Hourly Reap Cap (`14 → 17/hr`), `+2%` Viego Ruined Echo (`10% → 12%`), `1%` Twin Harvest (2x all souls), plus the forged **Iron-Clad Receipt Accent** (PNG Card, Story Poster & text receipt) unlocked by *Iron Revenant*.
- [x] **Top-Bar 5-Champion Shadow Isles Compendium, Reduced-Motion Fixes & My Souls Cleanup** — Replaced the top-bar *My Souls* button & retired the unused `ledger.js` drawer in favor of a dedicated top-bar **Compendium** modal showcasing all 5 champions (Thresh with `img/champions/thresh-cutout.jpg`, Mordekaiser, Kalista, Karthus, Viego), fixed `prefers-reduced-motion` so Viego/Mordekaiser idle & Iron IV animations stay alive at calmer pacing, added dynamic Surge odds (`2.x% → 5.x%`) and Vault shield duration badges, and added local DevTools testing helpers (`previewAchievement`, `getActiveRates`, `resetAchievements`).
- [x] **Kindred — *Lamb's Respite* Wildcard Intervention, Kindred's Gaze Easter Egg & 6-Champion Compendium** — Added 3-frame pixel-aligned Lamb & Wolf bow-draw/release cutouts (`img/champions/kindred-ready.png`, `kindred-cutout.png`, `kindred-shot.png`, `1131×850`) with opposite-side entrance, bow-tip spectral white (`#f8fafc`) + electric-blue (`#38bdf8`) arrow shot, in-place rival dissolve, and `clip-path` card assimilation; wired a **separate, independent Kindred wildcard roll** in `functions/api/souls.js` & `js/core/soulShield.js` (`0.5%` normal reap, `8%` boss hijack on Karthus/Kalista/Viego, `1%` active Viego bypass → `~0.65%` base / `~0.88%` Surge) that denies the harvest (`+0 Souls`, leaves target unwarded, cancels Karthus `+3`, shatters Kalista 12h ward, ends Viego Ruined King Mode) while still spending `+1` hourly quota; structured `audio/kindred/{champions,encounters,easteregg}/` with Karthus-only line, 6 cycled encounter lines, smooth rival voice fade-out (`fadeOutVoiceLine`), 3 Gaze arrival lines, and 6-click lantern clip; added the rare **Kindred's Gaze** background Easter egg (`img/champions/kindred-gaze.jpg`, SVG `#kindredSharpen`, natural eye-only bloom, temporary frost-blue theme for 2–3 min, excluded during Mordekaiser & Viego); added spectral-white Kindred `1200×630` Receipt Cards, `9:16` Story Posters, per-champion rotating denial messages, 6th Compendium slot (`kindredWitnessed`, no passive bonuses), and DevTools helpers (`previewKindred`, `previewKindredGaze`, `clearKindredGaze`).

---

## Next Up — Upcoming Milestones

### 1. Discord Slash-Command Bot (`/harvest`) & Audio Polish
- Build a lightweight Discord bot / interaction endpoint (`/harvest <riotId>`) that posts rich embeds linking straight to `soulharvesting.pages.dev/?target=...` to drive organic traffic from LoL friend servers.
- Optionally convert `audio/viego/*.ogg` → `.mp3` for iOS Safari compatibility and add a Profile toggle for unlocked receipt themes (e.g. **Iron-Clad** vs. default Sanctum).

### 2. Verified Riot ID Binding (Riot API / RSO Prototype)
Wire up the Riot ID binding flow inside **Sanctum Account** (Summoner Icon verification via `account-v1` + `summoner-v4` or Riot Sign-On) using a server-side Cloudflare Secret, test with a Development API key, add `/riot.txt`, and submit the Production API Key application.

### 3. Custom Domain + Dynamic OG Card Image
Connect a custom domain to Cloudflare Pages (stronger branding + dedicated Search Console quota) and optionally render dynamic Discord embed images.

---

## Future / Optional: Verified Riot ID Login
If Riot approves a Developer Portal product later:
- **Option A — Riot Sign-On (RSO):** Add `functions/api/auth/{login,callback,me,logout}.js` using `RIOT_CLIENT_ID`, `RIOT_CLIENT_SECRET`, and `SESSION_SECRET`, verifying identity via `GET /riot/account/v1/accounts/me`.
- **Option B — Summoner Icon Verification:** Use a Production Riot API key to confirm a user temporarily equipped a designated free profile icon, then issue a signed session cookie.

---

## Quick File Map (for Fast Navigation)
- `index.html` — Page shell, SEO/JSON-LD, PWA manifest links, modals, and altar form.
- `css/tokens.css` — Design tokens, z-index layer scale, shared controls, focus, and reduced-motion rules.
- `css/sanctum.css` — Sanctum layout, top bar, volume pill, lantern, altar card, Mist Feed, and typing FX.
- `css/presences.css` — Ambient Mordekaiser, Viego & Kindred's Gaze presences, edge mist curtains, and temporary site themes.
- `css/rituals.css` — Reap stage shell, 5 standard ritual FX, calm-down screen, self-reap popup, and shield countdown.
- `css/encounters.css` — Rare boss encounters (Kalista, Karthus, Viego, Kindred 3-frame bow & card assimilation) and Ruined Echo signature seal.
- `css/modals.css` — Sanctum Vault, Compendium, Profile Account, Achievement Toasts, and Ko-fi Tribute modal styles.
- `js/core/` — `utils.js`, `data.js`, `soulStore.js`, `soulShield.js`, `share.js`.
- `js/fx/` — `audio.js`, `mistCanvas.js`, `lantern.js`, `receiptCard.js`, `typingFx.js`.
- `js/ui/` — `reapStage.js`, `profile.js`, `vault.js`, `mistFeed.js`, `eventsHud.js`, `devPreview.js`, `app.js`.
- `functions/` — Cloudflare Pages Functions (`_middleware.js`, `api/_shared.js`, `api/achievements.js`, `api/auth.js`, `api/auth/discord.js`, `api/auth/discord/callback.js`, `api/souls.js`, `api/souls/[key].js`, `api/daily.js`, `api/leaderboard.js`, `api/feed.js`, `api/reaps.js`).
