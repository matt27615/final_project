import db
from routers import odds
from tests.conftest import make_user

ENTRY = {"kind": "game", "game": "PHI @ DET", "market": "spread", "pick": "DET -1.5", "line": -1.5, "multiplier": 1.93, "stake": 5}


def test_register_login_and_errors(client):
    h, user = make_user(client, "matt")
    assert client.get("/me", headers=h).json()["username"] == "matt"
    # duplicate username / email, bad input, wrong password, no token
    assert client.post("/auth/register", json={"username": "MATT", "email": "x@example.com", "password": "password123"}).status_code == 409
    assert client.post("/auth/register", json={"username": "other", "email": "matt@example.com", "password": "password123"}).status_code == 409
    bad = client.post("/auth/register", json={"username": "a!", "email": "nope", "password": "short"})
    assert bad.status_code == 422 and bad.json()["detail"]["code"] == "validation"
    assert client.post("/auth/login", json={"email": "matt@example.com", "password": "wrongpass1"}).status_code == 401
    ok = client.post("/auth/login", json={"email": "MATT@example.com", "password": "password123"})
    assert ok.status_code == 200 and ok.json()["token"]
    assert client.get("/me").status_code == 401
    # password is stored hashed and never returned
    stored = db.get_db().users.find_one({"username": "matt"})
    assert stored["password_hash"] != "password123" and "password" not in str(user)


def test_api_key_is_encrypted_and_never_returned(client, monkeypatch):
    h, _ = make_user(client, "matt")
    monkeypatch.setattr(odds, "upstream_get", lambda key, path, params: (200, {"data": []}))
    r = client.put("/me/api-key", headers=h, json={"api_key": "sk_live_abcdef123456"})
    assert r.status_code == 200
    body = r.json()
    assert body["has_key"] and body["key_last4"] == "3456" and "sk_live" not in str(body)
    raw = db.get_db().users.find_one({"username": "matt"})
    assert "abcdef123456" not in raw["sharp_key_enc"] and raw["sharp_key_enc"].startswith("gAAAA")
    assert "sk_live" not in client.get("/me", headers=h).text
    # a rejected key is not saved
    monkeypatch.setattr(odds, "upstream_get", lambda key, path, params: (403, None))
    assert client.put("/me/api-key", headers=h, json={"api_key": "bad_key_12345"}).status_code == 400
    # removing the key
    assert client.delete("/me/api-key", headers=h).json()["has_key"] is False


def test_odds_proxy(client, monkeypatch):
    h, _ = make_user(client, "matt")
    assert client.get("/odds/games", headers=h).json()["detail"]["code"] == "no_key"
    seen = []

    def fake(key, path, params):
        seen.append((key, params))
        return 200, {"data": [{"event_id": "e1"}]}

    monkeypatch.setattr(odds, "upstream_get", fake)
    client.put("/me/api-key", headers=h, json={"api_key": "sk_live_abcdef123456"})
    seen.clear()
    r = client.get("/odds/props?event_id=e1&market=player_points", headers=h)
    assert r.json()["data"][0]["event_id"] == "e1"
    assert seen[0][0] == "sk_live_abcdef123456" and seen[0][1]["event_id"] == "e1"
    client.get("/odds/props?event_id=e1&market=player_points", headers=h)
    assert len(seen) == 1  # second answer came from the cache
    assert client.get("/odds/props?event_id=e1&market=bad", headers=h).status_code == 422
    monkeypatch.setattr(odds, "upstream_get", lambda k, p, q: (403, None))
    odds._cache.clear()
    assert client.get("/odds/games", headers=h).json()["detail"]["code"] == "key_rejected"


def test_entries_crud_and_ownership(client):
    h, _ = make_user(client, "matt")
    h2, _ = make_user(client, "jake")
    created = client.post("/entries", headers=h, json=ENTRY)
    assert created.status_code == 201 and created.json()["status"] == "pending"
    eid = created.json()["id"]
    assert client.post("/entries", headers=h, json={**ENTRY, "multiplier": 0.9}).status_code == 422
    listing = client.get("/entries", headers=h).json()
    assert listing["total"] == 1 and listing["items"][0]["id"] == eid
    assert client.get("/entries?q=det", headers=h).json()["total"] == 1
    assert client.get("/entries?q=zzz", headers=h).json()["total"] == 0
    # update
    up = client.put(f"/entries/{eid}", headers=h, json={**ENTRY, "pick": "PHI +1.5", "multiplier": 2.0})
    assert up.json()["pick"] == "PHI +1.5"
    # settle and units
    assert client.patch(f"/entries/{eid}/result", headers=h, json={"status": "won"}).json()["units"] == 1.0
    assert client.get("/entries?status=won", headers=h).json()["total"] == 1
    assert client.get("/entries?status=lost", headers=h).json()["total"] == 0
    assert client.put(f"/entries/{eid}", headers=h, json={**ENTRY, "multiplier": 1.5}).json()["units"] == 0.5
    assert client.patch(f"/entries/{eid}/result", headers=h, json={"status": "lost"}).json()["units"] == -1.0
    # another user cannot see or change it
    assert client.get(f"/entries/{eid}", headers=h2).status_code == 404
    assert client.put(f"/entries/{eid}", headers=h2, json=ENTRY).status_code in (403, 404)
    assert client.delete(f"/entries/{eid}", headers=h2).status_code == 403
    # delete
    assert client.delete(f"/entries/{eid}", headers=h).status_code == 204
    assert client.get(f"/entries/{eid}", headers=h).status_code == 404
    assert client.get("/entries/not-an-id", headers=h).status_code == 404


