# LineCompare API (FastAPI + MongoDB Atlas)

Backend for the LineCompare mobile app: accounts, encrypted SharpAPI key storage, CRUD for logged
lines, a leaderboard and chat rooms.

## What it does

| Area | Endpoints |
|---|---|
| Accounts | `POST /auth/register`, `POST /auth/login`, `GET/PATCH/DELETE /me`, `GET /me/summary` |
| API key | `PUT /me/api-key` (verified with SharpAPI, then encrypted), `DELETE /me/api-key` |
| Odds proxy | `GET /odds/events`, `GET /odds/games`, `GET /odds/props` |
| Entries (CRUD) | `POST/GET /entries`, `GET/PUT/DELETE /entries/{id}`, `PATCH /entries/{id}/result` |
| Leaderboard | `GET /leaderboard?range=week\|month\|all`, `GET /users/{id}/entries` |
| Rooms | `GET/POST /rooms`, `POST /rooms/join`, `GET/DELETE /rooms/{id}`, `DELETE /rooms/{id}/members/me` |
| Chat | `GET/POST /rooms/{id}/messages`, `PUT/DELETE /messages/{id}` |

Interactive docs are served at `/docs` once the server is running.

### Security notes
* Passwords are hashed with **bcrypt**; sessions are **JWT** bearer tokens (7 days).
* The SharpAPI key is encrypted with **Fernet** (AES + HMAC) before it is stored. The encryption key
  (`FERNET_KEY`) exists only as an environment variable, so a database leak alone does not reveal any
  keys. The API never returns the key (only the last 4 characters).
* Users can only read or change their own entries and messages. An entry is readable by others only
  while it is shared in a room they belong to.
* Login is throttled (8 failed attempts / 10 minutes per email and address).

## 1. MongoDB Atlas (free)
1. Create a free **M0** cluster at <https://cloud.mongodb.com>.
2. *Database Access* -> add a database user (username + password).
3. *Network Access* -> add `0.0.0.0/0` (Render's free plan has no fixed IP address).
4. *Connect* -> *Drivers* -> copy the connection string
   (`mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`).

## 2. Secrets
Generate the two secrets once and keep them somewhere safe:

```
python -c "import secrets; print(secrets.token_urlsafe(48))"
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```
The first is `JWT_SECRET`, the second is `FERNET_KEY`. **If you lose or change `FERNET_KEY`, saved
API keys become unreadable** and users must save their key again.

## 3. Run it on your computer
```
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt

# Windows PowerShell:
$env:MONGODB_URI="mongodb+srv://..."
$env:JWT_SECRET="..."
$env:FERNET_KEY="..."
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
Open <http://localhost:8000/docs>. To test from your phone, set `API_URL` in `LineCompare/config.js`
to `http://YOUR-PC-IP:8000` (run `ipconfig` to find the IP; phone and PC on the same Wi-Fi).

## 4. Deploy on Render (free)
1. Push this project to a GitHub repository.
2. Render dashboard -> *New* -> *Web Service* (or *Blueprint*, which reads `render.yaml` (in the Final folder)).
3. Settings if you create it by hand: **Root directory** `backend`, **Build command**
   `pip install -r requirements.txt`, **Start command** `uvicorn main:app --host 0.0.0.0 --port $PORT`,
   **Health check path** `/health`.
4. Add the environment variables `MONGODB_URI`, `JWT_SECRET`, `FERNET_KEY`.
5. When it is live, put the URL (for example `https://linecompare-api.onrender.com`) in
   `LineCompare/config.js` as `API_URL`.

The free plan sleeps after about 15 minutes without traffic, so the first request afterwards can take
up to a minute (the app shows a friendly timeout message).

### Optional settings
`DB_NAME` (default `linecompare`), `LEADERBOARD_MIN` (settled entries needed to be ranked, default 5),
`ODDS_CACHE_SECONDS` (default 60), `ODDS_GAP_SECONDS` (default 5.2), `TOKEN_DAYS` (default 7).

## 5. Tests
```
pip install -r requirements-dev.txt
python -m pytest
```
The tests use an in-memory database (mongomock) and a fake SharpAPI, so they need no network.
