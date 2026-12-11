# Soul Harvester — Shadow Isles Tilt Sanctum

A satirical League of Legends tilt-relief web app with a Shadow Isles lantern theme, procedural Web Audio SFX, and a Python (FastAPI + SQLite) backend tracking the **Global Most-Reaped Summoners** leaderboard.

## Project Structure

```text
SoulHarvesting/
├── .vs/                  # Microsoft Visual Studio launch config (launch.vs.json)
├── backend/              # Python FastAPI + SQLite API
│   ├── app/
│   │   ├── db.py         # SQLite schema & queries (souls.db)
│   │   ├── main.py       # FastAPI routes & production SPA static serving
│   │   └── schemas.py    # Pydantic request/response models
│   ├── tests/            # pytest API tests
│   └── requirements.txt
├── frontend/             # Vite + React Shadow Isles UI
│   ├── src/
│   │   ├── api/          # FastAPI client
│   │   ├── audio/        # Procedural Web Audio SFX + Thresh chuckle
│   │   ├── components/   # MistCanvas, SoulLantern, ReapStage, SoulLedger, Vault
│   │   └── data/         # Rituals, offense tags, tilt tiers, cosmetics preview
│   └── package.json
└── run_app.py            # Single Python launcher (starts FastAPI + Vite + Browser)
```

## Quick Start in Microsoft Visual Studio

1. Open the `d:\SoulHarvesting` folder in **Visual Studio**.
2. Select **Run Soul Harvester (Full Stack)** in the top green Play dropdown (or press **F5** / **Ctrl+F5**).
   - Launches `run_app.py` using `backend\.venv\Scripts\python.exe`, starts Vite (`http://localhost:5173`) + FastAPI (`http://127.0.0.1:8000`), and opens your browser automatically.

## Manual Terminal Commands

Run everything with one command:
```powershell
.\backend\.venv\Scripts\python.exe run_app.py
```

Run backend tests:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
