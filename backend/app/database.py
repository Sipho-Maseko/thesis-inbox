from __future__ import annotations

import sqlite3
from pathlib import Path

from app.config import (
    DATA_DIR,
    DB_PATH,
    DEFAULT_TAX_YEAR_END,
    DEFAULT_TFSA_ANNUAL_CAP,
)


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: Path = DB_PATH) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with get_connection(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT,
                raw_text TEXT NOT NULL,
                note_date TEXT NOT NULL,
                source_type TEXT NOT NULL DEFAULT 'general_note',
                summary_json TEXT NOT NULL,
                tickers_json TEXT NOT NULL DEFAULT '[]',
                ignored_noise_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS action_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                note_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                bucket TEXT NOT NULL,
                action_type TEXT NOT NULL,
                horizon_tag TEXT NOT NULL,
                owner TEXT,
                due_date TEXT,
                raw_date_phrase TEXT,
                data_as_of_date TEXT,
                priority TEXT NOT NULL DEFAULT 'medium',
                review_status TEXT NOT NULL DEFAULT 'needs_review',
                review_reason TEXT,
                source_quote TEXT NOT NULL,
                quote_verified INTEGER NOT NULL DEFAULT 0,
                mentioned_tickers_json TEXT NOT NULL DEFAULT '[]',
                possible_duplicate_of INTEGER,
                is_done INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
                FOREIGN KEY (possible_duplicate_of) REFERENCES action_items(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                tfsa_annual_cap INTEGER NOT NULL,
                tfsa_contributed_ytd INTEGER NOT NULL DEFAULT 0,
                tax_year_end TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            INSERT OR IGNORE INTO settings (id, tfsa_annual_cap, tfsa_contributed_ytd, tax_year_end)
            VALUES (1, ?, 0, ?);
            """,
            (DEFAULT_TFSA_ANNUAL_CAP, DEFAULT_TAX_YEAR_END),
        )
        conn.commit()