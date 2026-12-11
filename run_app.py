"""Single-command launcher for Soul Harvester (FastAPI backend + Vite frontend)."""

from __future__ import annotations

import os
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
FRONTEND_DIR = ROOT_DIR / "frontend"
VENV_SITE = BACKEND_DIR / ".venv" / "Lib" / "site-packages"

# Allow running from either backend/.venv or system Python
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
if VENV_SITE.exists() and str(VENV_SITE) not in sys.path:
    sys.path.insert(0, str(VENV_SITE))

import uvicorn  # noqa: E402


def is_port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.3)
        return sock.connect_ex(("127.0.0.1", port)) == 0


def open_browser_when_ready(url: str) -> None:
    for _ in range(25):
        if is_port_open(5173):
            webbrowser.open(url)
            return
        time.sleep(0.25)
    webbrowser.open(url)


def main() -> None:
    frontend_proc: subprocess.Popen | None = None

    try:
        if not is_port_open(5173):
            npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
            print("[Soul Harvester] Starting Vite frontend on http://localhost:5173 ...")
            frontend_proc = subprocess.Popen(
                [npm_cmd, "run", "dev"],
                cwd=str(FRONTEND_DIR),
            )
        else:
            print("[Soul Harvester] Frontend already running on http://localhost:5173")

        threading.Thread(
            target=open_browser_when_ready,
            args=("http://localhost:5173/",),
            daemon=True,
        ).start()

        if is_port_open(8000):
            print("[Soul Harvester] Backend already running on http://127.0.0.1:8000")
            if frontend_proc is not None:
                frontend_proc.wait()
            return

        print("[Soul Harvester] Starting FastAPI backend on http://127.0.0.1:8000 ...")
        uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=False)
    except KeyboardInterrupt:
        print("\n[Soul Harvester] Shutting down...")
    finally:
        if frontend_proc is not None and frontend_proc.poll() is None:
            frontend_proc.terminate()
            try:
                frontend_proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                frontend_proc.kill()


if __name__ == "__main__":
    main()
