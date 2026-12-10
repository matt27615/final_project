# routers/leaderboard.py  -  ranking by unit profit (aggregation) and a user's shared entries
from datetime import timedelta

from fastapi import APIRouter, Depends, Query

import config
from db import get_db
from deps import current_user
from errors import fail
from utils import entry_out, now, oid

router = APIRouter(tags=["leaderboard"])


def compute_board(db, range_name: str):
    """Rank public users by unit profit over settled entries (pushes count as 0 units)."""
    match = {"status": {"$in": ["won", "lost", "push"]}}
    if range_name in ("week", "month"):
        match["settled_at"] = {"$gte": now() - timedelta(days=7 if range_name == "week" else 30)}
    grouped = db.entries.aggregate(
        [
            {"$match": match},
            {"$group": {"_id": {"u": "$user_id", "s": "$status"}, "n": {"$sum": 1}, "units": {"$sum": "$units"}}},
        ]
    )
    stats = {}
    for g in grouped:
        s = stats.setdefault(g["_id"]["u"], {"won": 0, "lost": 0, "push": 0, "units": 0.0})
        s[g["_id"]["s"]] = g["n"]
        s["units"] += g["units"]

    users = {u["_id"]: u for u in db.users.find({"_id": {"$in": list(stats)}, "is_public": True})}
    rows = []
    for uid, s in stats.items():
        settled = s["won"] + s["lost"] + s["push"]
        if uid not in users or settled < config.LEADERBOARD_MIN:
            continue
        decided = s["won"] + s["lost"]
        rows.append(
            {
                "user_id": str(uid),
                "username": users[uid]["username"],
                "units": round(s["units"], 2),
                "won": s["won"],
                "lost": s["lost"],
                "push": s["push"],
                "settled": settled,
                "win_rate": round(s["won"] / decided, 3) if decided else 0.0,
            }
        )
    rows.sort(key=lambda r: (-r["units"], -r["win_rate"], r["username"]))
    for i, r in enumerate(rows, start=1):
        r["rank"] = i
    return rows


@router.get("/leaderboard")
def leaderboard(range: str = Query("all", pattern="^(week|month|all)$"), user=Depends(current_user)):
    return {"range": range, "min_settled": config.LEADERBOARD_MIN, "rows": compute_board(get_db(), range)}


@router.get("/users/{user_id}/entries")
def user_entries(user_id: str, user=Depends(current_user)):
    db = get_db()
    target = db.users.find_one({"_id": oid(user_id, "user")})
    if not target or not (target.get("is_public") or target["_id"] == user["_id"]):
        raise fail(404, "not_found", "That user has no shared entries.")
    rows = db.entries.find({"user_id": target["_id"]}).sort("created_at", -1).limit(100)
    return {"username": target["username"], "items": [entry_out(e) for e in rows]}
