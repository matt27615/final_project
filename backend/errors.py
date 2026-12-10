# errors.py
# Every error the API sends has the same shape:  {"detail": {"code": "...", "message": "..."}}
from fastapi import HTTPException


def fail(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"code": code, "message": message})
