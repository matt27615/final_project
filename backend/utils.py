# utils.py
# Small helpers: ids, timestamps and turning database documents into JSON.
from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId

from errors import fail


def now() -> datetime:
    """Current UTC time without tzinfo (MongoDB stores datetimes as naive UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(dt):
    return dt.isoformat() + "Z" if dt else None


def oid(value: str, what: str = "item") -> ObjectId:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        raise fail(404, "not_found", f"That {what} was not found.")


def user_out(u: dict) -> dict:
    return {
        "id": str(u["_id"]),
        "username": u["username"],
        "email": u["email"],
        "is_public": bool(u.get("is_public")),
        "has_key": bool(u.get("sharp_key_enc")),
        "key_last4": u.get("sharp_key_last4"),
        "created_at": iso(u.get("created_at")),
    }


def entry_out(e: dict, **extra) -> dict:
    out = {
        "id": str(e["_id"]),
        "user_id": str(e["user_id"]),
        "kind": e.get("kind", "game"),
        "game": e["game"],
        "market": e["market"],
        "pick": e["pick"],
        "line": e.get("line"),
        "multiplier": e["multiplier"],
        "stake": e.get("stake"),
        "fair_prob": e.get("fair_prob"),
        "value_pct": e.get("value_pct"),
        "status": e["status"],
        "units": e.get("units", 0),
        "notes": e.get("notes", ""),
        "created_at": iso(e.get("created_at")),
        "settled_at": iso(e.get("settled_at")),
    }
    out.update(extra)
    return out


def units_for(status: str, multiplier: float) -> float:
    """Unit result of one entry: a win pays (multiplier - 1), a loss costs 1, a push is 0."""
    if status == "won":
        return round(multiplier - 1, 4)
    if status == "lost":
        return -1.0
    return 0.0
