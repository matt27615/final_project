import os
import sys

from cryptography.fernet import Fernet

# Secrets for the tests only; must be set before the app is imported.
os.environ["JWT_SECRET"] = "test-secret-for-the-test-run-only"
os.environ["FERNET_KEY"] = Fernet.generate_key().decode()
os.environ["LEADERBOARD_MIN"] = "2"
os.environ["ODDS_GAP_SECONDS"] = "0"

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import mongomock
import pytest
from fastapi.testclient import TestClient

import db
from main import app
from routers import odds


@pytest.fixture()
def client():
    db.set_client(mongomock.MongoClient())
    odds._cache.clear()
    with TestClient(app) as c:
        yield c


def make_user(client, name):
    r = client.post("/auth/register", json={"username": name, "email": f"{name}@example.com", "password": "password123"})
    assert r.status_code == 201, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}, r.json()["user"]
