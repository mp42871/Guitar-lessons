import http.server
import logging
import socket
import threading
import time
import urllib.request

import pytest

from guitar_lessons import launch
from guitar_lessons.__main__ import main
from guitar_lessons.app import PORT

URL = f"http://127.0.0.1:{PORT}/"


class Recorder:
    def __init__(self):
        self.started, self.opened, self.shown = [], [], []

    def run(self, **changes):
        parts = dict(
            start=lambda: self.started.append(launch.start_server()),
            open_browser=self.opened.append,
            show=self.shown.append,
        )
        return launch.main(**(parts | changes))


@pytest.fixture
def rec(tmp_path, monkeypatch):
    monkeypatch.setenv("GL_DATA_DIR", str(tmp_path / "data"))
    assert launch.server_state() == "free", "the app is already running on this computer"
    r = Recorder()
    yield r
    quit_app()
    for process in r.started:
        process.wait(10)


def quit_app():
    if launch.server_state() == "ours":
        request = urllib.request.Request(URL + "api/quit", method="POST", headers={"X-Guitar-App": "1"})
        urllib.request.urlopen(request, timeout=5).close()


@pytest.fixture
def other_program():
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"hello")

        def log_message(self, *args):
            pass

    server = http.server.HTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield
    server.shutdown()
    server.server_close()


def test_starts_server_then_opens_browser(rec):
    assert rec.run() == 0
    assert rec.opened == [URL] and rec.shown == []
    assert launch.server_state() == "ours"
    assert (launch.paths.data_dir() / "logs" / "app.log").is_file()


def test_already_running_only_opens_browser(rec):
    rec.run()
    assert rec.run() == 0
    assert len(rec.started) == 1 and rec.opened == [URL, URL]


def test_two_clicks_at_once(rec):
    clicks = [threading.Thread(target=rec.run) for _ in range(2)]
    for t in clicks:
        t.start()
    for t in clicks:
        t.join(30)
    assert rec.opened == [URL, URL] and rec.shown == []
    deadline = time.monotonic() + 10
    while sum(p.poll() is None for p in rec.started) > 1 and time.monotonic() < deadline:
        time.sleep(0.1)
    assert sum(p.poll() is None for p in rec.started) == 1


def test_port_used_by_another_program(other_program):
    rec = Recorder()
    assert rec.run() == 1
    assert rec.started == [] and rec.opened == []
    assert rec.shown == [
        "Another program is using the app's address (port 47821). Restart the computer and try again."
    ]


def test_server_fails_to_start(rec):
    assert rec.run(start=lambda: None, timeout=0.5) == 1
    assert rec.opened == []
    assert "app.log" in rec.shown[0]


def test_check_command_leaves_real_data_alone(tmp_path, monkeypatch):
    monkeypatch.setenv("GL_DATA_DIR", str(tmp_path))
    assert main(["check"]) == 0
    assert not list(tmp_path.glob("check-*"))


def test_check_command_fails_when_data_cannot_be_upgraded(tmp_path, monkeypatch):
    from guitar_lessons import db

    monkeypatch.setenv("GL_DATA_DIR", str(tmp_path))
    db.connect(tmp_path).close()
    monkeypatch.setattr(db, "MIGRATIONS", db.MIGRATIONS + ["BROKEN;"])
    assert main(["check"]) == 1


def test_log_file_is_limited(tmp_path):
    handler = launch.log_handler(tmp_path)
    assert handler.maxBytes == 1_000_000 and handler.backupCount == 3
    handler.close()
    assert isinstance(handler, logging.Handler)


def test_slow_refusal_means_the_port_is_free(monkeypatch):
    # Windows retries for about 2 seconds before it says nobody is listening
    def slow(*args, **kwargs):
        raise TimeoutError("timed out")

    monkeypatch.setattr(socket, "create_connection", slow)
    assert launch.server_state() == "free"
