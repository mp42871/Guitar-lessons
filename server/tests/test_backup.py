import json
import sqlite3
import threading
import zipfile
from contextlib import closing
from datetime import datetime, timedelta

import pytest

from guitar_lessons import backup, db, profiles
from guitar_lessons.__main__ import main

DAY0 = datetime(2027, 1, 1, 12, 0, 0)


def names(data_dir):
    c = db.connect(data_dir)
    try:
        return [p.name for p in profiles.list_all(c)]
    finally:
        c.close()


def setting(data_dir, key):
    c = db.connect(data_dir)
    try:
        return db.get_setting(c, key)
    finally:
        c.close()


@pytest.fixture
def data(tmp_path):
    d = tmp_path / "data"
    (d / "recordings" / "riley").mkdir(parents=True)
    (d / "recordings" / "riley" / "a.webm").write_bytes(b"sound" * 1000)
    c = db.connect(d)
    profiles.create(c, "Parent", "pick", is_parent=True)
    profiles.create(c, "Riley", "sun")
    c.close()
    return d


@pytest.fixture
def out(tmp_path):
    d = tmp_path / "out"
    d.mkdir()
    return d


def remove_riley(data):
    c = db.connect(data)
    riley = next(p for p in profiles.list_all(c) if p.name == "Riley")
    profiles.delete(c, riley.id)
    c.close()


def rewrite(file, changes):
    """Copy a backup, replacing or adding entries."""
    with zipfile.ZipFile(file) as z:
        entries = {n: z.read(n) for n in z.namelist()}
    entries.update(changes)
    with zipfile.ZipFile(file, "w") as z:
        for name, content in entries.items():
            z.writestr(name, content)


def manifest(**changes):
    return json.dumps({"app": "guitar-lessons", "format": 1, "schemaVersion": db.SCHEMA_VERSION,
                       "createdAt": "2027-01-01T12:00:00", **changes})


def test_round_trip(data, out):
    file = backup.create(data, out)
    assert backup.FILE_PATTERN.fullmatch(file.name)
    remove_riley(data)
    (data / "recordings" / "riley" / "a.webm").unlink()
    (data / "recordings" / "new.webm").write_bytes(b"x")
    backup.restore(data, file)
    assert names(data) == ["Parent", "Riley"]
    assert (data / "recordings" / "riley" / "a.webm").read_bytes() == b"sound" * 1000
    assert not (data / "recordings" / "new.webm").exists()


def test_two_backups_in_one_second_are_both_kept(data, out):
    now = datetime.now()
    assert backup.create(data, out, now) != backup.create(data, out, now)
    assert len(list(out.iterdir())) == 2


def test_backup_while_app_is_writing(data, out, tmp_path):
    c = db.connect(data)
    c.execute("BEGIN IMMEDIATE")
    c.execute("UPDATE profiles SET name = 'Half done' WHERE name = 'Riley'")
    file = backup.create(data, out)
    c.execute("ROLLBACK")
    c.close()
    with zipfile.ZipFile(file) as z:
        z.extract("data.db", tmp_path)
    copy = sqlite3.connect(tmp_path / "data.db")
    assert copy.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    assert copy.execute("SELECT count(*) FROM profiles WHERE name = 'Riley'").fetchone()[0] == 1
    copy.close()


def test_restore_wrong_file(data, out):
    text = out / "notes.zip"
    text.write_text("hello")
    with pytest.raises(backup.BackupError, match="^That isn't a Guitar Lessons backup.$"):
        backup.restore(data, text)
    other = out / "other.zip"
    with zipfile.ZipFile(other, "w") as z:
        z.writestr("photo.jpg", b"x")
    with pytest.raises(backup.BackupError, match="^That isn't a Guitar Lessons backup.$"):
        backup.restore(data, other)
    assert names(data) == ["Parent", "Riley"]


