import json
from sqlalchemy import case
import random
from pathlib import Path
from datetime import date, timedelta, datetime, timezone
from io import BytesIO
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlmodel import Session, select
from openpyxl import Workbook
from ..auth import current_user
from ..db import get_session
from ..importer import parse_file
from ..models import Box, Card, User
from .auth_router import touch_streak

router = APIRouter()
# Box levels 1..5 -> days until next review (matches Testinno: 1,2,4,8,16)
INTERVALS = {1: 1, 2: 2, 3: 4, 4: 8, 5: 16}
TAGS = {"", "red", "orange", "yellow", "green", "blue", "purple"}
MAX_IMPORT = 5000


class BoxIn(BaseModel):
    name: str


class CardIn(BaseModel):
    word: str
    meaning: str = ""
    note: str = ""
    article: str = ""
    pron: str = ""
    example: str = ""
    example_fa: str = ""


class CardPatch(BaseModel):
    word: Optional[str] = None
    meaning: Optional[str] = None
    note: Optional[str] = None
    article: Optional[str] = None
    pron: Optional[str] = None
    example: Optional[str] = None
    example_fa: Optional[str] = None
    user_note: Optional[str] = None
    tag: Optional[str] = None


class AnswerIn(BaseModel):
    known: bool


def own_box(bid: int, u: User, s: Session) -> Box:
    b = s.get(Box, bid)
    if not b or b.user_id != u.id:
        raise HTTPException(404, "جعبه پیدا نشد")
    return b


def own_card(cid: int, u: User, s: Session) -> Card:
    c = s.get(Card, cid)
    if not c or c.user_id != u.id:
        raise HTTPException(404, "کارت پیدا نشد")
    return c


def new_allowance(u: User, bid: int, s: Session) -> int:
    """How many NEW (never reviewed) cards may still be introduced today in this box."""
    done = s.exec(select(func.count()).select_from(Card).where(Card.box_id == bid, Card.introduced == date.today())).one()
    return max(0, (u.daily_new if u.daily_new is not None else 20) - done)


def box_stats(b: Box, s: Session, u: User | None = None):
    today = date.today()
    rows = s.exec(select(Card.level, func.count(), func.sum(case((Card.due <= today, 1), else_=0)))
                  .where(Card.box_id == b.id, Card.kind == "word").group_by(Card.level)).all()
    levels = {i: {"count": 0, "due": 0} for i in range(1, 6)}
    for lv, n, d in rows:
        levels[lv] = {"count": n, "due": int(d or 0)}
    # per-level due (new words are capped by the daily setting below)
    due = sum(v["due"] for v in levels.values())
    if u is not None:
        new_due = s.exec(select(func.count()).select_from(Card).where(Card.box_id == b.id, Card.kind == "word",
                                                    Card.reviews == 0, Card.due <= today)).one()
        due = due - new_due + min(new_due, new_allowance(u, b.id, s))
    due = max(0, due)
    return {"id": b.id, "name": b.name, "total": sum(v["count"] for v in levels.values()),
            "due": due, "levels": levels}


@router.get("/boxes")
def list_boxes(u: User = Depends(current_user), s: Session = Depends(get_session)):
    have = {b.name for b in s.exec(select(Box).where(Box.user_id == u.id))}
    for lv in DECKS:  # auto-provision A1/A2 boxes for any user missing them
        if DECKS[lv][0] not in have:
            make_deck_box(s, u, lv)
    return [box_stats(b, s, u) for b in s.exec(select(Box).where(Box.user_id == u.id).order_by(Box.id))]


@router.post("/boxes")
def create_box(d: BoxIn, u: User = Depends(current_user), s: Session = Depends(get_session)):
    if not d.name.strip():
        raise HTTPException(400, "نام جعبه لازم است")
    b = Box(user_id=u.id, name=d.name.strip()); s.add(b); s.commit(); s.refresh(b)
    return box_stats(b, s, u)


@router.patch("/boxes/{bid}")
def rename_box(bid: int, d: BoxIn, u: User = Depends(current_user), s: Session = Depends(get_session)):
    b = own_box(bid, u, s); b.name = d.name.strip() or b.name; s.add(b); s.commit()
    return box_stats(b, s, u)


@router.delete("/boxes/{bid}")
def delete_box(bid: int, u: User = Depends(current_user), s: Session = Depends(get_session)):
    b = own_box(bid, u, s)
    for c in s.exec(select(Card).where(Card.box_id == bid)):
        s.delete(c)
    s.delete(b); s.commit()
    return {"ok": True}


