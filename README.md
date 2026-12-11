# Soul Harvester — Shadow Isles Tilt Sanctum

A pure static HTML, CSS, and JavaScript web app (`soulharvesting.pages.dev`) with zero Python or build-step dependencies, ready for **Cloudflare Pages**.

## Project Structure

```text
SoulHarvesting/
├── index.html             # Main Shadow Isles Sanctum page & modals
├── styles.css             # Dark obsidian theme, 4 ritual animations & responsive layout
├── js/
│   ├── data.js            # Ritual definitions, crime pills, tilt tiers & cosmetics
│   ├── audio.js           # Procedural Web Audio SFX + 9-10 tilt Thresh chuckle
│   ├── mistCanvas.js      # Fullscreen spectral mist & ritual burst particle canvas
│   ├── lantern.js         # Interactive SVG Soul Lantern & orbiting wisps
│   ├── reapStage.js       # 4 bespoke ritual animations + calm-down exhale screen
│   ├── ledger.js          # localStorage-backed "My Souls" drawer
│   └── app.js             # App wiring & event handlers
├── .vs/launch.vs.json     # Visual Studio 2026 F5 browser preview launcher
└── Open-VisualStudio.exe  # Double-click to open this folder in Visual Studio 2026
```

## Deploying to Cloudflare Pages

1. Connect this repository in **Cloudflare Pages** (or drag-and-drop `index.html`, `styles.css`, and `js/`).
2. Set **Framework preset** to `None`.
3. Leave **Build command** blank and set **Build output directory** to `/`.

## Opening in Visual Studio Enterprise (2026)

- **Open project folder:** Double-click `Open-VisualStudio.exe` inside this folder (launches Visual Studio `18` / 2026 directly on `d:\SoulHarvesting`).
- **Preview in browser from Visual Studio:** Select **Preview Soul Harvester (Browser)** in the toolbar and press **Ctrl+F5** / **F5**, or double-click `index.html` directly.
