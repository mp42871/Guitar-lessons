import pytest
from fastapi.testclient import TestClient

from guitar_lessons.app import create_app

BASE_URL = "http://127.0.0.1:47821"


@pytest.fixture
def app(tmp_path):
    return create_app(tmp_path)


@pytest.fixture
def client(app):
    with TestClient(app, base_url=BASE_URL, headers={"X-Guitar-App": "1"}) as c:
        yield c
