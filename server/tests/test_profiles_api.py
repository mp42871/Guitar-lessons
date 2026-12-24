import pytest
from fastapi.testclient import TestClient

from guitar_lessons import db, profiles
from guitar_lessons.__main__ import main

from .conftest import BASE_URL


def browser(app):
    return TestClient(app, base_url=BASE_URL, headers={"X-Guitar-App": "1"})


def sign_in(client, profile, pin=None):
    return client.post("/api/session", json={"profileId": profile["id"], "pin": pin})


@pytest.fixture
def parent(client):
    p = client.post("/api/profiles", json={"name": "Parent", "avatar": "pick"}).json()
    assert sign_in(client, p).status_code == 200
    return p


@pytest.fixture
def learner(client, parent):
    return client.post("/api/profiles", json={"name": "Riley", "avatar": "sun"}).json()


@pytest.fixture
def learner_client(app, learner):
    c = browser(app)
    assert sign_in(c, learner).status_code == 200
    return c


def test_first_profile_is_parent(client):
    r = client.post("/api/profiles", json={"name": "Parent", "avatar": "pick"})
    assert r.status_code == 201
    assert r.json()["isParent"] is True
    assert set(r.json()) == {
        "id", "name", "avatar", "isParent", "leftHanded", "dailyGoalMin", "hasPin"
    }


def test_later_profiles_are_learners(learner):
    assert learner["isParent"] is False


def test_nobody_signed_in_cannot_add_people(app, parent):
    r = browser(app).post("/api/profiles", json={"name": "X", "avatar": "sun"})
    assert r.status_code == 401


def test_learner_cannot_add_people(learner_client):
    r = learner_client.post("/api/profiles", json={"name": "X", "avatar": "sun"})
    assert r.status_code == 403


def test_learner_cannot_edit_someone_else(learner_client, parent):
    pid = parent["id"]
    assert learner_client.patch(f"/api/profiles/{pid}", json={"name": "Ha"}).status_code == 403
    assert learner_client.put(f"/api/profiles/{pid}/pin", json={"pin": "1234"}).status_code == 403
    assert learner_client.delete(f"/api/profiles/{pid}").status_code == 403


def test_learner_can_edit_their_own(learner_client, learner):
    changes = {"name": "Ri", "avatar": "moon", "leftHanded": True, "dailyGoalMin": 20}
    r = learner_client.patch(f"/api/profiles/{learner['id']}", json=changes)
    assert r.status_code == 200
    assert {k: r.json()[k] for k in changes} == changes
    assert learner_client.get("/api/session").json()["name"] == "Ri"


def test_learner_cannot_become_a_parent(learner_client, learner):
    r = learner_client.patch(f"/api/profiles/{learner['id']}", json={"isParent": True})
    assert r.status_code == 422


def test_clearing_a_required_value_is_refused(learner_client, learner):
    r = learner_client.patch(f"/api/profiles/{learner['id']}", json={"name": None})
    assert r.status_code == 422


def test_names_are_trimmed_and_unique(client, parent):
    first = client.post("/api/profiles", json={"name": " Sam ", "avatar": "sun"})
    assert first.json()["name"] == "Sam"
    again = client.post("/api/profiles", json={"name": "sam", "avatar": "sun"})
    assert again.status_code == 409
    assert again.json()["detail"] == "Someone already uses that name."


@pytest.mark.parametrize(
    "name,status", [("", 422), ("   ", 422), ("x" * 31, 422), ("x" * 30, 201), ("Zoë 🎸", 201)]
)
def test_name_length(client, parent, name, status):
    assert client.post("/api/profiles", json={"name": name, "avatar": "sun"}).status_code == status


@pytest.mark.parametrize("pin,status", [("12", 422), ("abcd", 422), ("123456789", 422),
                                        ("١٢٣٤", 422), ("0042", 200)])
def test_pin_must_be_4_to_8_digits(client, parent, pin, status):
    r = client.put(f"/api/profiles/{parent['id']}/pin", json={"pin": pin})
    assert r.status_code == status
    assert client.get("/api/session").json()["hasPin"] is (status == 200)


