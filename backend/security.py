# security.py
# Password hashing (bcrypt), login tokens (JWT) and encryption of the stored SharpAPI key
# (Fernet = AES-128-CBC + HMAC). The secrets come from environment variables only.
import os
import threading
import time
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from cryptography.fernet import Fernet, InvalidToken

import config

ALGORITHM = "HS256"


def check_config():
    """Called at startup: refuse to run with missing secrets instead of failing later."""
    if not os.getenv("JWT_SECRET") or len(os.getenv("JWT_SECRET", "")) < 16:
        raise RuntimeError("Set JWT_SECRET to a long random string (at least 16 characters).")
    if not os.getenv("FERNET_KEY"):
        raise RuntimeError(
            "Set FERNET_KEY. Generate one with: "
            "python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\""
        )
    Fernet(os.environ["FERNET_KEY"].encode())  # raises if the key is malformed


# ---- passwords ----------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8")[:72], bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8")[:72], hashed.encode())
    except ValueError:
        return False


# ---- tokens -------------------------------------------------------------------------------
def make_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": user_id, "iat": now, "exp": now + timedelta(days=config.TOKEN_DAYS)}
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[ALGORITHM])


# ---- encryption of the API key ------------------------------------------------------------
def encrypt_key(plain: str) -> str:
    return Fernet(os.environ["FERNET_KEY"].encode()).encrypt(plain.encode()).decode()


def decrypt_key(token: str):
    try:
        return Fernet(os.environ["FERNET_KEY"].encode()).decrypt(token.encode()).decode()
    except InvalidToken:
        return None


# ---- simple login throttle (per email + client address, in memory) ------------------------
_failures = {}
_lock = threading.Lock()
MAX_FAILURES = 8
WINDOW_SECONDS = 600


def login_blocked(key: str) -> bool:
    with _lock:
        recent = [t for t in _failures.get(key, []) if time.time() - t < WINDOW_SECONDS]
        _failures[key] = recent
        return len(recent) >= MAX_FAILURES


def login_failed(key: str):
    with _lock:
        _failures.setdefault(key, []).append(time.time())


def login_ok(key: str):
    with _lock:
        _failures.pop(key, None)
