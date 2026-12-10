# routers/rooms.py  -  chat rooms: list, create, join, leave, delete
import secrets

from fastapi import APIRouter, Depends
from pymongo.errors import DuplicateKeyError

from db import get_db
from deps import current_user
from errors import fail
from models import JoinIn, RoomIn
from utils import iso, now, oid

router = APIRouter(prefix="/rooms", tags=["rooms"])
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no look-alike characters


def member_room(user, room_id):
    """Load a room that the signed-in user belongs to (otherwise 404)."""
    room = get_db().rooms.find_one({"_id": oid(room_id, "room"), "member_ids": user["_id"]})
    if not room:
        raise fail(404, "not_found", "That room was not found.")
    return room


def room_out(room, user, last=None):
    out = {
        "id": str(room["_id"]),
        "name": room["name"],
        "invite_code": room["invite_code"],
        "member_count": len(room["member_ids"]),
        "is_owner": room["owner_id"] == user["_id"],
        "created_at": iso(room["created_at"]),
    }
    if last:
        out["last_message"] = {"username": last["username"], "text": last["text"], "created_at": iso(last["created_at"])}
    return out


@router.get("")
def list_rooms(user=Depends(current_user)):
    db = get_db()
    result = []
    for room in db.rooms.find({"member_ids": user["_id"]}).sort("created_at", -1):
        last = db.messages.find_one({"room_id": room["_id"]}, sort=[("created_at", -1)])
        result.append(room_out(room, user, last))
    return result


@router.post("", status_code=201)
def create_room(body: RoomIn, user=Depends(current_user)):
    db = get_db()
    for _ in range(5):
        doc = {
            "name": body.name.strip(),
            "owner_id": user["_id"],
            "member_ids": [user["_id"]],
            "invite_code": "".join(secrets.choice(CODE_ALPHABET) for _ in range(6)),
            "created_at": now(),
        }
        try:
            doc["_id"] = db.rooms.insert_one(doc).inserted_id
            return room_out(doc, user)
        except DuplicateKeyError:
            continue
    raise fail(500, "server_error", "Could not create the room. Try again.")


@router.post("/join")
def join_room(body: JoinIn, user=Depends(current_user)):
    db = get_db()
    room = db.rooms.find_one({"invite_code": body.invite_code.strip().upper()})
    if not room:
        raise fail(404, "bad_code", "No room matches that invite code.")
    db.rooms.update_one({"_id": room["_id"]}, {"$addToSet": {"member_ids": user["_id"]}})
    return room_out(db.rooms.find_one({"_id": room["_id"]}), user)


@router.get("/{room_id}")
def get_room(room_id: str, user=Depends(current_user)):
    return room_out(member_room(user, room_id), user)


@router.delete("/{room_id}/members/me", status_code=204)
def leave_room(room_id: str, user=Depends(current_user)):
    room = member_room(user, room_id)
    if room["owner_id"] == user["_id"]:
        raise fail(400, "owner_cannot_leave", "You created this room. Delete it instead of leaving.")
    get_db().rooms.update_one({"_id": room["_id"]}, {"$pull": {"member_ids": user["_id"]}})


@router.delete("/{room_id}", status_code=204)
def delete_room(room_id: str, user=Depends(current_user)):
    room = member_room(user, room_id)
    if room["owner_id"] != user["_id"]:
        raise fail(403, "forbidden", "Only the person who created the room can delete it.")
    get_db().messages.delete_many({"room_id": room["_id"]})
    get_db().rooms.delete_one({"_id": room["_id"]})
