"""Who is playing in each browser. Kept in memory, so a restart asks again."""

import secrets
import sqlite3
import threading
import time
from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from . import db, profiles

COOKIE = "gl_session"
MAX_WRONG_PINS = 5
WAIT_SECONDS = 30


class Sessions:
    def __init__(self) -> None:
        self.clock: Callable[[], float] = time.monotonic
        self._people: dict[str, str] = {}
        self._wrong: dict[str, tuple[int, float]] = {}  # profile id -> (count, time of the last one)
        self._lock = threading.Lock()

    def start(self, profile_id: str) -> str:
        token = secrets.token_urlsafe(32)
        with self._lock:
            self._people[token] = profile_id
        return token

    def end(self, token: str | None) -> None:
        with self._lock:
            self._people.pop(token or "", None)

    def end_all(self) -> None:
        with self._lock:
            self._people.clear()
            self._wrong.clear()

    def profile_id(self, token: str | None) -> str | None:
        return self._people.get(token or "")

    def must_wait(self, profile_id: str) -> bool:
        with self._lock:
            count, last = self._wrong.get(profile_id, (0, 0.0))
            if count < MAX_WRONG_PINS:
                return False
            if self.clock() - last < WAIT_SECONDS:
                return True
            del self._wrong[profile_id]
            return False

    def pin_result(self, profile_id: str, right: bool) -> None:
        with self._lock:
            if right:
                self._wrong.pop(profile_id, None)
            else:
                count = self._wrong.get(profile_id, (0, 0.0))[0]
                self._wrong[profile_id] = (count + 1, self.clock())


Conn = Annotated[sqlite3.Connection, Depends(db.get_conn)]


def current_profile(request: Request, conn: Conn) -> profiles.Profile:
    profile_id = request.app.state.sessions.profile_id(request.cookies.get(COOKIE))
    if profile_id:
        try:
            return profiles.get(conn, profile_id)
        except profiles.ProfileError:
            pass  # this person was removed
    raise HTTPException(401, "Choose who's playing first.")


CurrentProfile = Annotated[profiles.Profile, Depends(current_profile)]


def require_parent(me: CurrentProfile) -> profiles.Profile:
    if not me.is_parent:
        raise HTTPException(403, "Ask a parent to do this.")
    return me


ParentProfile = Annotated[profiles.Profile, Depends(require_parent)]
