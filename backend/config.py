# config.py
# All settings come from environment variables so no secret ever lives in the code.
import os

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "linecompare")

# SharpAPI (the odds provider). Each user supplies their own key; the server only proxies.
SHARP_BASE = os.getenv("SHARP_BASE", "https://api.sharpapi.io")
ODDS_CACHE_SECONDS = int(os.getenv("ODDS_CACHE_SECONDS", "60"))
ODDS_GAP_SECONDS = float(os.getenv("ODDS_GAP_SECONDS", "5.2"))  # free plan: ~12 requests/minute

TOKEN_DAYS = int(os.getenv("TOKEN_DAYS", "7"))
# A user needs this many settled entries to appear on the leaderboard.
LEADERBOARD_MIN = int(os.getenv("LEADERBOARD_MIN", "5"))
