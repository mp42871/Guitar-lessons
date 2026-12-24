"""Builds the web app: security checks, the API and the built front end."""

import logging
import os
import threading
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

from . import __version__, backup, db
from .api import backup_api, profiles_api, settings_api
from .gate import Gate
from .profiles import ProfileError
from .sessions import Sessions

HOST = "127.0.0.1"
PORT = int(os.environ.get("GL_PORT", 47821))  # GL_PORT lets tests run side by side
WEB_DIR = Path(__file__).parent / "web"

CONTENT_SECURITY_POLICY = "; ".join(
    [
        "default-src 'self'",
        "script-src 'self' https://www.youtube.com https://s.ytimg.com",
        "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
        "img-src 'self' data: blob:",
        "style-src 'self' 'unsafe-inline'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "frame-ancestors 'none'",
    ]
)


CHECK_BACKUP_EVERY = 3600  # seconds

log = logging.getLogger("guitar_lessons")


@asynccontextmanager
async def weekly_backups(app: FastAPI):
    """Check for a due backup at startup and every hour, without holding up the app."""
    stopping = threading.Event()

    def work() -> None:
        while not stopping.is_set():
            try:
                with app.state.gate.shared():
                    backup.run_weekly(app.state.data_dir, datetime.now())
            except Exception:
                log.exception("The weekly backup failed")
            stopping.wait(CHECK_BACKUP_EVERY)

    worker = threading.Thread(target=work, name="weekly-backup", daemon=True)
    worker.start()
    yield
    stopping.set()
    worker.join(timeout=10)


def create_app(data_dir: Path) -> FastAPI:
    db.connect(data_dir).close()  # create or upgrade the database before the first request
    app = FastAPI(
        title="Guitar Lessons",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=weekly_backups,
    )
    app.state.data_dir = data_dir
    app.state.stop = lambda: None  # the server command replaces this
    app.state.sessions = Sessions()
    app.state.gate = Gate()

    @app.middleware("http")
    async def protect(request: Request, call_next):
        if request.headers.get("host") != f"{HOST}:{PORT}":
            response = JSONResponse({"detail": "Unknown host."}, 400)
        elif request.method not in ("GET", "HEAD") and request.headers.get("x-guitar-app") != "1":
            response = JSONResponse({"detail": "Not allowed."}, 403)
        else:
            response = await call_next(request)
        response.headers["Content-Security-Policy"] = CONTENT_SECURITY_POLICY
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-Content-Type-Options"] = "nosniff"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        elif not request.url.path.startswith("/assets/"):
            response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/api/health")
    def health():
        return {"app": "guitar-lessons", "version": __version__}

    @app.post("/api/quit", status_code=204)
    def quit_app(background: BackgroundTasks):
        background.add_task(lambda: app.state.stop())

    @app.exception_handler(ProfileError)
    def profile_error(_request: Request, error: ProfileError):
        return JSONResponse({"detail": error.message}, error.status)

    @app.exception_handler(backup.BackupError)
    def backup_error(_request: Request, error: backup.BackupError):
        return JSONResponse({"detail": error.message}, 422)

    for routes in (profiles_api, backup_api, settings_api):
        app.include_router(routes.router)
    add_front_end(app)  # last, because it answers every other address
    return app


# Windows lets other programs change which type a file ending has, and browsers refuse
# scripts and styles with the wrong type.
FILE_TYPES = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".mp3": "audio/mpeg",
    ".svg": "image/svg+xml",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}


def add_front_end(app: FastAPI) -> None:
    # Requests are looked up in this list and never turned into a path: on Windows, opening a
    # path such as \\server\share contacts that server.
    files = {f.relative_to(WEB_DIR).as_posix(): f for f in WEB_DIR.rglob("*") if f.is_file()}

    @app.get("/{path:path}", include_in_schema=False)
    def front_end(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404)
        file = files.get(path)
        if file is None:
            if "." in path.rsplit("/", 1)[-1]:  # a missing file, not a page of the app
                raise HTTPException(404)
            file = files["index.html"]
        return FileResponse(file, media_type=FILE_TYPES.get(file.suffix, "application/octet-stream"))