def _settle(client, h, status, mult=2.0):
    e = client.post("/entries", headers=h, json={**ENTRY, "multiplier": mult}).json()
    client.patch(f"/entries/{e['id']}/result", headers=h, json={"status": status})
    return e["id"]


def test_leaderboard_and_summary(client):
    h1, u1 = make_user(client, "matt")
    h2, u2 = make_user(client, "jake")
    h3, u3 = make_user(client, "hidden")
    for h, results in ((h1, ["won", "lost", "won"]), (h2, ["won", "won"]), (h3, ["won", "won", "won"])):
        for r in results:
            _settle(client, h, r)
    for h in (h1, h2):
        client.patch("/me", headers=h, json={"is_public": True})
    board = client.get("/leaderboard?range=all", headers=h1).json()["rows"]
    names = [r["username"] for r in board]
    assert names == ["jake", "matt"]  # jake +2.0, matt +1.0, hidden is not public
    assert board[0]["rank"] == 1 and board[1]["win_rate"] == 0.667
    assert client.get("/leaderboard?range=week", headers=h1).status_code == 200
    assert client.get("/leaderboard?range=year", headers=h1).status_code == 422
    s = client.get("/me/summary", headers=h1).json()
    assert (s["won"], s["lost"], s["units"], s["rank"]) == (2, 1, 1.0, 2)
    # public user's entries are visible to others, private ones are not
    assert client.get(f"/users/{u1['id']}/entries", headers=h2).status_code == 200
    assert client.get(f"/users/{u3['id']}/entries", headers=h2).status_code == 404


def test_rooms_chat_and_shared_entries(client):
    h1, _ = make_user(client, "matt")
    h2, _ = make_user(client, "jake")
    h3, _ = make_user(client, "outsider")
    room = client.post("/rooms", headers=h1, json={"name": "NBA Friends"}).json()
    rid, code = room["id"], room["invite_code"]
    assert room["is_owner"] and len(code) == 6
    assert client.get(f"/rooms/{rid}/messages", headers=h2).status_code == 404  # not a member yet
    assert client.post("/rooms/join", headers=h2, json={"invite_code": "NOPE00"}).status_code == 404
    assert client.post("/rooms/join", headers=h2, json={"invite_code": code.lower()}).json()["member_count"] == 2
    entry = client.post("/entries", headers=h1, json=ENTRY).json()
    m = client.post(f"/rooms/{rid}/messages", headers=h1, json={"text": "Logged it", "entry_id": entry["id"]})
    assert m.status_code == 201 and m.json()["entry"]["pick"] == "DET -1.5"
    # members can read the shared entry, outsiders cannot; you cannot share someone else's entry
    assert client.get(f"/entries/{entry['id']}", headers=h2).json()["owner"] == "matt"
    assert client.get(f"/entries/{entry['id']}", headers=h3).status_code == 404
    assert client.post(f"/rooms/{rid}/messages", headers=h2, json={"text": "mine now", "entry_id": entry["id"]}).status_code == 404
    mine = client.get(f"/rooms/{rid}/messages", headers=h2).json()
    assert len(mine) == 1 and mine[0]["mine"] is False
    reply = client.post(f"/rooms/{rid}/messages", headers=h2, json={"text": "I like it"}).json()
    # edit and delete only your own message
    assert client.put(f"/messages/{reply['id']}", headers=h1, json={"text": "hack"}).status_code == 403
    edited = client.put(f"/messages/{reply['id']}", headers=h2, json={"text": "I like it a lot"}).json()
    assert edited["text"] == "I like it a lot" and edited["edited_at"]
    assert client.delete(f"/messages/{reply['id']}", headers=h1).status_code == 403
    assert client.delete(f"/messages/{reply['id']}", headers=h2).status_code == 204
    # newer-than cursor
    stamp = m.json()["created_at"]
    assert client.get(f"/rooms/{rid}/messages?after={stamp}", headers=h1).json() == []
    # room list, leave, owner rules
    assert client.get("/rooms", headers=h2).json()[0]["last_message"]["text"] == "Logged it"
    assert client.delete(f"/rooms/{rid}/members/me", headers=h1).json()["detail"]["code"] == "owner_cannot_leave"
    assert client.delete(f"/rooms/{rid}", headers=h2).status_code == 403
    assert client.delete(f"/rooms/{rid}/members/me", headers=h2).status_code == 204
    assert client.get("/rooms", headers=h2).json() == []
    # deleting an entry unlinks the shared card but keeps the message
    client.delete(f"/entries/{entry['id']}", headers=h1)
    assert client.get(f"/rooms/{rid}/messages", headers=h1).json()[0]["entry"] is None
    assert client.delete(f"/rooms/{rid}", headers=h1).status_code == 204
    assert client.get("/rooms", headers=h1).json() == []


def test_delete_account_cascade(client):
    h1, u1 = make_user(client, "matt")
    h2, _ = make_user(client, "jake")
    room = client.post("/rooms", headers=h1, json={"name": "Mine"}).json()
    client.post("/rooms/join", headers=h2, json={"invite_code": room["invite_code"]})
    client.post("/entries", headers=h1, json=ENTRY)
    client.post(f"/rooms/{room['id']}/messages", headers=h1, json={"text": "hi"})
    assert client.delete("/me", headers=h1).status_code == 204
    d = db.get_db()
    assert d.users.count_documents({"username": "matt"}) == 0
    assert d.entries.count_documents({}) == 0 and d.rooms.count_documents({}) == 0 and d.messages.count_documents({}) == 0
    assert client.get("/me", headers=h1).status_code == 401
