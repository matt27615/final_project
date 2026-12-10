# routers/auth.py  -  POST /auth/register, POST /auth/login
from fastapi import APIRouter, Request
from pymongo.errors import DuplicateKeyError

import security
from db import get_db
from errors import fail
from models import LoginIn, RegisterIn
from utils import now, user_out

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201)
def register(body: RegisterIn):
    db = get_db()
    if db.users.find_one({"username_lower": body.username.lower()}):
        raise fail(409, "username_taken", "That username is already taken.")
    if db.users.find_one({"email": body.email}):
        raise fail(409, "email_taken", "An account with that email already exists.")
    doc = {
        "username": body.username,
        "username_lower": body.username.lower(),
        "email": body.email,
        "password_hash": security.hash_password(body.password),
        "sharp_key_enc": None,
        "sharp_key_last4": None,
        "is_public": False,
        "created_at": now(),
    }
    try:
        doc["_id"] = db.users.insert_one(doc).inserted_id
    except DuplicateKeyError:
        raise fail(409, "email_taken", "That username or email is already in use.")
    return {"token": security.make_token(str(doc["_id"])), "user": user_out(doc)}


@router.post("/login")
def login(body: LoginIn, request: Request):
    email = body.email.strip().lower()
    throttle_key = f"{email}|{request.client.host if request.client else '?'}"
    if security.login_blocked(throttle_key):
        raise fail(429, "too_many_attempts", "Too many failed attempts. Try again in a few minutes.")
    user = get_db().users.find_one({"email": email})
    if not user or not security.verify_password(body.password, user["password_hash"]):
        security.login_failed(throttle_key)
        raise fail(401, "bad_credentials", "Incorrect email or password.")
    security.login_ok(throttle_key)
    return {"token": security.make_token(str(user["_id"])), "user": user_out(user)}
