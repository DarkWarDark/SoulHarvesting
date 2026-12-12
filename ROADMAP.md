# Soul Harvester — Planned Implementations Roadmap

Ideas and implementation notes to pick up next session. Everything below is designed for the existing pure static HTML/CSS/JS + Cloudflare Pages Functions (`SOUL_KV`) stack with zero build-step dependencies.

---

## 1. Downloadable Soul Receipt / Bounty Card (PNG Export)
Upgrade the post-harvest calm-down screen with a generated Shadow Isles gothic card image for Discord/X sharing.

- **Files to add / update:**
  - `js/receiptCard.js` (new) — Pure HTML5 `<canvas>` renderer (e.g. `1200×630` dark obsidian card with spectral border, ritual accent color, target Riot ID + region badge, crime quote, Tilt-O-Meter bar, *"Claimed by YourName#TAG"* signature, timestamp, and crimson **`BLOOD FEUD REVENGE`** stamp when applicable).
  - `js/reapStage.js` — Add **Save Card (PNG)** and **Copy Image** (via `navigator.clipboard.write([new ClipboardItem(...)])` with download fallback) buttons alongside **Copy Receipt**.
  - `index.html` — Include `<script defer src="./js/receiptCard.js"></script>`.
  - `styles.css` — Styling for the image share buttons.

---

## 2. Global Vault & 20h Soul Shield (`/api/souls` on `SOUL_KV`)
Bring the Vault Soul Ward lookup and 20-hour Soul Shield onto the same `SOUL_KV` namespace already used by `/api/daily` and `/api/reaps`.

- **Files to add / update:**
  - `functions/api/souls.js` (new) — Cloudflare Pages Function handling:
    - `GET /api/souls?q=<key>` & `GET /api/souls/<key>` — Read `soul:<key>` from `SOUL_KV`.
    - `PUT /api/souls/<key>` — Enforce the 20h cooldown server-side before incrementing `reapCount`, store `lastReaperKey`, `lastReaperRiotId`, `lastReaperRegion`, `lastCrime`, `lastRitual`, `region`, `reapedAt`, `shieldUntil` with 90-day TTL.
    - Return `503 { error: 'kv_not_bound' }` when `SOUL_KV` is not bound so local mode falls back cleanly to `localStorage`.
  - `js/soulStore.js` — Auto-enable `RemoteSoulAdapter` against `/api/souls` when running over `http(s):` (with automatic offline fallback to `LocalSoulAdapter`, matching `/api/daily` and `/api/reaps`).

---

## 3. Unlockable Lantern Themes Tied to Reaper Rank
Reward outgoing harvests and Reaper Ranks (*Wandering Wisp* → *Lord of the Black Mist*) with selectable visual themes.

- **Proposed Themes:**
  - **Shadow Isles Emerald** (default, unlocked at 0 reaps)
  - **Blood Moon Crimson** (unlocked at 3 reaps — *Chain Warden*)
  - **Spirit Blossom Violet** (unlocked at 7 reaps — *Lantern Keeper*)
  - **High Noon Ember** (unlocked at 15 reaps — *Shadow Reaper*)
  - **Ruined King Gold** (unlocked at 30 reaps — *Lord of the Black Mist*)
- **Files to update:**
  - `js/data.js` — Add `ns.LANTERN_THEMES` with accent palette, halo glow, and unlock threshold.
  - `js/profile.js` — Add a compact theme picker in the Sanctum Profile modal (locked themes show progress toward next rank).
  - `js/lantern.js`, `js/mistCanvas.js`, `js/app.js` — Apply the selected lantern theme override and persist in `localStorage` (`soul_harvester_theme_v1`).

---

## 4. Pre-Filled "Reap Link" & Profile Check URL Params
Make the site easy to pass around in Discord or post-game lobbies via query strings.

- **Supported URL parameters:**
  - `/?target=Yasuo%23EUW&region=euw&crime=0/10+Powerspike` — Pre-fills the altar form and highlights the target input.
  - `/?check=profile` — Opens the **Sanctum Profile** modal directly so friends can check if anyone has reaped their soul.
- **Files to update:**
  - `js/app.js` — Parse `URLSearchParams` on `DOMContentLoaded` and pre-fill altar / open Profile modal cleanly (sanitizing inputs through `validateRiotId` and `sanitizeCrime`).
  - `js/profile.js` / `js/share.js` — Add a **"Copy Challenge Link"** button inside the Profile modal.

---

## 5. 5th Ritual: Mordekaiser *Realm of Death* (Brazil Ult)
Add a 5th bespoke harvest animation and procedural Web Audio SFX.

- **Files to update:**
  - `js/data.js` — Add `realm_of_death` to `ns.RITUALS` (violet/iron palette `#8b5cf6`, tagline, verdict `BANISHED TO THE DEATH REALM`, calm quote, SVG icon).
  - `js/reapStage.js` — Add `fx-death-realm` stage HTML (collapsing iron-violet arena ring, mace slam shockwave, nameplate dragged into the abyss).
  - `js/audio.js` — Add deep metallic gong + sub-bass distortion sweep for `realm_of_death`.
  - `styles.css` — Keyframes and responsive grid styling for 5 ritual cards.

---

## Future / Optional: Verified Riot ID Login
If Riot approves a Developer Portal product later:
- **Option A — Riot Sign-On (RSO):** Add `functions/api/auth/{login,callback,me,logout}.js` using `RIOT_CLIENT_ID`, `RIOT_CLIENT_SECRET`, and `SESSION_SECRET`, verifying identity via `GET /riot/account/v1/accounts/me`.
- **Option B — Summoner Icon Verification:** Use a standard Production Riot API key to confirm a user temporarily equipped a designated free profile icon, then issue a signed session cookie.
