from datetime import datetime, timedelta, timezone
import hashlib, hmac, os
from fastapi import Depends, HTTPException, Query
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlmodel import Session
from .config import settings
from .db import get_session
from .models import User

oauth2 = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def hash_pw(p: str) -> str:
    salt = os.urandom(16)
    h = hashlib.scrypt(p.encode(), salt=salt, n=2**14, r=8, p=1)
    return salt.hex() + "$" + h.hex()


def check_pw(p: str, stored: str) -> bool:
    salt, h = stored.split("$")
    c = hashlib.scrypt(p.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1)
    return hmac.compare_digest(c.hex(), h)


def make_token(uid: int) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=settings.token_days)
    return jwt.encode({"sub": str(uid), "exp": exp}, settings.secret_key, "HS256")


def current_user(token: str | None = Depends(oauth2),
                 t: str | None = Query(None),  # ?t=token for <audio>/<img>/<iframe> src
                 s: Session = Depends(get_session)) -> User:
    tok = token or t
    if not tok:
        raise HTTPException(401, "Not authenticated")
    try:
        uid = int(jwt.decode(tok, settings.secret_key, ["HS256"])["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(401, "Invalid token")
    u = s.get(User, uid)
    if not u:
        raise HTTPException(401, "User not found")
    return u
