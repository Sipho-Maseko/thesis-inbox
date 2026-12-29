from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import FRONTEND_ORIGIN, GEMINI_API_KEY, GEMINI_MODEL
from app.database import init_db
from app.routes import items, notes, settings


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    yield


app = FastAPI(
    title="ThesisInbox API",
    description="AI organiser for South African long-term investment research notes.",
    version="0.1.0",
    lifespan=lifespan,
)

allowed_origins = list(
    dict.fromkeys([FRONTEND_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"])
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(notes.router)
app.include_router(items.router)
app.include_router(settings.router)


@app.get("/api/health", tags=["health"])
def health() -> dict[str, object]:
    return {
        "status": "ok",
        "api_key_configured": bool(GEMINI_API_KEY),
        "model_configured": bool(GEMINI_MODEL),
    }