def _add(s, u, bid, word, meaning="", note="", **x) -> bool:
    word = word.strip()
    if not word:
        return False
    kind = x.pop("type", "word")
    last = s.exec(select(func.max(Card.pos)).where(Card.box_id == bid)).one() or 0
    if kind == "header":  # topic divider: unique placeholder word, title in meaning
        s.add(Card(box_id=bid, user_id=u.id, word=f"#{last + 1}", meaning=word, kind="header", pos=last + 1))
        return True
    exists = s.exec(select(Card.id).where(Card.box_id == bid, func.lower(Card.word) == word.lower())).first()
    if exists:
        return False
    art = x.get("article", "").strip().lower()
    s.add(Card(box_id=bid, user_id=u.id, word=word, meaning=meaning.strip(), note=note.strip(), pos=last + 1,
               article=art, pron=x.get("pron", "").strip(), example=x.get("example", "").strip(),
               example_fa=x.get("example_fa", "").strip()))
    return True


DATA = Path(__file__).resolve().parent.parent / "data"
DECKS = {"a1": ("A1 – لغات پایه (دهخدا)", DATA / "a1_vocab.json"),
         "a2": ("A2 – لغات سطح ۲ (دهخدا)", DATA / "a2_vocab.json")}
A1_FILE = DECKS["a1"][1]


def seed_deck(s, u, bid, level="a1") -> int:
    n = 0
    for r in json.loads(DECKS[level][1].read_text(encoding="utf-8")):
        n += _add(s, u, bid, r["word"], r.get("meaning", ""), r.get("note", ""), **{k: r.get(k, "") for k in
                  ("type", "article", "pron", "example", "example_fa")})
        s.flush()
    return n


seed_a1 = lambda s, u, bid: seed_deck(s, u, bid, "a1")


def make_deck_box(s, u, level):
    b = Box(user_id=u.id, name=DECKS[level][0]); s.add(b); s.commit(); s.refresh(b)
    seed_deck(s, u, b.id, level); s.commit()
    return b


def ensure_default_box(s, u):
    """Called at registration: every new user gets the A1 and A2 decks."""
    for lv in DECKS:
        make_deck_box(s, u, lv)


@router.post("/decks/{level}")
def add_deck(level: str, u: User = Depends(current_user), s: Session = Depends(get_session)):
    if level not in DECKS:
        raise HTTPException(404, "سطح نامعتبر")
    return box_stats(make_deck_box(s, u, level), s, u)


@router.post("/boxes/{bid}/import-a1")
def import_a1(bid: int, u: User = Depends(current_user), s: Session = Depends(get_session)):
    own_box(bid, u, s)
    n = seed_a1(s, u, bid); s.commit()
    return {"added": n}


@router.get("/boxes/{bid}/quiz")
def quiz(bid: int, n: int = 10, u: User = Depends(current_user), s: Session = Depends(get_session)):
    """Random 4-option multiple-choice: German word -> Persian meaning. Practice only."""
    own_box(bid, u, s)
    cards = s.exec(select(Card).where(Card.box_id == bid, Card.kind == "word", Card.meaning != "")).all()
    if len(cards) < 4:
        raise HTTPException(400, "برای آزمون حداقل ۴ لغت با معنی لازم است")
    out = []
    for c in random.sample(cards, min(max(n, 1), 50, len(cards))):
        pool = list({x.meaning for x in cards if x.meaning != c.meaning})
        opts = random.sample(pool, 3) + [c.meaning]
        random.shuffle(opts)
        out.append({"card": c, "options": opts, "answer": opts.index(c.meaning)})
    return out


