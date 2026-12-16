from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from app.db import get_session
from app.models import User, Folder, Note
from app.auth import current_user

router = APIRouter(prefix="/api/notebooks", tags=["notebooks"])


class FolderIn(BaseModel):
    name: str
    parent_id: Optional[int] = None


class NoteIn(BaseModel):
    title: Optional[str] = None
    folder_id: Optional[int] = None
    content: Optional[str] = None


# ============ FOLDERS ============

@router.get("/folders")
def list_folders(session: Session = Depends(get_session), user: User = Depends(current_user)):
    """List all folders (tree structure)"""
    folders = session.exec(
        select(Folder).where(Folder.user_id == user.id).order_by(Folder.created_at)
    ).all()
    return [{"id": f.id, "parent_id": f.parent_id, "name": f.name, "created_at": f.created_at} for f in folders]


@router.post("/folders")
def create_folder(d: FolderIn, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Create a new folder"""
    name, parent_id = d.name.strip() or "پوشه جدید", d.parent_id
    if parent_id:
        parent = session.get(Folder, parent_id)
        if not parent or parent.user_id != user.id:
            raise HTTPException(status_code=404, detail="Parent folder not found")
    
    folder = Folder(user_id=user.id, parent_id=parent_id, name=name)
    session.add(folder)
    session.commit()
    session.refresh(folder)
    return {"id": folder.id, "parent_id": folder.parent_id, "name": folder.name}


@router.put("/folders/{folder_id}")
def update_folder(folder_id: int, d: FolderIn, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Update folder name"""
    folder = session.get(Folder, folder_id)
    if not folder or folder.user_id != user.id:
        raise HTTPException(status_code=404, detail="Folder not found")
    
    folder.name = d.name.strip() or folder.name
    folder.updated_at = datetime.now(timezone.utc)
    session.add(folder)
    session.commit()
    session.refresh(folder)
    return {"id": folder.id, "name": folder.name}


@router.delete("/folders/{folder_id}")
def delete_folder(folder_id: int, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Delete folder (and all notes inside)"""
    folder = session.get(Folder, folder_id)
    if not folder or folder.user_id != user.id:
        raise HTTPException(status_code=404, detail="Folder not found")
    
    # Move notes to root
    notes = session.exec(select(Note).where(Note.folder_id == folder_id)).all()
    for note in notes:
        note.folder_id = None
        session.add(note)
    
    session.delete(folder)
    session.commit()
    return {"ok": True}


# ============ NOTES ============

@router.get("/notes")
def list_notes(folder_id: int | None = None, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """List notes (by folder or root)"""
    q = select(Note).where(Note.user_id == user.id)
    if folder_id is None:
        q = q.where(Note.folder_id == None)
    else:
        q = q.where(Note.folder_id == folder_id)
    
    notes = session.exec(q.order_by(Note.updated_at.desc())).all()
    return [
        {
            "id": n.id,
            "title": n.title,
            "folder_id": n.folder_id,
            "created_at": n.created_at,
            "updated_at": n.updated_at,
            "preview": n.content[:100].replace("<", "").replace(">", "")[:80],
        }
        for n in notes
    ]


@router.post("/notes")
def create_note(d: NoteIn, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Create a new note"""
    if d.folder_id:
        folder = session.get(Folder, d.folder_id)
        if not folder or folder.user_id != user.id:
            raise HTTPException(status_code=404, detail="Folder not found")

    note = Note(
        user_id=user.id,
        folder_id=d.folder_id,
        title=d.title or "یادداشت جدید",
        content=d.content or "<p></p>",
    )
    session.add(note)
    session.commit()
    session.refresh(note)
    return {"id": note.id, "title": note.title, "folder_id": note.folder_id}


@router.get("/notes/{note_id}")
def get_note(note_id: int, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Get note content"""
    note = session.get(Note, note_id)
    if not note or note.user_id != user.id:
        raise HTTPException(status_code=404, detail="Note not found")
    
    return {
        "id": note.id,
        "title": note.title,
        "folder_id": note.folder_id,
        "content": note.content,
        "created_at": note.created_at,
        "updated_at": note.updated_at,
    }


@router.put("/notes/{note_id}")
def update_note(note_id: int, d: NoteIn, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Update note"""
    note = session.get(Note, note_id)
    if not note or note.user_id != user.id:
        raise HTTPException(status_code=404, detail="Note not found")
    
    if d.title is not None:
        note.title = d.title
    if d.content is not None:
        note.content = d.content
    if "folder_id" in d.model_fields_set:
        note.folder_id = d.folder_id
    
    note.updated_at = datetime.now(timezone.utc)
    session.add(note)
    session.commit()
    session.refresh(note)
    return {"id": note.id, "title": note.title, "updated_at": note.updated_at}


@router.delete("/notes/{note_id}")
def delete_note(note_id: int, session: Session = Depends(get_session), user: User = Depends(current_user)):
    """Delete note"""
    note = session.get(Note, note_id)
    if not note or note.user_id != user.id:
        raise HTTPException(status_code=404, detail="Note not found")
    
    session.delete(note)
    session.commit()
    return {"ok": True}
