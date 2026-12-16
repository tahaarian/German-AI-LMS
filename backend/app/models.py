from datetime import datetime, date, timezone
from typing import Optional
from sqlmodel import SQLModel, Field, UniqueConstraint


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True)
    name: str
    password_hash: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    streak: int = 0
    last_active: Optional[date] = None
    daily_new: int = 20      # new Leitner words introduced per day (profile setting)


class Box(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(index=True, foreign_key="user.id")
    name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Card(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("box_id", "word"),)
    id: Optional[int] = Field(default=None, primary_key=True)
    box_id: int = Field(index=True, foreign_key="box.id")
    user_id: int = Field(index=True, foreign_key="user.id")
    word: str = Field(index=True)
    meaning: str = ""
    kind: str = "word"      # word | header (topic divider row)
    pos: int = 0            # order inside the box (page order)
    article: str = ""       # der / die / das
    pron: str = ""          # Persian transliteration
    example: str = ""       # German example sentence
    example_fa: str = ""    # its Persian meaning
    note: str = ""          # note imported from file / manual
    user_note: str = ""     # personal note written while reviewing
    tag: str = ""           # color tag: red/orange/yellow/green/blue/purple
    level: int = 1          # Leitner level 1..5
    due: date = Field(default_factory=date.today, index=True)
    reviews: int = 0
    introduced: Optional[date] = None   # day the card was first reviewed
    lapses: int = 0
    last_reviewed: Optional[datetime] = None
    lapsed_on: Optional[date] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class LessonProgress(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("user_id", "lesson_key"),)
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(index=True, foreign_key="user.id")
    lesson_key: str = Field(index=True)   # "course/lesson"
    step: int = 0
    completed: bool = False
    notes: str = ""
    drawing: str = ""    # dataURL of scratchpad drawing
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Folder(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(index=True, foreign_key="user.id")
    parent_id: Optional[int] = Field(index=True, foreign_key="folder.id")
    name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Note(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(index=True, foreign_key="user.id")
    folder_id: Optional[int] = Field(index=True, foreign_key="folder.id")
    title: str = "یادداشت جدید"
    content: str = ""  # HTML from Tiptap
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
