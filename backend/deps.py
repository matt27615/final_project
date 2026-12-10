# deps.py
# Dependency that turns the "Authorization: Bearer <token>" header into a user document.
import jwt
from fastapi import Header

import security
from db import get_db
from errors import fail
from utils import oid


def current_user(authorization: str = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise fail(401, "unauthorized", "Please log in.")
    try:
        payload = security.decode_token(authorization.split(" ", 1)[1].strip())
    except jwt.PyJWTError:
        raise fail(401, "unauthorized", "Your session expired. Please log in again.")
    user = get_db().users.find_one({"_id": oid(payload.get("sub", ""), "user")})
    if not user:
        raise fail(401, "unauthorized", "Please log in again.")
    return user
