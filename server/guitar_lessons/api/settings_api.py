"""Household settings. Parents only."""

import tempfile
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request

from .. import backup, db
from ..sessions import Conn, require_parent
from .profiles_api import Model

router = APIRouter(prefix="/api/settings", dependencies=[Depends(require_parent)])


class Settings(Model):
    backup_folder: str | None
    suggested_folder: str | None
    last_backup_at: str | None
    last_backup_error: str | None


class SettingsChange(Model):
    backup_folder: str | None


def _read(conn) -> Settings:
    suggested = backup.suggest_folder()
    return Settings(
        backup_folder=db.get_setting(conn, "backup_folder"),
        suggested_folder=str(suggested) if suggested else None,
        last_backup_at=db.get_setting(conn, "last_backup_at"),
        last_backup_error=db.get_setting(conn, "last_backup_error"),
    )


def _usable(text: str) -> Path:
    folder = Path(text.strip())
    if not folder.is_absolute():
        raise HTTPException(422, "Type the whole folder path, such as C:\\Users\\Me\\Backups.")
    try:
        folder.mkdir(exist_ok=True)
        with tempfile.TemporaryFile(dir=folder):
            pass
    except OSError as error:
        raise HTTPException(422, "The app can't save to that folder. Check it and try again.") from error
    return folder


@router.get("", response_model=Settings)
def read_settings(conn: Conn):
    return _read(conn)


@router.patch("", response_model=Settings)
def change_settings(change: SettingsChange, request: Request, conn: Conn):
    if change.backup_folder is None:
        db.set_setting(conn, "backup_folder", None)
        db.set_setting(conn, "last_backup_error", None)
    else:
        folder = _usable(change.backup_folder)
        db.set_setting(conn, "backup_folder", str(folder))
        backup.save_to_folder(request.app.state.data_dir, folder, datetime.now())
    return _read(conn)
