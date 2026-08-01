"""Start the DocuMind backend and frontend from one terminal."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
BACKEND_HEALTH = "http://127.0.0.1:8000/api/health"
FRONTEND_URL = "http://127.0.0.1:5173"


def is_reachable(url: str) -> bool:
    try:
        with urlopen(url, timeout=1) as response:
            return response.status < 500
    except (OSError, URLError):
        return False


def find_npm() -> Path | str:
    system_npm = shutil.which("npm.cmd") or shutil.which("npm")
    if system_npm:
        return system_npm

    bundled_npm = ROOT / ".tools" / "node-v22.17.0-win-x64" / "npm.cmd"
    if bundled_npm.exists():
        return bundled_npm

    raise FileNotFoundError(
        "Node.js was not found. Install Node.js or restore the .tools Node runtime."
    )


def main() -> int:
    processes: list[subprocess.Popen] = []
    child_env = os.environ.copy()

    try:
        if is_reachable(BACKEND_HEALTH):
            print("Backend already running at http://127.0.0.1:8000")
        else:
            backend = subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "backend.main:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8000",
                    "--reload",
                ],
                cwd=ROOT,
                env=child_env,
            )
            processes.append(backend)
            print("Starting backend at http://127.0.0.1:8000")

        if is_reachable(FRONTEND_URL):
            print(f"Frontend already running at {FRONTEND_URL}")
        else:
            npm = Path(find_npm())
            child_env["PATH"] = f"{npm.parent}{os.pathsep}{child_env.get('PATH', '')}"
            frontend = subprocess.Popen(
                [str(npm), "run", "dev", "--", "--host", "127.0.0.1"],
                cwd=FRONTEND,
                env=child_env,
            )
            processes.append(frontend)
            print(f"Starting frontend at {FRONTEND_URL}")

        print(f"\nOpen {FRONTEND_URL}")
        print("Press Ctrl+C to stop servers started by this command.\n")

        while True:
            for process in processes:
                exit_code = process.poll()
                if exit_code is not None:
                    raise RuntimeError(
                        f"A server stopped unexpectedly with exit code {exit_code}."
                    )
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping DocuMind...")
        return 0
    except (FileNotFoundError, RuntimeError) as exc:
        print(f"\nStartup error: {exc}", file=sys.stderr)
        return 1
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
        for process in reversed(processes):
            if process.poll() is None:
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()


if __name__ == "__main__":
    raise SystemExit(main())
