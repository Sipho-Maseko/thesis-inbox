from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from app.repository import get_settings, update_settings
from app.schemas import SettingsUpdate

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def read_settings() -> dict[str, Any]:
    return get_settings()


@router.patch("")
def patch_settings(payload: SettingsUpdate) -> dict[str, Any]:
    return update_settings(payload.model_dump(exclude_unset=True))