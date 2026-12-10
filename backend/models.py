# models.py
# Request bodies. Pydantic checks every field before any route code runs.
import re
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,20}$")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class RegisterIn(BaseModel):
    username: str
    email: str = Field(max_length=120)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("username")
    @classmethod
    def _username(cls, v):
        if not USERNAME_RE.match(v):
            raise ValueError("username must be 3-20 letters, numbers or underscores")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("email address does not look valid")
        return v


class LoginIn(BaseModel):
    email: str = Field(max_length=120)
    password: str = Field(max_length=72)


class ProfilePatch(BaseModel):
    is_public: Optional[bool] = None


class ApiKeyIn(BaseModel):
    api_key: str = Field(min_length=8, max_length=200)


class EntryIn(BaseModel):
    kind: Literal["game", "prop"] = "game"
    game: str = Field(min_length=3, max_length=80)
    market: str = Field(min_length=2, max_length=30)
    pick: str = Field(min_length=2, max_length=120)
    line: Optional[float] = None
    multiplier: float = Field(gt=1, le=100)
    stake: Optional[float] = Field(default=None, gt=0, le=1000)
    fair_prob: Optional[float] = Field(default=None, ge=0, le=1)
    value_pct: Optional[float] = Field(default=None, ge=-100, le=1000)
    notes: str = Field(default="", max_length=500)


class ResultIn(BaseModel):
    status: Literal["pending", "won", "lost", "push"]


class RoomIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)


class JoinIn(BaseModel):
    invite_code: str = Field(min_length=4, max_length=12)


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    entry_id: Optional[str] = None


class MessageEdit(BaseModel):
    text: str = Field(min_length=1, max_length=500)
