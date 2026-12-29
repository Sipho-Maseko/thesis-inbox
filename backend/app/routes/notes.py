from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException

from app.config import SAMPLES_DIR
from app.extractor import ExtractionConfigError, ExtractionError, extract_note
from app.repository import (
    delete_note,
    get_counts,
    get_note,
    list_notes,
    list_open_items_for_dedup,
    save_note_with_items,
)
from app.schemas import NoteExtractRequest
from app.verifier import verify_extraction

router = APIRouter(prefix="/api", tags=["notes & samples"])

SAMPLE_METADATA: dict[str, dict[str, str]] = {
    "01_etf_comparison_notes.txt": {
        "label": "01 — ETF Comparison Notes",
        "source_type": "research_notes",
        "note_date": "2026-12-27",
    },
    "02_voice_note_tfsa_and_ra.txt": {
        "label": "02 — Voice Note (TFSA & RA)",
        "source_type": "voice_transcript",
        "note_date": "2026-12-29",
    },
    "03_podcast_notes_market_dip_panic.txt": {
        "label": "03 — Podcast Notes (Market Dip)",
        "source_type": "podcast_notes",
        "note_date": "2026-12-29",
    },
    "04_quarterly_review_followup.txt": {
        "label": "04 — Quarterly Review Follow-up",
        "source_type": "review_followup",
        "note_date": "2026-12-29",
    },
}


def _derive_title(raw_text: str, explicit_title: str | None) -> str:
    if explicit_title and explicit_title.strip():
        return explicit_title.strip()[:120]
    for line in raw_text.splitlines():
        cleaned = line.strip()
        if cleaned:
            return cleaned[:80] + ("..." if len(cleaned) > 80 else "")
    return "Untitled note"


@router.get("/samples")
def list_samples() -> dict[str, list[dict[str, Any]]]:
    if not SAMPLES_DIR.exists():
        return {"samples": []}

    samples: list[dict[str, Any]] = []
    for path in sorted(SAMPLES_DIR.glob("*.txt")):
        meta = SAMPLE_METADATA.get(path.name, {})
        samples.append(
            {
                "filename": path.name,
                "label": meta.get("label", path.stem.replace("_", " ").title()),
                "source_type": meta.get("source_type", "general_note"),
                "note_date": meta.get("note_date", "2026-12-29"),
            }
        )
    return {"samples": samples}


@router.get("/samples/{filename}")
def get_sample(filename: str) -> dict[str, Any]:
    if Path(filename).name != filename or not filename.endswith(".txt"):
        raise HTTPException(status_code=400, detail="Invalid sample filename.")

    target = (SAMPLES_DIR / filename).resolve()
    if target.parent != SAMPLES_DIR.resolve() or not target.exists():
        raise HTTPException(status_code=404, detail="Sample file not found.")

    meta = SAMPLE_METADATA.get(filename, {})
    return {
        "filename": filename,
        "label": meta.get("label", target.stem.replace("_", " ").title()),
        "source_type": meta.get("source_type", "general_note"),
        "note_date": meta.get("note_date", "2026-12-29"),
        "content": target.read_text(encoding="utf-8"),
    }


@router.post("/notes/extract", status_code=201)
def extract_and_save_note(payload: NoteExtractRequest) -> dict[str, Any]:
    try:
        extraction = extract_note(
            raw_text=payload.raw_text,
            note_date=payload.note_date,
            source_type=payload.source_type,
        )
    except ExtractionConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractionError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    existing_open = list_open_items_for_dedup()
    verified_items = verify_extraction(
        extraction=extraction,
        raw_text=payload.raw_text,
        note_date=payload.note_date,
        existing_items=existing_open,
    )

    saved = save_note_with_items(
        title=_derive_title(payload.raw_text, payload.title),
        raw_text=payload.raw_text,
        note_date=payload.note_date.isoformat(),
        source_type=payload.source_type,
        summary=extraction.summary,
        tickers_and_accounts=extraction.tickers_and_accounts,
        ignored_noise_count=extraction.ignored_noise_count,
        verified_items=verified_items,
    )
    return {**saved, "counts": get_counts()}


@router.get("/notes")
def get_all_notes() -> dict[str, list[dict[str, Any]]]:
    return {"notes": list_notes()}


@router.get("/notes/{note_id}")
def get_single_note(note_id: int) -> dict[str, Any]:
    note = get_note(note_id)
    if note is None:
        raise HTTPException(status_code=404, detail="Note not found.")
    return note


@router.delete("/notes/{note_id}")
def remove_note(note_id: int) -> dict[str, Any]:
    if not delete_note(note_id):
        raise HTTPException(status_code=404, detail="Note not found.")
    return {"deleted": True, "id": note_id, "counts": get_counts()}