from pathlib import Path
from sqlmodel import SQLModel, Session, create_engine
from .config import settings

if settings.database_url.startswith("sqlite:///"):
    Path(settings.database_url.replace("sqlite:///", "")).parent.mkdir(parents=True, exist_ok=True)

engine = create_engine(settings.database_url, connect_args={"check_same_thread": False}
                       if settings.database_url.startswith("sqlite") else {})


def init_db():
    SQLModel.metadata.create_all(engine)
    # lightweight migration for existing SQLite DBs
    from sqlalchemy import inspect, text
    cols = {c["name"] for c in inspect(engine).get_columns("card")}
    add = {"kind": "VARCHAR DEFAULT 'word'", "pos": "INTEGER DEFAULT 0", "article": "VARCHAR DEFAULT ''",
           "pron": "VARCHAR DEFAULT ''", "example": "VARCHAR DEFAULT ''", "example_fa": "VARCHAR DEFAULT ''"}
    with engine.begin() as cn:
        ucols = {c["name"] for c in inspect(engine).get_columns("user")}
        if "daily_new" not in ucols:
            cn.execute(text("ALTER TABLE user ADD COLUMN daily_new INTEGER DEFAULT 20"))
        if "introduced" not in cols:
            cn.execute(text("ALTER TABLE card ADD COLUMN introduced DATE"))
        for k, t in add.items():
            if k not in cols:
                cn.execute(text(f"ALTER TABLE card ADD COLUMN {k} {t}"))


def get_session():
    with Session(engine) as s:
        yield s
