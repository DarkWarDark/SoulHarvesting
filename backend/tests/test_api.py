from fastapi.testclient import TestClient

from app.db import init_db
from app.main import app


def test_health_and_reap_flow(tmp_path, monkeypatch):
    monkeypatch.setenv("SOUL_DB_PATH", str(tmp_path / "test_souls.db"))
    init_db()

    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json() == {"status": "ok"}

        res1 = client.post(
            "/api/reaps",
            json={
                "target_name": "Yasuo010Spike #NA1",
                "ritual_id": "shatter",
                "offense": "0/10 Powerspike",
                "tilt_level": 9,
            },
        )
        assert res1.status_code == 201
        body1 = res1.json()
        assert body1["soul"]["reap_count"] == 1
        assert body1["stats"]["total_reaps"] == 1

        # Case-insensitive repeat reap increments count
        res2 = client.post(
            "/api/reaps",
            json={
                "target_name": "  yasuo010spike #na1  ",
                "ritual_id": "iron_curse",
                "offense": "",
                "tilt_level": 10,
            },
        )
        assert res2.status_code == 201
        body2 = res2.json()
        assert body2["soul"]["reap_count"] == 2
        assert body2["soul"]["avg_tilt"] == 9.5
        assert body2["stats"]["unique_souls"] == 1
        assert body2["stats"]["total_reaps"] == 2

        board = client.get("/api/leaderboard?q=yasuo")
        assert board.status_code == 200
        entries = board.json()["entries"]
        assert len(entries) == 1
        assert entries[0]["reap_count"] == 2
