import pytest
from fastapi.testclient import TestClient

from guitar_lessons import paths


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["app"] == "guitar-lessons"


def test_rejects_other_host_names(client):  # stops web pages reaching the app through a trick domain
    assert client.get("/api/health", headers={"Host": "evil.example"}).status_code == 400


def test_changes_need_the_app_header(app):  # stops other websites sending changes
    stopped = []
    app.state.stop = lambda: stopped.append(True)
    bare = TestClient(app, base_url="http://127.0.0.1:47821")
    assert bare.post("/api/quit").status_code == 403
    assert stopped == []


def test_quit_stops_the_server(app, client):
    stopped = []
    app.state.stop = lambda: stopped.append(True)
    assert client.post("/api/quit").status_code == 204
    assert stopped == [True]


def test_security_headers(client):
    h = client.get("/").headers
    assert h["referrer-policy"] == "strict-origin-when-cross-origin"  # YouTube error 153 without it
    assert "frame-ancestors 'none'" in h["content-security-policy"]


def test_unknown_page_serves_app_but_unknown_api_is_404(client):
    assert "text/html" in client.get("/tuner").headers["content-type"]
    assert client.get("/api/nope").status_code == 404
    assert client.get("/assets/nope.js").status_code == 404


@pytest.mark.parametrize("path", ["/..%2fapp.py", "/%2e%2e/app.py", "/..%5capp.py"])
def test_files_outside_web_are_not_served(client, path):
    assert "create_app" not in client.get(path).text


def test_data_dir_can_be_overridden(tmp_path, monkeypatch):
    monkeypatch.setenv("GL_DATA_DIR", str(tmp_path / "new" / "data"))
    assert paths.data_dir() == tmp_path / "new" / "data" and paths.data_dir().is_dir()


def test_data_dir_default_is_in_local_app_data(tmp_path, monkeypatch):
    monkeypatch.delenv("GL_DATA_DIR", raising=False)
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    assert paths.data_dir() == tmp_path / "GuitarLessons" / "data"
