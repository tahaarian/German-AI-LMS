"""Learning section: scans LEARN_DIR/<course>/<lesson>/ for audio + documents."""
import re
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel
from sqlmodel import Session, select
import mammoth
from ..auth import current_user
from ..config import settings
from ..db import get_session
from ..models import LessonProgress, User

router = APIRouter()
AUDIO = {".mp3", ".wav", ".m4a", ".ogg", ".aac", ".flac"}
DOC = {".pdf", ".docx", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".txt", ".md"}


def natural(p: Path):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", p.name)]


def kind(p: Path):
    e = p.suffix.lower()
    return "audio" if e in AUDIO else "doc" if e in DOC else None


def lesson_dirs():
    root = settings.learn_path
    if not root.is_dir():
        return []
    out = []
    for c in sorted((d for d in root.iterdir() if d.is_dir() and not d.name.startswith(".")), key=natural):
        subs = sorted((d for d in c.iterdir() if d.is_dir()), key=natural)
        # a course without subfolders is treated as one lesson
        out.append((c, subs or [c]))
    return out


def build_steps(folder: Path):
    files = sorted((f for f in folder.iterdir() if f.is_file() and kind(f)), key=natural)
    audios = [f for f in files if kind(f) == "audio"]
    docs = [f for f in files if kind(f) == "doc"]
    rel = lambda f: str(f.relative_to(settings.learn_path)).replace("\\", "/")
    dinfo = lambda f: {"path": rel(f), "name": f.name, "type": f.suffix.lower().lstrip(".")}
    steps, used = [], set()
    for a in audios:
        d = next((x for x in docs if x.stem.lower() == a.stem.lower()), None)
        if d is None and len(docs) == 1 or (d is None and len(audios) == 1 and docs):
            d = docs[0]
        if d:
            used.add(d)
        steps.append({"title": a.stem, "audio": rel(a), "doc": dinfo(d) if d else None})
    for d in docs:  # documents without audio become their own steps
        if d not in used and not (audios and len(docs) == 1):
            steps.append({"title": d.stem, "audio": None, "doc": dinfo(d)})
    return steps


@router.get("/courses")
def courses(u: User = Depends(current_user), s: Session = Depends(get_session)):
    prog = {p.lesson_key: p for p in s.exec(select(LessonProgress).where(LessonProgress.user_id == u.id))}
    res = []
    for c, lessons in lesson_dirs():
        items = []
        for l in lessons:
            key = f"{c.name}/{l.name}" if l != c else c.name
            p = prog.get(key)
            items.append({"key": key, "title": l.name, "steps": len(build_steps(l)),
                          "step": p.step if p else 0, "completed": bool(p and p.completed)})
        res.append({"name": c.name, "lessons": items,
                    "done": sum(i["completed"] for i in items)})
    return res


def find_lesson(key: str) -> Path:
    for c, lessons in lesson_dirs():
        for l in lessons:
            if (f"{c.name}/{l.name}" if l != c else c.name) == key:
                return l
    raise HTTPException(404, "درس پیدا نشد")


class ProgressIn(BaseModel):
    step: int | None = None
    completed: bool | None = None
    notes: str | None = None
    drawing: str | None = None


def get_prog(u, key, s) -> LessonProgress:
    p = s.exec(select(LessonProgress).where(LessonProgress.user_id == u.id, LessonProgress.lesson_key == key)).first()
    return p or LessonProgress(user_id=u.id, lesson_key=key)


@router.get("/lesson")
def lesson(key: str, u: User = Depends(current_user), s: Session = Depends(get_session)):
    l = find_lesson(key)
    p = get_prog(u, key, s)
    return {"key": key, "title": l.name, "steps": build_steps(l), "step": p.step,
            "completed": p.completed, "notes": p.notes, "drawing": p.drawing}


@router.put("/lesson")
def save(key: str, d: ProgressIn, u: User = Depends(current_user), s: Session = Depends(get_session)):
    find_lesson(key)
    p = get_prog(u, key, s)
    for k, v in d.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    from datetime import datetime, timezone
    p.updated_at = datetime.now(timezone.utc)
    s.add(p); s.commit()
    return {"ok": True}


def safe(path: str) -> Path:
    root = settings.learn_path
    f = (root / path).resolve()
    if root not in f.parents or not f.is_file() or not kind(f):
        raise HTTPException(404)
    return f


@router.get("/file")
def file(path: str, u: User = Depends(current_user)):
    return FileResponse(safe(path))


@router.get("/doc-html")
def doc_html(path: str, u: User = Depends(current_user)):
    f = safe(path)
    if f.suffix.lower() == ".docx":
        with open(f, "rb") as fh:
            return {"html": mammoth.convert_to_html(fh).value}
    if f.suffix.lower() in {".txt", ".md"}:
        import html
        return {"html": "<pre style='white-space:pre-wrap'>" + html.escape(f.read_text("utf-8", "replace")) + "</pre>"}
    raise HTTPException(400, "Not convertible")
