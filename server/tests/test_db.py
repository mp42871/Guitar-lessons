import sqlite3

import pytest

from guitar_lessons import db


def test_new_database_is_current(tmp_path):
    c = db.connect(tmp_path)
    assert c.execute("PRAGMA user_version").fetchone()[0] == db.SCHEMA_VERSION
    assert c.execute("PRAGMA foreign_keys").fetchone()[0] == 1
    assert c.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
    c.close()


def test_reopening_keeps_data(tmp_path):
    c = db.connect(tmp_path)
    db.set_setting(c, "backup_folder", "D:\\x")
    c.close()
    c = db.connect(tmp_path)
    assert db.get_setting(c, "backup_folder") == "D:\\x"
    c.close()


def test_setting_can_be_changed_and_cleared(tmp_path):
    c = db.connect(tmp_path)
    assert db.get_setting(c, "x") is None
    db.set_setting(c, "x", "1")
    db.set_setting(c, "x", "2")
    assert db.get_setting(c, "x") == "2"
    db.set_setting(c, "x", None)
    assert db.get_setting(c, "x") is None
    c.close()


def test_failed_upgrade_changes_nothing(tmp_path, monkeypatch):
    db.connect(tmp_path).close()
    monkeypatch.setattr(db, "MIGRATIONS", db.MIGRATIONS + ["CREATE TABLE extra(x); BROKEN SQL;"])
    with pytest.raises(sqlite3.Error):
        db.connect(tmp_path)
    raw = sqlite3.connect(tmp_path / "data.db")
    assert raw.execute("SELECT count(*) FROM sqlite_master WHERE name='extra'").fetchone()[0] == 0
    assert raw.execute("PRAGMA user_version").fetchone()[0] == db.SCHEMA_VERSION
    raw.close()


def test_refuses_database_from_newer_app(tmp_path):
    c = db.connect(tmp_path)
    c.execute("PRAGMA user_version = 999")
    c.close()
    with pytest.raises(db.NewerDatabaseError):
        db.connect(tmp_path)


def test_app_creates_the_database_when_it_starts(client, tmp_path):
    assert (tmp_path / "data.db").is_file()