@router.get("/a1.xlsx")
def a1_xlsx():
    return Response(A1_FILE.with_suffix(".xlsx").read_bytes(),
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": "attachment; filename=a1_vocab.xlsx"})


@router.post("/boxes/{bid}/cards")
def add_card(bid: int, d: CardIn, u: User = Depends(current_user), s: Session = Depends(get_session)):
    own_box(bid, u, s)
    if not _add(s, u, bid, d.word, d.meaning, d.note, article=d.article, pron=d.pron,
                example=d.example, example_fa=d.example_fa):
        raise HTTPException(400, "لغت خالی است یا قبلاً در این جعبه وجود دارد")
    s.commit()
    return {"ok": True}


@router.post("/boxes/{bid}/import")
async def import_cards(bid: int, file: UploadFile = File(...), u: User = Depends(current_user),
                       s: Session = Depends(get_session)):
    own_box(bid, u, s)
    try:
        rows = parse_file(file.filename or "", await file.read())
    except Exception as e:
        raise HTTPException(400, f"فایل قابل خواندن نیست: {e}")
    if not rows:
        raise HTTPException(400, "هیچ لغتی در فایل پیدا نشد (ستون word الزامی است)")
    if len(rows) > MAX_IMPORT:
        raise HTTPException(400, f"حداکثر {MAX_IMPORT} لغت در هر ایمپورت")
    added = 0
    for r in rows:
        added += _add(s, u, bid, r["word"], r["meaning"], r["note"],
                      **{k: r.get(k, "") for k in ("type", "article", "pron", "example", "example_fa")})
        s.flush()
    s.commit()
    return {"added": added, "skipped": len(rows) - added}


@router.get("/sample.{ext}")
def sample(ext: str):
    data = [["word", "meaning", "note"],
            ["der Tisch", "میز", "Der Tisch ist groß."],
            ["lernen", "یاد گرفتن", "ich lerne, du lernst"]]
    if ext == "xlsx":
        wb = Workbook(); ws = wb.active
        for r in data: ws.append(r)
        bio = BytesIO(); wb.save(bio)
        return Response(bio.getvalue(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        headers={"Content-Disposition": "attachment; filename=sample.xlsx"})
    sep = "," if ext == "csv" else "\t"
    return Response("\n".join(sep.join(r) for r in data), media_type="text/plain; charset=utf-8",
                    headers={"Content-Disposition": f"attachment; filename=sample.{ext}"})


@router.get("/boxes/{bid}/cards")
def list_cards(bid: int, q: str = "", tag: str = "", level: int = 0, limit: int = 100, offset: int = 0,
               u: User = Depends(current_user), s: Session = Depends(get_session)):
    own_box(bid, u, s)
    st = select(Card).where(Card.box_id == bid)
    if q:
        like = f"%{q.strip().lower()}%"
        st = st.where(or_(func.lower(Card.word).like(like), func.lower(Card.meaning).like(like),
                          func.lower(Card.note).like(like), func.lower(Card.user_note).like(like)))
    if tag:
        st = st.where(Card.tag == tag)
    if level:
        st = st.where(Card.level == level)
    if q or tag or level:
        st = st.where(Card.kind == "word")
    total = s.exec(select(func.count()).select_from(st.subquery())).one()
    items = s.exec(st.order_by(Card.pos, Card.id).offset(offset).limit(limit)).all()
    return {"total": total, "items": items}


@router.get("/search")
def search_all(q: str, u: User = Depends(current_user), s: Session = Depends(get_session)):
    like = f"%{q.strip().lower()}%"
    return s.exec(select(Card).where(Card.user_id == u.id, Card.kind == "word", or_(
        func.lower(Card.word).like(like), func.lower(Card.meaning).like(like),
        func.lower(Card.note).like(like))).limit(50)).all()


@router.patch("/cards/{cid}")
def edit_card(cid: int, d: CardPatch, u: User = Depends(current_user), s: Session = Depends(get_session)):
    c = own_card(cid, u, s)
    data = d.model_dump(exclude_none=True)
    if "tag" in data and data["tag"] not in TAGS:
        raise HTTPException(400, "تگ نامعتبر")
    if "word" in data and not data["word"].strip():
        raise HTTPException(400, "لغت نمی‌تواند خالی باشد")
    for k, v in data.items():
        setattr(c, k, v)
    s.add(c); s.commit(); s.refresh(c)
    return c


@router.delete("/cards/{cid}")
def delete_card(cid: int, u: User = Depends(current_user), s: Session = Depends(get_session)):
    s.delete(own_card(cid, u, s)); s.commit()
    return {"ok": True}


@router.get("/boxes/{bid}/review")
def review_queue(bid: int, mode: str = Query("due", pattern="^(due|all|tag|level|notes)$"),
                 tag: str = "", level: int = 0, limit: int = 200,
                 u: User = Depends(current_user), s: Session = Depends(get_session)):
    """mode=due: scheduled cards only (affects schedule). Other modes are free practice (schedule untouched)."""
    own_box(bid, u, s)
    st = select(Card).where(Card.box_id == bid, Card.kind == "word")
    if mode == "due":
        st = st.where(Card.due <= date.today())
    elif mode == "tag":
        st = st.where(Card.tag == tag)
    elif mode == "level":
        st = st.where(Card.level == level)
    elif mode == "notes":
        st = st.where(Card.user_note != "")
    cards = s.exec(st.order_by(Card.level, Card.due, Card.pos, Card.id).limit(limit)).all()
    if mode == "due":  # cap brand-new words to the daily setting
        room = new_allowance(u, bid, s)
        keep = []
        for c in cards:
            if c.reviews == 0:
                if room <= 0:
                    continue
                room -= 1
            keep.append(c)
        cards = keep
    return {"scheduled": mode == "due", "cards": cards}


@router.post("/cards/{cid}/answer")
def answer(cid: int, d: AnswerIn, scheduled: bool = True, u: User = Depends(current_user),
           s: Session = Depends(get_session)):
    """Strict Leitner:
    - unknown: back to box 1, due today (client re-queues it until answered 'known').
    - known: promote one box, UNLESS the card was missed earlier today -> no promotion, due tomorrow.
    - known on a card not yet due never promotes (free practice).
    """
    c = own_card(cid, u, s)
    today = date.today()
    if scheduled and c.due <= today:
        c.reviews += 1
        if c.introduced is None:
            c.introduced = today
        c.last_reviewed = datetime.now(timezone.utc)
        if d.known:
            if c.lapsed_on == today:
                c.level, c.due = 1, today + timedelta(days=1)
            else:
                c.level = min(5, c.level + 1)
                c.due = today + timedelta(days=INTERVALS[c.level])
        else:
            c.level, c.due, c.lapsed_on = 1, today, today
            c.lapses += 1
        s.add(c); s.commit(); s.refresh(c)
    touch_streak(u, s)
    return c
