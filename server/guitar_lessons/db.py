"""The SQLite database: opening it, upgrading it, and household settings."""

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from fastapi import FastAPI, Request

FILE_NAME = "data.db"

# Each entry upgrades the database by one version. Never edit one that has shipped; add another.
MIGRATIONS = [
    """
    CREATE TABLE profiles(
      id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, avatar TEXT NOT NULL,
      is_parent INTEGER NOT NULL DEFAULT 0, left_handed INTEGER NOT NULL DEFAULT 0,
      daily_goal_min INTEGER NOT NULL DEFAULT 15, pin_hash TEXT, created_at TEXT NOT NULL);
    CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT);
    """,
]
SCHEMA_VERSION = len(MIGRATIONS)


class NewerDatabaseError(Exception):
    """The data was saved by a newer version of the app."""


def connect(data_dir: Path) -> sqlite3.Connection:
    # Autocommit mode: use transaction() when several changes belong together.
    conn = sqlite3.connect(
        data_dir / FILE_NAME, isolation_level=None, check_same_thread=False, timeout=10
    )
    try:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("PRAGMA foreign_keys = ON")
        _upgrade(conn)
    except BaseException:
        conn.close()
        raise
    return conn


@contextmanager
def transaction(conn: sqlite3.Connection) -> Iterator[None]:
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield
    except BaseException:
        conn.execute("ROLLBACK")
        raise
    conn.execute("COMMIT")


def _version(conn: sqlite3.Connection) -> int:
    return conn.execute("PRAGMA user_version").fetchone()[0]


def _upgrade(conn: sqlite3.Connection) -> None:
    if _version(conn) == len(MIGRATIONS):
        return
    with transaction(conn):
        version = _version(conn)  # read again: another connection may have just upgraded it
        if version > len(MIGRATIONS):
            raise NewerDatabaseError("This data was saved by a newer version of the app.")
        for script in MIGRATIONS[version:]:
            for statement in _statements(script):
                conn.execute(statement)
        conn.execute(f"PRAGMA user_version = {len(MIGRATIONS)}")


def _statements(script: str) -> Iterator[str]:
    # executescript() would commit early, so statements are run one at a time
    current = ""
    for piece in script.split(";"):
        current += piece + ";"
        if sqlite3.complete_statement(current):
            if current.strip(" \n;"):
                yield current
            current = ""


@contextmanager
def open_for(app: FastAPI) -> Iterator[sqlite3.Connection]:
    """A connection for one piece of work, never open during a restore."""
    with app.state.gate.shared():
        conn = connect(app.state.data_dir)
        try:
            yield conn
        finally:
            conn.close()


def get_conn(request: Request) -> Iterator[sqlite3.Connection]:
    with open_for(request.app) as conn:
        yield conn


def get_setting(conn: sqlite3.Connection, key: str) -> str | None:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else None


def set_setting(conn: sqlite3.Connection, key: str, value: str | None) -> None:
    conn.execute(
        "INSERT INTO settings(key, value) VALUES(?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, value),
    )