def test_restore_damaged_file(data, out):
    file = backup.create(data, out)
    whole = file.read_bytes()
    broken_middle = bytearray(whole)
    broken_middle[200:400] = bytes(200)
    for damaged in (whole[: len(whole) // 2], bytes(broken_middle)):
        file.write_bytes(damaged)
        with pytest.raises(backup.BackupError, match="^That backup file is damaged.$"):
            backup.restore(data, file)
    rewrite_target = backup.create(data, out)
    rewrite(rewrite_target, {"data.db": b"not a database" * 100})
    with pytest.raises(backup.BackupError, match="^That backup file is damaged.$"):
        backup.restore(data, rewrite_target)
    assert names(data) == ["Parent", "Riley"]
    assert (data / "recordings" / "riley" / "a.webm").exists()


def test_restore_from_newer_app(data, out):
    file = backup.create(data, out)
    rewrite(file, {"manifest.json": manifest(schemaVersion=999)})
    with pytest.raises(backup.BackupError, match="^Update the app first, then restore.$"):
        backup.restore(data, file)


@pytest.mark.parametrize("name", ["../../x", "recordings/../../x", "/x", "C:/x", "recordings\\..\\..\\x"])
def test_restore_rejects_unsafe_paths(data, out, tmp_path, name):
    file = backup.create(data, out)
    rewrite(file, {name: b"bad"})
    with pytest.raises(backup.BackupError):
        backup.restore(data, file)
    assert not list(tmp_path.rglob("x")) and not (tmp_path.parent / "x").exists()
    assert names(data) == ["Parent", "Riley"]


def test_restore_keeps_a_safety_copy(data, out):
    file = backup.create(data, out)
    remove_riley(data)
    backup.restore(data, file)
    (safety,) = (data / "backups").glob("before-restore-*.zip")
    backup.restore(data, safety)
    assert names(data) == ["Parent"]


def test_restore_upgrades_older_backup(data, out, tmp_path):
    old = sqlite3.connect(tmp_path / "old.db")  # version 0: before the first tables
    old.execute("VACUUM")
    old.close()
    file = backup.create(data, out)
    rewrite(file, {"manifest.json": manifest(schemaVersion=0),
                   "data.db": (tmp_path / "old.db").read_bytes()})
    backup.restore(data, file)
    c = db.connect(data)
    assert c.execute("PRAGMA user_version").fetchone()[0] == db.SCHEMA_VERSION
    c.close()
    assert names(data) == []


def test_restore_leaves_no_working_files(data, out):
    backup.restore(data, backup.create(data, out))
    left = {p.name for p in data.iterdir()} - {"data.db-wal", "data.db-shm"}
    assert left == {"data.db", "recordings", "backups"}


def use_folder(data, folder):
    c = db.connect(data)
    db.set_setting(c, "backup_folder", str(folder))
    c.close()


def test_weekly_does_nothing_without_a_folder(data):
    assert backup.run_weekly(data, DAY0) is None
    assert setting(data, "last_backup_error") is None


def test_weekly_runs_once_per_7_days(data, out):
    use_folder(data, out)
    assert backup.run_weekly(data, DAY0).is_file()
    assert backup.run_weekly(data, DAY0 + timedelta(days=6)) is None
    assert backup.run_weekly(data, DAY0 + timedelta(days=7)).is_file()


def test_weekly_keeps_newest_8(data, out):
    use_folder(data, out)
    (out / "family-photos.zip").write_bytes(b"x")
    (out / "guitar-lessons-notes.zip").write_bytes(b"x")
    made = [backup.run_weekly(data, DAY0 + timedelta(days=7 * i)) for i in range(10)]
    left = {p.name for p in out.iterdir()}
    assert left == {p.name for p in made[2:]} | {"family-photos.zip", "guitar-lessons-notes.zip"}


def test_weekly_missing_folder(data, tmp_path):
    use_folder(data, tmp_path / "gone")
    assert backup.run_weekly(data, DAY0) is None
    assert setting(data, "last_backup_error")
    (tmp_path / "gone").mkdir()
    assert backup.run_weekly(data, DAY0 + timedelta(hours=1)).is_file()
    assert setting(data, "last_backup_error") is None


def test_suggested_folder(tmp_path, monkeypatch):
    monkeypatch.delenv("OneDrive", raising=False)
    assert backup.suggest_folder() is None
    monkeypatch.setenv("OneDrive", str(tmp_path))
    assert backup.suggest_folder() == tmp_path / "Guitar Lessons Backups"


def test_backup_command(data, out, monkeypatch, capsys):
    monkeypatch.setenv("GL_DATA_DIR", str(data))
    assert main(["backup"]) == 0
    assert len(list((data / "backups").glob("*.zip"))) == 1
    use_folder(data, out)
    assert main(["backup"]) == 0
    assert len(list(out.glob("*.zip"))) == 1
    use_folder(data, out / "gone")  # the update still needs a backup, so save it next to the data
    assert main(["backup"]) == 0
    assert len(list((data / "backups").glob("*.zip"))) == 2


# --- the routes ---


@pytest.fixture
def parent(client):
    p = client.post("/api/profiles", json={"name": "Parent", "avatar": "pick"}).json()
    client.post("/api/session", json={"profileId": p["id"]})
    return p


def test_routes_are_for_parents(client, parent):
    riley = client.post("/api/profiles", json={"name": "Riley", "avatar": "sun"}).json()
    client.post("/api/session", json={"profileId": riley["id"]})
    files = {"file": ("x.zip", b"x")}
    assert client.post("/api/backup").status_code == 403
    assert client.post("/api/restore", files=files).status_code == 403
    assert client.post("/api/restore/check", files=files).status_code == 403
    assert client.get("/api/settings").status_code == 403
    assert client.patch("/api/settings", json={"backupFolder": None}).status_code == 403
    client.delete("/api/session")
    assert client.post("/api/restore", files=files).status_code == 401


def test_restore_signs_everyone_out(client, parent, tmp_path):
    r = client.post("/api/backup")
    assert r.status_code == 200
    assert "guitar-lessons-" in r.headers["content-disposition"]
    client.post("/api/profiles", json={"name": "Riley", "avatar": "sun"})
    files = {"file": ("b.zip", r.content)}
    checked = client.post("/api/restore/check", files=files)
    assert datetime.fromisoformat(checked.json()["createdAt"]).year >= 2026
    assert client.post("/api/restore", files=files).status_code == 204
    assert client.get("/api/session").status_code == 401
    assert [p["name"] for p in client.get("/api/profiles").json()] == ["Parent"]
    assert {p.name for p in tmp_path.iterdir()} <= {"data.db", "data.db-wal", "data.db-shm", "backups"}


def test_bad_restore_keeps_everyone_signed_in(client, parent):
    r = client.post("/api/restore", files={"file": ("b.zip", b"nope")})
    assert r.status_code == 422
    assert r.json()["detail"] == "That isn't a Guitar Lessons backup."
    assert client.get("/api/session").status_code == 200


def test_restore_waits_for_requests_in_progress(client, parent, app):
    saved = client.post("/api/backup").content
    entered, done = threading.Event(), []

    def restore():
        entered.set()
        done.append(client.post("/api/restore", files={"file": ("b.zip", saved)}).status_code)

    with app.state.gate.shared():
        t = threading.Thread(target=restore)
        t.start()
        entered.wait(5)
        t.join(0.3)
        assert done == []
    t.join(10)
    assert done == [204]


def test_settings(client, parent, tmp_path, monkeypatch):
    monkeypatch.setenv("OneDrive", str(tmp_path))
    s = client.get("/api/settings").json()
    assert s == {"backupFolder": None, "suggestedFolder": str(tmp_path / "Guitar Lessons Backups"),
                 "lastBackupAt": None, "lastBackupError": None}
    chosen = str(tmp_path / "Guitar Lessons Backups")
    r = client.patch("/api/settings", json={"backupFolder": chosen})
    assert r.status_code == 200 and r.json()["backupFolder"] == chosen
    assert r.json()["lastBackupAt"]  # the first backup is made straight away
    assert len(list((tmp_path / "Guitar Lessons Backups").iterdir())) == 1


@pytest.mark.parametrize("folder", ["relative", "", "/no/such/place/here", "{file}"])
def test_unusable_backup_folder(client, parent, tmp_path, folder):
    (tmp_path / "file").write_text("x")
    r = client.patch("/api/settings", json={"backupFolder": folder.format(file=tmp_path / "file")})
    assert r.status_code == 422
    assert client.get("/api/settings").json()["backupFolder"] is None


def test_only_the_folder_can_be_changed(client, parent):
    r = client.patch("/api/settings", json={"backupFolder": None, "lastBackupError": "x"})
    assert r.status_code == 422


def test_app_starts_with_a_missing_backup_folder(tmp_path, client, parent, app):
    use_folder(tmp_path, tmp_path / "gone")
    from fastapi.testclient import TestClient
    from guitar_lessons.app import create_app
    from .conftest import BASE_URL

    with TestClient(create_app(tmp_path), base_url=BASE_URL) as again:
        assert again.get("/api/health").status_code == 200


def test_restore_keeps_this_computers_backup_folder(data, out):
    before = backup.create(data, out)
    with closing(db.connect(data)) as conn:
        db.set_setting(conn, "backup_folder", str(out))
        db.set_setting(conn, "last_backup_at", "2026-12-01T10:00:00")
    backup.restore(data, before)
    with closing(db.connect(data)) as conn:
        assert db.get_setting(conn, "backup_folder") == str(out)
        assert db.get_setting(conn, "last_backup_at") == "2026-12-01T10:00:00"


def test_an_old_backup_that_cannot_be_deleted_is_not_a_failure(data, out, monkeypatch):
    def locked(folder):
        raise PermissionError("OneDrive is using it")

    monkeypatch.setattr(backup, "_remove_old", locked)
    assert backup.save_to_folder(data, out, datetime(2026, 12, 1)) is not None
    with closing(db.connect(data)) as conn:
        assert db.get_setting(conn, "last_backup_error") is None
        assert db.get_setting(conn, "last_backup_at") == "2026-12-01T00:00:00"


def test_a_database_error_counts_as_a_failed_backup(data, out, monkeypatch):
    def full(*args, **kwargs):
        raise sqlite3.OperationalError("database or disk is full")

    monkeypatch.setattr(backup, "create", full)
    assert backup.save_to_folder(data, out, datetime(2026, 12, 1)) is None
    with closing(db.connect(data)) as conn:
        assert db.get_setting(conn, "last_backup_error") == backup.DID_NOT_WORK
