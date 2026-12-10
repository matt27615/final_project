# main.py
# LineCompare API (FastAPI). Run locally with:  uvicorn main:app --reload --host 0.0.0.0
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import db
import security
from routers import auth, entries, leaderboard, me, messages, odds, rooms

log = logging.getLogger("linecompare")

@asynccontextmanager
async def lifespan(app):
    security.check_config()  # refuse to start with missing secrets
    try:
        db.ensure_indexes()
    except Exception as exc:  # the database may still be waking up; routes will retry
        log.warning("Could not create indexes yet: %s", exc)
    yield


app = FastAPI(title="LineCompare API", version="1.0.0", lifespan=lifespan)

# The mobile app sends a bearer token (no cookies), so any origin may call the API.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    field = ".".join(str(p) for p in first["loc"] if p not in ("body", "query", "path"))
    message = first["msg"].replace("Value error, ", "")
    return JSONResponse(
        status_code=422,
        content={"detail": {"code": "validation", "message": f"{field}: {message}" if field else message}},
    )


@app.get("/")
def root():
    return {"name": "LineCompare API", "status": "ok"}


@app.get("/health")
def health():
    return {"status": "ok"}


for module in (auth, me, odds, entries, leaderboard, rooms, messages):
    app.include_router(module.router)
