from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BACKEND_DIR.parent
DATA_DIR = BACKEND_DIR / "data"
SAMPLES_DIR = ROOT_DIR / "samples"
DB_PATH = DATA_DIR / "thesis_inbox.db"

load_dotenv(BACKEND_DIR / ".env")

GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "").strip()
FRONTEND_ORIGIN: str = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173").strip()

DEFAULT_TFSA_ANNUAL_CAP: int = 46000  # Editable in settings while Bill B34-2026 completes enactment
DEFAULT_TAX_YEAR_END: str = "2027-02-28"
DEFAULT_RA_ANNUAL_CAP: int = 430000
DEFAULT_RA_PERCENT_CAP: float = 27.5