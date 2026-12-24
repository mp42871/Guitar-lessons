"""Saving everything to one file, and putting it back."""

import json
import logging
import os
import re
import shutil
import sqlite3
import tempfile
import zipfile
import zlib
from collections.abc import Iterator
from contextlib import closing, contextmanager
from datetime import datetime, timedelta
from pathlib import Path, PurePosixPath

from . import db

FORMAT = 1
KEEP = 8
EVERY = timedelta(days=7)
FILE_PATTERN = re.compile(r"guitar-lessons-\d{4}-\d{2}-\d{2}-\d{6}(-\d+)?\.zip")
RECORDINGS = "recordings"
MANIFEST = "manifest.json"

NOT_OURS = "That isn't a Guitar Lessons backup."
DAMAGED = "That backup file is damaged."
TOO_NEW = "Update the app first, then restore."
DID_NOT_WORK = "The last backup didn't work. Check the folder."


log = logging.getLogger("guitar_lessons")


class BackupError(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


# --- making a backup ---


def create(data_dir: Path, dest: Path, now: datetime | None = None, prefix="guitar-lessons") -> Path:
    """Save everything to a new file in dest, which must already exist."""
    now = now or datetime.now()
    with tempfile.TemporaryDirectory(prefix="backup-", dir=data_dir) as work:
        copy = Path(work) / db.FILE_NAME
        copy_database(data_dir, copy)
        partial = dest / f"{prefix}.{os.getpid()}.partial"
        try:
            with zipfile.ZipFile(partial, "w", zipfile.ZIP_DEFLATED) as z:
                about = {
                    "app": "guitar-lessons",
                    "format": FORMAT,
                    "schemaVersion": db.SCHEMA_VERSION,
                    "createdAt": now.isoformat(timespec="seconds"),
                }
                z.writestr(MANIFEST, json.dumps(about))
                z.write(copy, db.FILE_NAME)
                recordings = data_dir / RECORDINGS
                for file in sorted(recordings.rglob("*")):
                    if file.is_file():
                        z.write(file, f"{RECORDINGS}/{file.relative_to(recordings).as_posix()}")
            target = _unused_name(dest, f"{prefix}-{now:%Y-%m-%d-%H%M%S}")
            partial.rename(target)
        finally:
            partial.unlink(missing_ok=True)
    return target


def copy_database(data_dir: Path, copy: Path) -> None:
    # Opened without upgrading, so the original is left exactly as it is
    original = sqlite3.connect(data_dir / db.FILE_NAME, timeout=10)
    with closing(original) as source, closing(sqlite3.connect(copy)) as target:
        source.backup(target)


def _unused_name(folder: Path, stem: str) -> Path:
    target, n = folder / f"{stem}.zip", 2
    while target.exists():
        target, n = folder / f"{stem}-{n}.zip", n + 1
    return target


# --- restoring ---


@contextmanager
def _opened(file: Path) -> Iterator[tuple[zipfile.ZipFile, dict]]:
    """Open a backup and check it belongs to this app."""
    with open(file, "rb") as f:
        if f.read(2) != b"PK":
            raise BackupError(NOT_OURS)
    try:
        with zipfile.ZipFile(file) as z:
            if MANIFEST not in z.namelist():
                raise BackupError(NOT_OURS)
            about = json.loads(z.read(MANIFEST))
            if not isinstance(about, dict) or about.get("app") != "guitar-lessons":
                raise BackupError(NOT_OURS)
            if about["format"] > FORMAT or about["schemaVersion"] > db.SCHEMA_VERSION:
                raise BackupError(TOO_NEW)
            datetime.fromisoformat(about["createdAt"])
            if db.FILE_NAME not in z.namelist():
                raise BackupError(DAMAGED)
            yield z, about
    except (zipfile.BadZipFile, zlib.error, EOFError, KeyError, ValueError, TypeError) as error:
        raise BackupError(DAMAGED) from error


def inspect(file: Path) -> dict:
    """The backup's own description, without restoring anything."""
    with _opened(file) as (_, about):
        return about


def restore(data_dir: Path, file: Path) -> None:
    """Replace everything with what's in the backup. Nothing else may be using the database."""
    with tempfile.TemporaryDirectory(prefix="restore-", dir=data_dir) as work_name:
        work = Path(work_name)
        new, old = work / "new", work / "old"
        new.mkdir()
        old.mkdir()
        with _opened(file) as (z, _):
            _unpack(z, new)
        _check_and_upgrade(new)
        _keep_backup_settings(data_dir, new)

        safety = data_dir / "backups"
        safety.mkdir(exist_ok=True)
        create(data_dir, safety, prefix="before-restore")
        _swap(data_dir, new, old)


def _unpack(z: zipfile.ZipFile, folder: Path) -> None:
    for entry in z.infolist():
        name = entry.filename
        parts = PurePosixPath(name).parts
        recording = len(parts) > 1 and parts[0] == RECORDINGS and ".." not in parts
        if "\\" in name or ":" in name or not (recording or name in (MANIFEST, db.FILE_NAME)):
            raise BackupError(DAMAGED)
        if entry.is_dir():
            continue
        target = folder.joinpath(*parts)
        target.parent.mkdir(parents=True, exist_ok=True)
        with z.open(entry) as source, open(target, "wb") as out:
            shutil.copyfileobj(source, out)


def _check_and_upgrade(folder: Path) -> None:
    try:
        with closing(db.connect(folder)) as conn:
            if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise BackupError(DAMAGED)
            conn.execute("SELECT count(*) FROM profiles")
    except db.NewerDatabaseError as error:
        raise BackupError(TOO_NEW) from error
    except sqlite3.DatabaseError as error:
        raise BackupError(DAMAGED) from error


def _keep_backup_settings(data_dir: Path, new: Path) -> None:
    """Weekly backups belong to this computer, so restoring an older file mustn't stop them."""
    keys = ("backup_folder", "last_backup_at", "last_backup_error")
    with closing(db.connect(data_dir)) as conn:
        current = {key: db.get_setting(conn, key) for key in keys}
    if not current["backup_folder"]:
        return
    with closing(db.connect(new)) as conn, db.transaction(conn):
        for key, value in current.items():
            db.set_setting(conn, key, value)


def _swap(data_dir: Path, new: Path, old: Path) -> None:
    names = [db.FILE_NAME, f"{db.FILE_NAME}-wal", f"{db.FILE_NAME}-shm", RECORDINGS]
    moved: list[tuple[Path, Path]] = []
    try:
        for source, target in ((data_dir, old), (new, data_dir)):
            for name in names:
                if (source / name).exists():
                    (source / name).rename(target / name)
                    moved.append((source / name, target / name))
    except OSError:
        for original, current in reversed(moved):
            current.rename(original)
        raise


# --- the weekly backup ---


def suggest_folder() -> Path | None:
    one_drive = os.environ.get("OneDrive")
    return Path(one_drive) / "Guitar Lessons Backups" if one_drive else None


def save_to_folder(data_dir: Path, folder: Path, now: datetime) -> Path | None:
    """Back up into the chosen folder and note how it went."""
    try:
        file = create(data_dir, folder, now)
    except (OSError, sqlite3.Error):
        log.exception("The backup to %s didn't work", folder)
        file = None
    else:
        try:
            _remove_old(folder)
        except OSError:  # OneDrive may be using one. The next backup tries again.
            log.warning("Couldn't delete an old backup in %s", folder, exc_info=True)
    with closing(db.connect(data_dir)) as conn:
        if file:
            db.set_setting(conn, "last_backup_at", now.isoformat(timespec="seconds"))
        db.set_setting(conn, "last_backup_error", None if file else DID_NOT_WORK)
    return file


def _remove_old(folder: Path) -> None:
    ours = sorted((p for p in folder.iterdir() if FILE_PATTERN.fullmatch(p.name)), key=lambda p: p.name)
    for file in ours[:-KEEP]:
        file.unlink()


def run_weekly(data_dir: Path, now: datetime) -> Path | None:
    with closing(db.connect(data_dir)) as conn:
        folder = db.get_setting(conn, "backup_folder")
        last = db.get_setting(conn, "last_backup_at")
    if not folder:
        return None
    if last and timedelta(0) <= now - datetime.fromisoformat(last) < EVERY:
        return None
    return save_to_folder(data_dir, Path(folder), now)


def run_now(data_dir: Path, now: datetime) -> Path:
    """Back up to the chosen folder, or next to the data if that isn't possible."""
    with closing(db.connect(data_dir)) as conn:
        folder = db.get_setting(conn, "backup_folder")
    saved = save_to_folder(data_dir, Path(folder), now) if folder else None
    if saved:
        return saved
    local = data_dir / "backups"
    local.mkdir(exist_ok=True)
    return create(data_dir, local, now)
