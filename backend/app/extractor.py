from __future__ import annotations

from datetime import date

from google import genai
from google.genai import types
from pydantic import ValidationError

from app.config import GEMINI_API_KEY, GEMINI_MODEL
from app.prompts import SYSTEM_PROMPT, build_user_prompt
from app.schemas import NoteExtraction


class ExtractionConfigError(RuntimeError):
    """Raised when Gemini API credentials or model ID are missing."""


class ExtractionError(RuntimeError):
    """Raised when Gemini returns an error or invalid structured output."""


def extract_note(raw_text: str, note_date: date, source_type: str) -> NoteExtraction:
    if not GEMINI_API_KEY:
        raise ExtractionConfigError(
            "GEMINI_API_KEY is not set. Copy backend/.env.example to backend/.env and add your key."
        )
    if not GEMINI_MODEL:
        raise ExtractionConfigError(
            "GEMINI_MODEL is not set. Add your free-tier Flash model ID to backend/.env."
        )

    client = genai.Client(api_key=GEMINI_API_KEY)
    user_prompt = build_user_prompt(
        raw_text=raw_text,
        note_date=note_date,
        source_type=source_type,
    )

    try:
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=NoteExtraction,
                temperature=0.1,
            ),
        )
    except Exception as exc:
        raise ExtractionError(f"Gemini API call failed: {exc}") from exc

    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, NoteExtraction):
        return parsed
    if isinstance(parsed, dict):
        try:
            return NoteExtraction.model_validate(parsed)
        except ValidationError as exc:
            raise ExtractionError(f"Gemini returned invalid structured fields: {exc}") from exc

    raw_output = (getattr(response, "text", None) or "").strip()
    if not raw_output:
        raise ExtractionError("Gemini returned an empty response.")

    try:
        return NoteExtraction.model_validate_json(raw_output)
    except ValidationError as exc:
        raise ExtractionError(f"Could not parse Gemini JSON output: {exc}") from exc