def test_pin_keeps_leading_zeros_and_can_be_removed(app, client, learner):
    client.put(f"/api/profiles/{learner['id']}/pin", json={"pin": "0042"})
    assert sign_in(browser(app), learner, "42").status_code == 401
    assert sign_in(browser(app), learner, "0042").status_code == 200
    client.put(f"/api/profiles/{learner['id']}/pin", json={"pin": None})
    assert sign_in(browser(app), learner).status_code == 200


def test_wrong_pin_refused(app, client, learner):
    client.put(f"/api/profiles/{learner['id']}/pin", json={"pin": "1234"})
    c = browser(app)
    for pin in ("9999", None):
        r = sign_in(c, learner, pin)
        assert r.status_code == 401
        assert "set-cookie" not in r.headers
    assert c.get("/api/session").status_code == 401


def test_five_wrong_pins_wait_30_seconds(app, client, learner):
    now = [1000.0]
    app.state.sessions.clock = lambda: now[0]
    client.put(f"/api/profiles/{learner['id']}/pin", json={"pin": "1234"})
    c = browser(app)
    for _ in range(5):
        assert sign_in(c, learner, "9999").status_code == 401
    assert sign_in(c, learner, "1234").status_code == 429
    now[0] += 29
    assert sign_in(c, learner, "1234").status_code == 429
    now[0] += 1
    assert sign_in(c, learner, "1234").status_code == 200


def test_pin_never_leaves_server(client, parent):
    created = client.post("/api/profiles", json={"name": "Sam", "avatar": "sun", "pin": "1234"})
    assert created.json()["hasPin"] is True
    for text in (created.text, client.get("/api/profiles").text, client.get("/api/session").text):
        assert "pin_hash" not in text and "pinHash" not in text and "1234" not in text


def test_same_pin_is_stored_differently_for_each_person(tmp_path):
    conn = db.connect(tmp_path)
    for name in ("A", "B"):
        profiles.set_pin(conn, profiles.create(conn, name, "sun").id, "1234")
    a, b = (r[0] for r in conn.execute("SELECT pin_hash FROM profiles"))
    conn.close()
    assert a != b and a != "1234"


def test_cannot_remove_last_parent(client, parent):
    r = client.delete(f"/api/profiles/{parent['id']}")
    assert r.status_code == 409
    assert r.json()["detail"] == "The app needs at least one parent profile."


def test_deleting_signed_in_person(client, learner_client, learner):
    assert learner_client.get("/api/session").status_code == 200
    assert client.delete(f"/api/profiles/{learner['id']}").status_code == 204
    assert learner_client.get("/api/session").status_code == 401


def test_unknown_profile_is_404(client, parent):
    assert client.delete("/api/profiles/nope").status_code == 404
    assert client.patch("/api/profiles/nope", json={"name": "x"}).status_code == 404
    assert sign_in(client, {"id": "nope"}).status_code == 404


@pytest.mark.parametrize("goal,status", [(5, 200), (120, 200), (4, 422), (121, 422)])
def test_daily_goal_range(client, parent, goal, status):
    r = client.patch(f"/api/profiles/{parent['id']}", json={"dailyGoalMin": goal})
    assert r.status_code == status


def test_switching_person(client, parent):
    cookie = sign_in(client, parent).headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    assert client.delete("/api/session").status_code == 204
    assert client.get("/api/session").status_code == 401


def test_reset_pin_command(app, client, learner, tmp_path, monkeypatch, capsys):
    client.put(f"/api/profiles/{learner['id']}/pin", json={"pin": "1234"})
    monkeypatch.setenv("GL_DATA_DIR", str(tmp_path))
    assert main(["reset-pin", "riley"]) == 0
    people = {p["name"]: p for p in client.get("/api/profiles").json()}
    assert people["Riley"]["hasPin"] is False
    assert main(["reset-pin", "Nobody"]) == 1
    assert "Nobody" in capsys.readouterr().out
