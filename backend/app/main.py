from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .db import get_leaderboard, get_stats, init_db, record_reap
from .schemas import LeaderboardResponse, ReapCreate, ReapResponse, StatsResponse

FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Soul Harvester API",
    description="Shadow Isles Tilt Sanctum API & Global Soul Leaderboard",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/stats", response_model=StatsResponse)
def read_stats() -> StatsResponse:
    return StatsResponse(**get_stats())


@app.get("/api/leaderboard", response_model=LeaderboardResponse)
def read_leaderboard(
    limit: int = Query(default=20, ge=1, le=50),
    q: str = Query(default="", max_length=42),
) -> LeaderboardResponse:
    return LeaderboardResponse(
        entries=get_leaderboard(limit=limit, query=q),
        stats=StatsResponse(**get_stats()),
    )


@app.post("/api/reaps", response_model=ReapResponse, status_code=201)
def create_reap(payload: ReapCreate) -> ReapResponse:
    soul = record_reap(
        target_name=payload.target_name,
        ritual_id=payload.ritual_id,
        offense=payload.offense,
        tilt_level=payload.tilt_level,
    )
    return ReapResponse(
        soul=soul,
        stats=StatsResponse(**get_stats()),
    )


if FRONTEND_DIST.exists() and (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
