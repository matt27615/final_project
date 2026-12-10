# routers/odds.py
# Proxy to SharpAPI. The phone never sees the API key: the server decrypts the user's saved key,
# calls SharpAPI, caches the answer for a minute and spaces requests out so the free plan's
# rate limit (about 12 requests/minute) is respected.
import threading
import time

import httpx
from fastapi import APIRouter, Depends, Query

import config
import security
from deps import current_user
from errors import fail

router = APIRouter(prefix="/odds", tags=["odds"])

BOOKS = "draftkings,fanduel"
_cache = {}  # (user_id, route, params) -> (time, payload)
_next_slot = {}  # user_id -> earliest time of the next upstream call
_lock = threading.Lock()


def upstream_get(api_key: str, path: str, params: dict):
    """One GET to SharpAPI. Returns (status_code, json_or_None). Replaced by a fake in tests."""
    try:
        r = httpx.get(
            f"{config.SHARP_BASE}{path}",
            params=params,
            headers={"X-API-Key": api_key, "Accept": "application/json"},
            timeout=30,
        )
    except httpx.HTTPError:
        raise fail(502, "upstream_unavailable", "The odds service could not be reached. Try again soon.")
    data = None
    if r.status_code == 200:
        try:
            data = r.json()
        except ValueError:
            raise fail(502, "upstream_bad_response", "The odds service sent an unreadable answer.")
    return r.status_code, data


def verify_key(api_key: str) -> bool:
    """True if SharpAPI accepts the key; False if it rejects it."""
    status, _ = upstream_get(api_key, "/api/v1/sportsbooks", {})
    if status in (401, 403):
        return False
    if status != 200:
        raise fail(502, "upstream_unavailable", f"The odds service returned an error (HTTP {status}).")
    return True


def _fetch(user: dict, route: str, params: dict):
    if not user.get("sharp_key_enc"):
        raise fail(409, "no_key", "Add your SharpAPI key in Account first.")
    cache_key = (str(user["_id"]), route, tuple(sorted(params.items())))
    hit = _cache.get(cache_key)
    if hit and time.time() - hit[0] < config.ODDS_CACHE_SECONDS:
        return hit[1]

    api_key = security.decrypt_key(user["sharp_key_enc"])
    if not api_key:
        raise fail(409, "no_key", "Your saved key could not be read. Please save it again in Account.")

    # Space this user's upstream calls out (each user has their own SharpAPI quota).
    uid = str(user["_id"])
    with _lock:
        slot = max(time.time(), _next_slot.get(uid, 0))
        _next_slot[uid] = slot + config.ODDS_GAP_SECONDS
    wait = slot - time.time()
    if wait > 0:
        time.sleep(wait)

    status, data = upstream_get(api_key, "/api/v1/odds", params)
    if status in (401, 403):
        raise fail(424, "key_rejected", "SharpAPI rejected your saved key. Save it again in Account.")
    if status == 429:
        raise fail(429, "rate_limited", "Rate limit reached (free plan: 12 requests per minute). Wait a minute.")
    if status != 200:
        raise fail(502, "upstream_unavailable", f"The odds service returned an error (HTTP {status}).")
    if len(_cache) > 500:
        _cache.clear()
    _cache[cache_key] = (time.time(), data)
    return data


@router.get("/events")
def events(user=Depends(current_user)):
    """Tonight's NBA games (used by the Props tab)."""
    return _fetch(user, "events", {"league": "nba", "market": "moneyline", "sportsbook": "draftkings", "limit": 100})


@router.get("/games")
def games(offset: int = Query(0, ge=0, le=400), user=Depends(current_user)):
    """Main pre-game spread, total and moneyline from DraftKings and FanDuel (used by Lines)."""
    return _fetch(
        user,
        "games",
        {
            "league": "nba",
            "market": "moneyline,point_spread,total_points",
            "sportsbook": BOOKS,
            "is_main_line": "true",
            "is_live": "false",
            "limit": 200,
            "offset": offset,
        },
    )


@router.get("/props")
def props(
    event_id: str = Query(..., pattern=r"^[\w\-:.]{1,100}$"),
    market: str = Query(..., pattern=r"^player_(points|rebounds|assists)$"),
    offset: int = Query(0, ge=0, le=800),
    user=Depends(current_user),
):
    """Player lines (main and alternate) for one game and one stat."""
    return _fetch(
        user,
        "props",
        {"league": "nba", "market": market, "event_id": event_id, "sportsbook": BOOKS, "limit": 200, "offset": offset},
    )
