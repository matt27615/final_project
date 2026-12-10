# db.py
# One MongoDB client for the whole process (created on first use).
import config
from pymongo import ASCENDING, MongoClient

_client = None


def set_client(client):
    """Used by the tests to swap in an in-memory database."""
    global _client
    _client = client


def get_db():
    global _client
    if _client is None:
        _client = MongoClient(config.MONGODB_URI, serverSelectionTimeoutMS=8000)
    return _client[config.DB_NAME]


def ensure_indexes():
    db = get_db()
    db.users.create_index("email", unique=True)
    db.users.create_index("username_lower", unique=True)
    db.rooms.create_index("invite_code", unique=True)
    db.rooms.create_index("member_ids")
    db.entries.create_index([("user_id", ASCENDING), ("created_at", ASCENDING)])
    db.messages.create_index([("room_id", ASCENDING), ("created_at", ASCENDING)])
