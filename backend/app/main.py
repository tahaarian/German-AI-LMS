from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .db import init_db
from .routers import auth_router, leitner, learn, notebook_router, dictionary_router


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield


app = FastAPI(title="German AI LMS", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins.split(","),
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(auth_router.router, prefix="/api/auth", tags=["auth"])
app.include_router(leitner.router, prefix="/api/leitner", tags=["leitner"])
app.include_router(learn.router, prefix="/api/learn", tags=["learn"])
app.include_router(notebook_router.router)
app.include_router(dictionary_router.router)


@app.get("/api/health")
def health():
    return {"ok": True}
