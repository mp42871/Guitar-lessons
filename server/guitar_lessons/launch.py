"""What the desktop icon runs: find or start the server, then open the browser."""

import json
import logging
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from collections.abc import Callable
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Literal

from . import paths
from .app import HOST, PORT

URL = f"http://{HOST}:{PORT}/"
PORT_TAKEN = (
    f"Another program is using the app's address (port {PORT}). "
    "Restart the computer and try again."
)


def server_state() -> Literal["ours", "free", "other"]:
    no_proxy = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with no_proxy.open(URL + "api/health", timeout=2) as response:
            answer = json.load(response)
    except urllib.error.HTTPError:
        return "other"
    except urllib.error.URLError as error:
        return "free" if isinstance(error.reason, ConnectionRefusedError) else "other"
    except (OSError, ValueError):
        return "other"
    return "ours" if isinstance(answer, dict) and answer.get("app") == "guitar-lessons" else "other"


def start_server() -> subprocess.Popen:
    return subprocess.Popen(
        [sys.executable, "-m", "guitar_lessons", "serve"],
        cwd=paths.data_dir(),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )


def show_message(text: str) -> None:
    if sys.platform == "win32":
        import ctypes

        ctypes.windll.user32.MessageBoxW(None, text, "Guitar Lessons", 0x40)
    else:
        print(text)


def log_file(data_dir: Path) -> Path:
    return data_dir / "logs" / "app.log"


def log_handler(data_dir: Path) -> RotatingFileHandler:
    file = log_file(data_dir)
    file.parent.mkdir(exist_ok=True)
    handler = RotatingFileHandler(file, maxBytes=1_000_000, backupCount=3, encoding="utf-8")
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    return handler


def main(
    start: Callable[[], object] = start_server,
    open_browser: Callable[[str], object] = webbrowser.open,
    show: Callable[[str], None] = show_message,
    timeout: float = 20,
) -> int:
    state = server_state()
    if state == "free":
        # With two clicks at once, both start a server. Only one can take the port; the other
        # stops by itself, and both launchers wait for whichever server answers.
        start()
        deadline = time.monotonic() + timeout
        while state != "ours" and time.monotonic() < deadline:
            time.sleep(0.2)
            state = server_state()
        if state != "ours":
            show(f"Guitar Lessons couldn't start. The details are in {log_file(paths.data_dir())}")
            return 1
    elif state == "other":
        show(PORT_TAKEN)
        return 1
    open_browser(URL)
    return 0
