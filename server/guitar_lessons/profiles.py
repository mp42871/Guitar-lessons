"""The people who use the app, and their PINs."""

import hashlib
import hmac
import os
import sqlite3
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from . import db


class ProfileError(Exception):
    def __init__(self, message: str, status: int = 409):
        super().__init__(message)
        self.message = message
        self.status = status


@dataclass(frozen=True)
class Profile:
    id: str
    name: str
    avatar: str
    is_parent: bool
    left_handed: bool
    daily_goal_min: int
    has_pin: bool


_CHANGEABLE = {"name", "avatar", "left_handed", "daily_goal_min"}


def _from_row(row: sqlite3.Row) -> Profile:
    return Profile(
        id=row["id"],
        name=row["name"],
        avatar=row["avatar"],
        is_parent=bool(row["is_parent"]),
        left_handed=bool(row["left_handed"]),
        daily_goal_min=row["daily_goal_min"],
        has_pin=row["pin_hash"] is not None,
    )


def _name_taken(error: sqlite3.IntegrityError) -> Exception:
    if "profiles.name" in str(error):
        return ProfileError("Someone already uses that name.")
    return error


def list_all(conn: sqlite3.Connection) -> list[Profile]:
    return [_from_row(r) for r in conn.execute("SELECT * FROM profiles ORDER BY created_at, rowid")]


def get(conn: sqlite3.Connection, id: str) -> Profile:
    row = conn.execute("SELECT * FROM profiles WHERE id = ?", (id,)).fetchone()
    if row is None:
        raise ProfileError("That person isn't in the app any more.", 404)
    return _from_row(row)


def create(conn: sqlite3.Connection, name: str, avatar: str, is_parent: bool = False) -> Profile:
    id = uuid.uuid4().hex
    try:
        conn.execute(
            "INSERT INTO profiles(id, name, avatar, is_parent, created_at) VALUES(?, ?, ?, ?, ?)",
            (id, name, avatar, is_parent, datetime.now(UTC).isoformat()),
        )
    except sqlite3.IntegrityError as error:
        raise _name_taken(error) from error
    return get(conn, id)


def update(conn: sqlite3.Connection, id: str, **changes) -> Profile:
    unknown = set(changes) - _CHANGEABLE
    if unknown:
        raise ValueError(f"can't change {sorted(unknown)}")
    get(conn, id)
    if changes:
        columns = ", ".join(f"{column} = ?" for column in changes)
        try:
            conn.execute(f"UPDATE profiles SET {columns} WHERE id = ?", (*changes.values(), id))
        except sqlite3.IntegrityError as error:
            raise _name_taken(error) from error
    return get(conn, id)


def delete(conn: sqlite3.Connection, id: str) -> None:
    with db.transaction(conn):
        person = get(conn, id)
        parents = conn.execute("SELECT count(*) FROM profiles WHERE is_parent").fetchone()[0]
        if person.is_parent and parents == 1:
            raise ProfileError("The app needs at least one parent profile.")
        conn.execute("DELETE FROM profiles WHERE id = ?", (id,))


def _hash(pin: str, salt: bytes) -> str:
    return hashlib.scrypt(pin.encode(), salt=salt, n=2**14, r=8, p=1).hex()


def set_pin(conn: sqlite3.Connection, id: str, pin: str | None) -> None:
    get(conn, id)
    stored = None
    if pin is not None:
        salt = os.urandom(16)
        stored = f"{salt.hex()}${_hash(pin, salt)}"
    conn.execute("UPDATE profiles SET pin_hash = ? WHERE id = ?", (stored, id))


def check_pin(conn: sqlite3.Connection, id: str, pin: str | None) -> bool:
    get(conn, id)
    stored = conn.execute("SELECT pin_hash FROM profiles WHERE id = ?", (id,)).fetchone()[0]
    if stored is None:
        return True
    if pin is None:
        return False
    salt, expected = stored.split("$")
    return hmac.compare_digest(_hash(pin, bytes.fromhex(salt)), expected)
