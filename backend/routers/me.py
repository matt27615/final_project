# routers/me.py  -  the signed-in user: profile, summary, API key, delete account
from fastapi import APIRouter, Depends

import security
from db import get_db
from deps import current_user
from errors import fail
from models import ApiKeyIn, ProfilePatch
from routers import odds
from routers.leaderboard import compute_board
from utils import user_out

router = APIRouter(prefix="/me", tags=["me"])


@router.get("")
def get_me(user=Depends(current_user)):
    return user_out(user)


@router.patch("")
def patch_me(body: ProfilePatch, user=Depends(current_user)):
    changes = {}
    if body.is_public is not None:
        changes["is_public"] = body.is_public
    if changes:
        get_db().users.update_one({"_id": user["_id"]}, {"$set": changes})
        user = get_db().users.find_one({"_id": user["_id"]})
    return user_out(user)


@router.get("/summary")
def summary(user=Depends(current_user)):
    db = get_db()
    rows = db.entries.aggregate(
        [{"$match": {"user_id": user["_id"]}}, {"$group": {"_id": "$status", "n": {"$sum": 1}, "units": {"$sum": "$units"}}}]
    )
    counts = {"pending": 0, "won": 0, "lost": 0, "push": 0}
    units = 0.0
    for r in rows:
        counts[r["_id"]] = r["n"]
        units += r["units"]
    rank = None
    for row in compute_board(db, "all"):
        if row["user_id"] == str(user["_id"]):
            rank = row["rank"]
    return {
        "won": counts["won"],
        "lost": counts["lost"],
        "push": counts["push"],
        "pending": counts["pending"],
        "units": round(units, 2),
        "rank": rank,
    }


@router.put("/api-key")
def save_key(body: ApiKeyIn, user=Depends(current_user)):
    key = body.api_key.strip()
    if not odds.verify_key(key):
        raise fail(400, "key_rejected", "SharpAPI rejected that key. Check that you copied all of it.")
    get_db().users.update_one(
        {"_id": user["_id"]},
        {"$set": {"sharp_key_enc": security.encrypt_key(key), "sharp_key_last4": key[-4:]}},
    )
    return user_out(get_db().users.find_one({"_id": user["_id"]}))


@router.delete("/api-key")
def delete_key(user=Depends(current_user)):
    get_db().users.update_one({"_id": user["_id"]}, {"$set": {"sharp_key_enc": None, "sharp_key_last4": None}})
    return user_out(get_db().users.find_one({"_id": user["_id"]}))


@router.delete("", status_code=204)
def delete_account(user=Depends(current_user)):
    """Delete the account and everything it owns."""
    db = get_db()
    uid = user["_id"]
    owned = [r["_id"] for r in db.rooms.find({"owner_id": uid}, {"_id": 1})]
    if owned:
        db.messages.delete_many({"room_id": {"$in": owned}})
        db.rooms.delete_many({"_id": {"$in": owned}})
    db.rooms.update_many({"member_ids": uid}, {"$pull": {"member_ids": uid}})
    db.messages.delete_many({"user_id": uid})
    db.entries.delete_many({"user_id": uid})
    db.users.delete_one({"_id": uid})
