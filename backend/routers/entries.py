# routers/entries.py  -  CRUD for logged lines
import re

from fastapi import APIRouter, Depends, Query

from db import get_db
from deps import current_user
from errors import fail
from models import EntryIn, ResultIn
from utils import entry_out, now, oid, units_for

router = APIRouter(tags=["entries"])


def _own_entry(user, entry_id):
    """Load an entry that must belong to the signed-in user."""
    e = get_db().entries.find_one({"_id": oid(entry_id, "entry")})
    if not e:
        raise fail(404, "not_found", "That entry was not found.")
    if e["user_id"] != user["_id"]:
        raise fail(403, "forbidden", "You can only change your own entries.")
    return e


@router.post("/entries", status_code=201)
def create_entry(body: EntryIn, user=Depends(current_user)):
    doc = body.model_dump()
    doc.update({"user_id": user["_id"], "status": "pending", "units": 0.0, "created_at": now(), "settled_at": None})
    doc["_id"] = get_db().entries.insert_one(doc).inserted_id
    return entry_out(doc)


@router.get("/entries")
def list_entries(
    status: str = Query(None, pattern="^(pending|won|lost|push)$"),
    q: str = Query(None, max_length=60),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    user=Depends(current_user),
):
    query = {"user_id": user["_id"]}
    if status:
        query["status"] = status
    if q and q.strip():
        pattern = re.escape(q.strip())
        query["$or"] = [
            {"game": {"$regex": pattern, "$options": "i"}},
            {"pick": {"$regex": pattern, "$options": "i"}},
        ]
    coll = get_db().entries
    total = coll.count_documents(query)
    cursor = coll.find(query).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size)
    return {"items": [entry_out(e) for e in cursor], "total": total, "page": page}


@router.get("/entries/{entry_id}")
def get_entry(entry_id: str, user=Depends(current_user)):
    db = get_db()
    e = db.entries.find_one({"_id": oid(entry_id, "entry")})
    if not e:
        raise fail(404, "not_found", "That entry was not found.")
    if e["user_id"] != user["_id"]:
        # Others may read an entry only if it was shared in a room they belong to.
        my_rooms = [r["_id"] for r in db.rooms.find({"member_ids": user["_id"]}, {"_id": 1})]
        shared = db.messages.find_one({"entry_id": e["_id"], "room_id": {"$in": my_rooms}})
        if not shared:
            raise fail(404, "not_found", "That entry was not found.")
    owner = db.users.find_one({"_id": e["user_id"]}, {"username": 1})
    return entry_out(e, owner=owner["username"] if owner else "deleted user", mine=e["user_id"] == user["_id"])


@router.put("/entries/{entry_id}")
def update_entry(entry_id: str, body: EntryIn, user=Depends(current_user)):
    e = _own_entry(user, entry_id)
    changes = body.model_dump()
    changes["units"] = units_for(e["status"], body.multiplier)
    get_db().entries.update_one({"_id": e["_id"]}, {"$set": changes})
    return entry_out(get_db().entries.find_one({"_id": e["_id"]}), mine=True)


@router.patch("/entries/{entry_id}/result")
def set_result(entry_id: str, body: ResultIn, user=Depends(current_user)):
    e = _own_entry(user, entry_id)
    changes = {
        "status": body.status,
        "units": units_for(body.status, e["multiplier"]),
        "settled_at": None if body.status == "pending" else now(),
    }
    get_db().entries.update_one({"_id": e["_id"]}, {"$set": changes})
    return entry_out(get_db().entries.find_one({"_id": e["_id"]}), mine=True)


@router.delete("/entries/{entry_id}", status_code=204)
def delete_entry(entry_id: str, user=Depends(current_user)):
    e = _own_entry(user, entry_id)
    get_db().entries.delete_one({"_id": e["_id"]})
    # A shared card in chat would now point at nothing, so remove the link (the text stays).
    get_db().messages.update_many({"entry_id": e["_id"]}, {"$set": {"entry_id": None}})
