# Soul Harvest — Project Rules & Map

## Stack & Conventions
- Static HTML/CSS/JS + Cloudflare Pages Functions (`SOUL_DB` binding). Zero build step.
- Frontend scripts use the `window.SoulHarvester` global namespace (`ns`).
- Keep responses brief. Edit targeted files directly without repeating full file contents in chat.
- Do not scan `audio/`, `img/`, or `CHANGELOG.md`.

## File Map
- `index.html` — Page shell, SEO/JSON-LD, PWA manifest, modals, altar form.
- `css/tokens.css` — Design tokens, z-index scale, shared controls, focus, reduced-motion.
- `css/sanctum.css` — Sanctum layout, top bar, volume pill, lantern, altar card, Mist Feed, typing FX.
- `css/presences.css` — Ambient Mordekaiser, Viego, Kindred's Gaze & Fiddlesticks presences, edge mist, themes.
- `css/rituals.css` — Reap stage shell, 5 rituals, calm-down screen, self-reap popup, shield countdown.
- `css/encounters.css` — Rare boss encounters (Kalista, Karthus, Viego, Kindred) & Ruined Echo seal.
- `css/modals.css` — Vault, Compendium, Profile Account, Achievement Toasts, Ko-fi Tribute modal.
- `js/core/` — `utils.js`, `data.js`, `soulStore.js`, `soulShield.js`, `share.js`.
- `js/fx/` — `audio.js`, `mistCanvas.js`, `lantern.js`, `receiptCard.js`, `typingFx.js`.
- `js/ui/` — `reapStage.js`, `profile.js`, `vault.js`, `mistFeed.js`, `eventsHud.js`, `fiddlesticks.js`, `devPreview.js`, `app.js`.
- `functions/` — `_middleware.js`, `api/_shared.js`, `api/achievements.js`, `api/auth.js`, `api/auth/discord.js`, `api/auth/discord/callback.js`, `api/souls.js`, `api/souls/[key].js`, `api/daily.js`, `api/leaderboard.js`, `api/feed.js`, `api/reaps.js`.
