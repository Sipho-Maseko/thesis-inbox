from __future__ import annotations

from datetime import date
from typing import Any, Optional

from fastapi import APIRouter, HTTPException, Query

from app.repository import delete_item, get_counts, list_items, update_item
from app.schemas import ActionItemUpdate, BucketType, ReviewStatus

router = APIRouter(prefix="/api/items", tags=["action items"])


@router.get("")
def get_items(
    review_status: Optional[ReviewStatus] = None,
    bucket: Optional[BucketType] = None,
    is_done: Optional[bool] = None,
    due_soon_days: Optional[int] = Query(default=None, ge=1, le=365),
    ticker: Optional[str] = None,
    note_id: Optional[int] = None,
) -> dict[str, Any]:
    items = list_items(
        review_status=review_status,
        bucket=bucket,
        is_done=is_done,
        due_soon_days=due_soon_days,
        ticker=ticker,
        note_id=note_id,
    )
    return {"items": items, "counts": get_counts()}


@router.get("/counts")
def get_item_counts() -> dict[str, int]:
    return get_counts()


@router.patch("/{item_id}")
def patch_item(item_id: int, payload: ActionItemUpdate) -> dict[str, Any]:
    updates = payload.model_dump(exclude_unset=True)
    if "due_date" in updates and updates["due_date"]:
        try:
            updates["due_date"] = date.fromisoformat(updates["due_date"].strip()).isoformat()
        except ValueError as exc:
            raise HTTPException(
                status_code=400, detail="due_date must be in YYYY-MM-DD format."
            ) from exc

    updated = update_item(item_id, updates)
    if updated is None:
        raise HTTPException(status_code=404, detail="Action item not found.")
    return {"item": updated, "counts": get_counts()}


@router.delete("/{item_id}")
def remove_item(item_id: int) -> dict[str, Any]:
    if not delete_item(item_id):
        raise HTTPException(status_code=404, detail="Action item not found.")
    return {"deleted": True, "id": item_id, "counts": get_counts()}