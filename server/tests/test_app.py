import re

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


def test_file_types_do_not_depend_on_the_computer(client, monkeypatch):
    # On Windows, other programs can change what Python thinks a .js file is
    monkeypatch.setattr("starlette.responses.guess_type", lambda *a, **k: ("text/plain", None))
    page = client.get("/")
    assert page.headers["content-type"].startswith("text/html")
    script = re.search(r'src="(/assets/[^"]+\.js)"', page.text).group(1)
    style = re.search(r'href="(/assets/[^"]+\.css)"', page.text).group(1)
    assert client.get(script).headers["content-type"].startswith("text/javascript")
    assert client.get(style).headers["content-type"].startswith("text/css")
    assert client.get("/icon.svg").headers["content-type"].startswith("image/svg+xml")


@pytest.mark.parametrize("path", ["//evil.example/share/x", "///evil.example/share/x", "/%5C%5Cevil.example%5Cshare", "/C:/x"])
def test_an_address_never_becomes_a_path_on_disk(client, monkeypatch, path):
    # On Windows, touching \\server\share contacts that server
    from pathlib import Path

    def touched(self, *a, **k):
        raise AssertionError(f"touched {self}")

    monkeypatch.setattr(Path, "resolve", touched)
    monkeypatch.setattr(Path, "is_file", touched)
    client.get("http://127.0.0.1:47821" + path)
