from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlmodel import Session, select
from ..auth import hash_pw, check_pw, make_token, current_user
from ..db import get_session
from ..models import User

router = APIRouter()


class RegisterIn(BaseModel):
    email: str
    name: str
    password: str


def touch_streak(u: User, s: Session):
    today = date.today()
    if u.last_active != today:
        u.streak = u.streak + 1 if u.last_active == today - timedelta(days=1) else 1
        u.last_active = today
        s.add(u); s.commit()


def out(u: User):
    return {"id": u.id, "email": u.email, "name": u.name, "streak": u.streak, "daily_new": u.daily_new or 20}


@router.post("/register")
def register(d: RegisterIn, s: Session = Depends(get_session)):
    email = d.email.strip().lower()
    if "@" not in email or len(d.password) < 6:
        raise HTTPException(400, "ایمیل نامعتبر یا رمز کوتاه‌تر از ۶ کاراکتر")
    if s.exec(select(User).where(User.email == email)).first():
        raise HTTPException(400, "این ایمیل قبلا ثبت شده")
    u = User(email=email, name=d.name.strip() or email.split("@")[0], password_hash=hash_pw(d.password))
    s.add(u); s.commit(); s.refresh(u)
    touch_streak(u, s)
    from .leitner import ensure_default_box
    ensure_default_box(s, u)
    return {"token": make_token(u.id), "user": out(u)}


@router.post("/login")
def login(f: OAuth2PasswordRequestForm = Depends(), s: Session = Depends(get_session)):
    u = s.exec(select(User).where(User.email == f.username.strip().lower())).first()
    if not u or not check_pw(f.password, u.password_hash):
        raise HTTPException(400, "ایمیل یا رمز اشتباه است")
    touch_streak(u, s)
    return {"access_token": make_token(u.id), "token_type": "bearer", "user": out(u)}


@router.get("/me")
def me(u: User = Depends(current_user), s: Session = Depends(get_session)):
    touch_streak(u, s)
    return out(u)


class SettingsIn(BaseModel):
    daily_new: int


@router.put("/settings")
def save_settings(d: SettingsIn, u: User = Depends(current_user), s: Session = Depends(get_session)):
    u.daily_new = max(0, min(500, d.daily_new))
    s.add(u); s.commit()
    return out(u)
