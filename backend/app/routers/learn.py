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


def page_no(name: str):
    """Page number from a file name: leading digits ("03-dialog.pdf" -> 3)."""
    m = re.match(r"^(\d+)", name)
    return int(m.group(1)) if m else None


def clean_title(stem: str) -> str:
    """Drop the leading page number and separators: "03-dialog" -> "dialog"."""
    t = re.sub(r"^\d+[\s._-]*", "", stem).replace("_", " ").strip()
    return t or stem


def load_meta(folder: Path) -> dict:
    f = folder / "lesson.json"
    if not f.is_file():
        return {}
    try:
        import json
        return json.loads(f.read_text("utf-8"))
    except Exception:
        return {}


def build_steps(folder: Path):
    """Split a lesson folder into pages.

    A page is one audio file plus every document sharing its leading number,
    e.g. 01.mp3 + 01.pdf + 01-transkript.pdf => page 1.
    Files without a number fall back to their own name as the group key.
    """
    files = sorted((f for f in folder.iterdir() if f.is_file() and kind(f)), key=natural)
    meta = load_meta(folder)
    titled = {int(p["n"]): p for p in meta.get("pages", []) if "n" in p}

    rel = lambda f: str(f.relative_to(settings.learn_path)).replace("\\", "/")
    dinfo = lambda f: {"path": rel(f), "name": f.name, "type": f.suffix.lower().lstrip(".")}

    groups: dict[str, dict] = {}
    # a sub-folder (named 1, 2, 3 ...) is one whole page: every file inside belongs to it
    for d in sorted((x for x in folder.iterdir() if x.is_dir() and not x.name.startswith(".")), key=natural):
        n = page_no(d.name)
        g = groups.setdefault("dir:" + d.name, {"n": n, "audio": None, "docs": [], "title": d.name})
        for f in sorted((x for x in d.rglob("*") if x.is_file() and kind(x)), key=lambda x: natural(x.relative_to(d))):
            if kind(f) == "audio":
                g.setdefault("audios", []).append(f)
                g["audio"] = g["audio"] or f
            else:
                g["docs"].append(f)
    for f in files:
        n = page_no(f.name)
        key = str(n) if n is not None else f.stem.lower()
        g = groups.setdefault(key, {"n": n, "audio": None, "docs": []})
        if kind(f) == "audio":
            g.setdefault("audios", []).append(f)
            if g["audio"] is None:
                g["audio"] = f
        elif kind(f) == "doc":
            g["docs"].append(f)

    # a lone document with no audio page of its own is still a page
    order = lambda kv: (kv[1]["n"] if kv[1]["n"] is not None else 10 ** 9, kv[0])
    steps = []
    for _, g in sorted(groups.items(), key=order):
        docs = g["docs"] if g.get("title") else sorted(g["docs"], key=natural)
        info = titled.get(g["n"], {})
        audio = g["audio"]
        base = g.get("title") or (audio.stem if audio else (docs[0].stem if docs else ""))
        steps.append({
            "n": g["n"] if g["n"] is not None else len(steps) + 1,
            "title": info.get("title") or clean_title(base),
            "subtitle": info.get("subtitle") or "",
            "audio": rel(audio) if audio else None,
            "audios": [{"path": rel(a), "name": a.name} for a in (g.get("audios", []) if g.get("title") else sorted(g.get("audios", []), key=natural))],
            "docs": [dinfo(d) for d in docs],
            "doc": dinfo(docs[0]) if docs else None,
        })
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
            steps = build_steps(l)
            meta = load_meta(l) if l != c else {}
            items.append({"key": key, "title": meta.get("title") or l.name,
                          "steps": len(steps), "step": p.step if p else 0,
                          "completed": bool(p and p.completed),
                          "audio": sum(1 for x in steps if x["audio"]),
                          "docs": sum(len(x["docs"]) for x in steps)})
        res.append({"name": c.name, "title": load_meta(c).get("title") or c.name, "lessons": items,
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
    meta = load_meta(l)
    return {"key": key, "title": meta.get("title") or l.name, "course": l.parent.name if l.parent != settings.learn_path else "",
            "description": meta.get("description", ""), "steps": build_steps(l), "step": p.step,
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
