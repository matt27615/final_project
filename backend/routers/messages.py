# routers/messages.py  -  chat messages (create, read, edit, delete) with optional shared entry
from datetime import datetime

from fastapi import APIRouter, Depends, Query

from db import get_db
from deps import current_user
from errors import fail
from models import MessageEdit, MessageIn
from routers.rooms import member_room
from utils import iso, now, oid

router = APIRouter(tags=["messages"])


def message_out(m, entries, user):
    entry = entries.get(m.get("entry_id"))
    return {
        "id": str(m["_id"]),
        "room_id": str(m["room_id"]),
        "user_id": str(m["user_id"]),
        "username": m["username"],
        "text": m["text"],
        "mine": m["user_id"] == user["_id"],
        "created_at": iso(m["created_at"]),
        "edited_at": iso(m.get("edited_at")),
        "entry": entry,
    }


def load_entries(db, messages):
    """Short summaries of the entries shared in these messages (one query)."""
    ids = [m["entry_id"] for m in messages if m.get("entry_id")]
    out = {}
    if ids:
        for e in db.entries.find({"_id": {"$in": ids}}):
            out[e["_id"]] = {
                "id": str(e["_id"]),
                "game": e["game"],
                "pick": e["pick"],
                "multiplier": e["multiplier"],
                "status": e["status"],
                "units": e.get("units", 0),
            }
    return out


@router.get("/rooms/{room_id}/messages")
def list_messages(
    room_id: str,
    after: str = Query(None, description="ISO time; only messages newer than this"),
    limit: int = Query(100, ge=1, le=200),
    user=Depends(current_user),
):
    room = member_room(user, room_id)
    db = get_db()
    query = {"room_id": room["_id"]}
    if after:
        try:
            query["created_at"] = {"$gt": datetime.fromisoformat(after.replace("Z", "")).replace(tzinfo=None)}
        except ValueError:
            raise fail(400, "bad_request", "after must be an ISO timestamp.")
    newest = list(db.messages.find(query).sort("created_at", -1).limit(limit))
    newest.reverse()
    entries = load_entries(db, newest)
    return [message_out(m, entries, user) for m in newest]


@router.post("/rooms/{room_id}/messages", status_code=201)
def send_message(room_id: str, body: MessageIn, user=Depends(current_user)):
    room = member_room(user, room_id)
    db = get_db()
    entry_id = None
    if body.entry_id:
        entry = db.entries.find_one({"_id": oid(body.entry_id, "entry")})
        if not entry or entry["user_id"] != user["_id"]:
            raise fail(404, "not_found", "You can only share your own entries.")
        entry_id = entry["_id"]
    doc = {
        "room_id": room["_id"],
        "user_id": user["_id"],
        "username": user["username"],
        "text": body.text.strip(),
        "entry_id": entry_id,
        "created_at": now(),
        "edited_at": None,
    }
    doc["_id"] = db.messages.insert_one(doc).inserted_id
    return message_out(doc, load_entries(db, [doc]), user)


def _own_message(user, message_id):
    m = get_db().messages.find_one({"_id": oid(message_id, "message")})
    if not m:
        raise fail(404, "not_found", "That message was not found.")
    if m["user_id"] != user["_id"]:
        raise fail(403, "forbidden", "You can only change your own messages.")
    return m


@router.put("/messages/{message_id}")
def edit_message(message_id: str, body: MessageEdit, user=Depends(current_user)):
    m = _own_message(user, message_id)
    db = get_db()
    db.messages.update_one({"_id": m["_id"]}, {"$set": {"text": body.text.strip(), "edited_at": now()}})
    m = db.messages.find_one({"_id": m["_id"]})
    return message_out(m, load_entries(db, [m]), user)


@router.delete("/messages/{message_id}", status_code=204)
def delete_message(message_id: str, user=Depends(current_user)):
    m = _own_message(user, message_id)
    get_db().messages.delete_one({"_id": m["_id"]})
