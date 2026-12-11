from __future__ import annotations

import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "souls.db"


def get_db_path() -> Path:
    env_path = os.environ.get("SOUL_DB_PATH")
    if env_path:
        return Path(env_path)
    return DEFAULT_DB_PATH


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS souls (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                normalized_name TEXT UNIQUE NOT NULL,
                display_name TEXT NOT NULL,
                last_ritual TEXT NOT NULL,
                last_offense TEXT NOT NULL DEFAULT '',
                reap_count INTEGER NOT NULL DEFAULT 1,
                total_tilt INTEGER NOT NULL DEFAULT 5,
                first_reaped_at INTEGER NOT NULL,
                last_reaped_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reap_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                soul_id INTEGER NOT NULL,
                ritual_id TEXT NOT NULL,
                offense TEXT NOT NULL DEFAULT '',
                tilt_level INTEGER NOT NULL,
                created_at INTEGER NOT NULL,
                FOREIGN KEY (soul_id) REFERENCES souls(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_souls_reap_count ON souls(reap_count DESC, last_reaped_at DESC);
            CREATE INDEX IF NOT EXISTS idx_events_created_at ON reap_events(created_at DESC);
            """
        )


def record_reap(
    target_name: str,
    ritual_id: str,
    offense: str = "",
    tilt_level: int = 5,
) -> dict:
    clean_name = " ".join(target_name.strip().split())
    normalized = clean_name.lower()
    clean_offense = offense.strip()[:54]
    now_ms = int(time.time() * 1000)

    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM souls WHERE normalized_name = ?",
            (normalized,),
        ).fetchone()

        if existing:
            next_count = existing["reap_count"] + 1
            next_tilt = existing["total_tilt"] + tilt_level
            next_offense = clean_offense or existing["last_offense"]
            conn.execute(
                """
                UPDATE souls
                SET display_name = ?,
                    last_ritual = ?,
                    last_offense = ?,
                    reap_count = ?,
                    total_tilt = ?,
                    last_reaped_at = ?
                WHERE id = ?
                """,
                (
                    clean_name,
                    ritual_id,
                    next_offense,
                    next_count,
                    next_tilt,
                    now_ms,
                    existing["id"],
                ),
            )
            soul_id = existing["id"]
        else:
            cursor = conn.execute(
                """
                INSERT INTO souls (
                    normalized_name, display_name, last_ritual, last_offense,
                    reap_count, total_tilt, first_reaped_at, last_reaped_at
                )
                VALUES (?, ?, ?, ?, 1, ?, ?, ?)
                """,
                (
                    normalized,
                    clean_name,
                    ritual_id,
                    clean_offense,
                    tilt_level,
                    now_ms,
                    now_ms,
                ),
            )
            soul_id = cursor.lastrowid

        conn.execute(
            """
            INSERT INTO reap_events (soul_id, ritual_id, offense, tilt_level, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (soul_id, ritual_id, clean_offense, tilt_level, now_ms),
        )

        row = conn.execute("SELECT * FROM souls WHERE id = ?", (soul_id,)).fetchone()
        return _row_to_soul(row)


def get_leaderboard(limit: int = 20, query: str = "") -> list[dict]:
    limit = max(1, min(limit, 50))
    clean_q = query.strip().lower()

    with get_connection() as conn:
        if clean_q:
            rows = conn.execute(
                """
                SELECT * FROM souls
                WHERE normalized_name LIKE ?
                ORDER BY reap_count DESC, last_reaped_at DESC
                LIMIT ?
                """,
                (f"%{clean_q}%", limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM souls
                ORDER BY reap_count DESC, last_reaped_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

    return [_row_to_soul(row) for row in rows]


def get_stats() -> dict:
    with get_connection() as conn:
        totals = conn.execute(
            """
            SELECT
                COUNT(*) AS unique_souls,
                COALESCE(SUM(reap_count), 0) AS total_reaps,
                COALESCE(SUM(total_tilt), 0) AS sum_tilt
            FROM souls
            """
        ).fetchone()

        top_ritual_row = conn.execute(
            """
            SELECT ritual_id, COUNT(*) AS uses
            FROM reap_events
            GROUP BY ritual_id
            ORDER BY uses DESC
            LIMIT 1
            """
        ).fetchone()

    total_reaps = int(totals["total_reaps"])
    avg_tilt = round(totals["sum_tilt"] / total_reaps, 1) if total_reaps > 0 else 0.0

    return {
        "unique_souls": int(totals["unique_souls"]),
        "total_reaps": total_reaps,
        "avg_tilt": avg_tilt,
        "top_ritual": top_ritual_row["ritual_id"] if top_ritual_row else "lantern",
    }


def _row_to_soul(row: sqlite3.Row) -> dict:
    reap_count = int(row["reap_count"])
    avg_tilt = round(int(row["total_tilt"]) / reap_count, 1) if reap_count > 0 else 0.0
    return {
        "id": int(row["id"]),
        "name": row["display_name"],
        "ritual_id": row["last_ritual"],
        "offense": row["last_offense"],
        "reap_count": reap_count,
        "avg_tilt": avg_tilt,
        "first_reaped_at": int(row["first_reaped_at"]),
        "last_reaped_at": int(row["last_reaped_at"]),
    }
