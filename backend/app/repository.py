from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Iterator, Optional

from app.config import (
    DB_PATH,
    DEFAULT_RA_ANNUAL_CAP,
    DEFAULT_RA_PERCENT_CAP,
    DEFAULT_TAX_YEAR_END,
    DEFAULT_TFSA_ANNUAL_CAP,
)
from app.database import get_connection, init_db
from app.schemas import VerifiedActionItem

UPDATABLE_ITEM_COLUMNS = {
    "title": "title",
    "bucket": "bucket",
    "action_type": "action_type",
    "owner": "owner",
    "due_date": "due_date",
    "priority": "priority",
    "review_status": "review_status",
    "review_reason": "review_reason",
    "is_done": "is_done",
}

UPDATABLE_SETTINGS_COLUMNS = {
    "tfsa_annual_cap": "tfsa_annual_cap",
    "tfsa_contributed_ytd": "tfsa_contributed_ytd",
    "tax_year_end": "tax_year_end",
}


@contextmanager
def _db(db_path: Path = DB_PATH) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _row_to_item(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "note_id": row["note_id"],
        "title": row["title"],
        "bucket": row["bucket"],
        "action_type": row["action_type"],
        "horizon_tag": row["horizon_tag"],
        "owner": row["owner"],
        "due_date": row["due_date"],
        "raw_date_phrase": row["raw_date_phrase"],
        "data_as_of_date": row["data_as_of_date"],
        "priority": row["priority"],
        "review_status": row["review_status"],
        "review_reason": row["review_reason"],
        "source_quote": row["source_quote"],
        "quote_verified": bool(row["quote_verified"]),
        "mentioned_tickers": json.loads(row["mentioned_tickers_json"] or "[]"),
        "possible_duplicate_of": row["possible_duplicate_of"],
        "is_done": bool(row["is_done"]),
        "created_at": row["created_at"],
    }


def _row_to_note(row: sqlite3.Row) -> dict[str, Any]:
    data = {
        "id": row["id"],
        "title": row["title"],
        "raw_text": row["raw_text"],
        "note_date": row["note_date"],
        "source_type": row["source_type"],
        "summary": json.loads(row["summary_json"] or "[]"),
        "tickers_and_accounts": json.loads(row["tickers_json"] or "[]"),
        "ignored_noise_count": row["ignored_noise_count"],
        "created_at": row["created_at"],
    }
    if "item_count" in row.keys():
        data["item_count"] = row["item_count"]
    return data


def _enrich_settings(row: sqlite3.Row) -> dict[str, Any]:
    tax_year_end_str = row["tax_year_end"]
    try:
        days_remaining = (date.fromisoformat(tax_year_end_str) - date.today()).days
    except ValueError:
        days_remaining = 0

    annual_cap = int(row["tfsa_annual_cap"])
    contributed = int(row["tfsa_contributed_ytd"])

    return {
        "tfsa_annual_cap": annual_cap,
        "tfsa_contributed_ytd": contributed,
        "tfsa_remaining": max(0, annual_cap - contributed),
        "tfsa_excess": max(0, contributed - annual_cap),
        "tax_year_end": tax_year_end_str,
        "days_to_tax_year_end": max(0, days_remaining),
        "ra_annual_cap": DEFAULT_RA_ANNUAL_CAP,
        "ra_percent_cap": DEFAULT_RA_PERCENT_CAP,
    }


def list_open_items_for_dedup(db_path: Path = DB_PATH) -> list[dict[str, Any]]:
    with _db(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, title, source_quote, mentioned_tickers_json, is_done
            FROM action_items
            WHERE is_done = 0
            ORDER BY id DESC;
            """
        ).fetchall()
    return [
        {
            "source_quote": row["source_quote"] or "",
            "id": row["id"],
            "title": row["title"],
            "mentioned_tickers": json.loads(row["mentioned_tickers_json"] or "[]"),
            "is_done": bool(row["is_done"]),
        }
        for row in rows
    ]


def save_note_with_items(
    *,
    raw_text: str,
    note_date: str,
    source_type: str,
    summary: list[str],
    tickers_and_accounts: list[str],
    ignored_noise_count: int,
    verified_items: list[VerifiedActionItem],
    title: Optional[str] = None,
    db_path: Path = DB_PATH,
) -> dict[str, Any]:
    with _db(db_path) as conn:
        note_cursor = conn.execute(
            """
            INSERT INTO notes (
                title, raw_text, note_date, source_type,
                summary_json, tickers_json, ignored_noise_count
            )
            VALUES (?, ?, ?, ?, ?, ?, ?);
            """,
            (
                title,
                raw_text,
                note_date,
                source_type,
                json.dumps(summary),
                json.dumps(tickers_and_accounts),
                ignored_noise_count,
            ),
        )
        note_id = int(note_cursor.lastrowid)

        created_item_ids: list[int] = []
        for item in verified_items:
            item_cursor = conn.execute(
                """
                INSERT INTO action_items (
                    note_id, title, bucket, action_type, horizon_tag,
                    owner, due_date, raw_date_phrase, data_as_of_date,
                    priority, review_status, review_reason, source_quote,
                    quote_verified, mentioned_tickers_json, possible_duplicate_of,
                    is_done
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0);
                """,
                (
                    note_id,
                    item.title,
                    item.bucket,
                    item.action_type,
                    item.horizon_tag,
                    item.owner,
                    item.due_date,
                    item.raw_date_phrase,
                    item.data_as_of_date,
                    item.priority,
                    item.review_status,
                    item.review_reason,
                    item.source_quote,
                    1 if item.quote_verified else 0,
                    json.dumps(item.mentioned_tickers),
                    item.possible_duplicate_of,
                ),
            )
            created_item_ids.append(int(item_cursor.lastrowid))

        note_row = conn.execute(
            """
            SELECT n.*, (SELECT COUNT(*) FROM action_items a WHERE a.note_id = n.id) AS item_count
            FROM notes n
            WHERE n.id = ?;
            """,
            (note_id,),
        ).fetchone()

        item_rows = []
        if created_item_ids:
            placeholders = ",".join("?" for _ in created_item_ids)
            item_rows = conn.execute(
                f"SELECT * FROM action_items WHERE id IN ({placeholders}) ORDER BY id ASC;",
                created_item_ids,
            ).fetchall()

    return {
        "note": _row_to_note(note_row),
        "items": [_row_to_item(r) for r in item_rows],
    }


def list_notes(db_path: Path = DB_PATH) -> list[dict[str, Any]]:
    with _db(db_path) as conn:
        rows = conn.execute(
            """
            SELECT n.*, COUNT(a.id) AS item_count
            FROM notes n
            LEFT JOIN action_items a ON a.note_id = n.id
            GROUP BY n.id
            ORDER BY n.note_date DESC, n.id DESC;
            """
        ).fetchall()
    return [_row_to_note(row) for row in rows]


def get_note(note_id: int, db_path: Path = DB_PATH) -> Optional[dict[str, Any]]:
    with _db(db_path) as conn:
        note_row = conn.execute(
            """
            SELECT n.*, (SELECT COUNT(*) FROM action_items a WHERE a.note_id = n.id) AS item_count
            FROM notes n
            WHERE n.id = ?;
            """,
            (note_id,),
        ).fetchone()
        if note_row is None:
            return None
        item_rows = conn.execute(
            "SELECT * FROM action_items WHERE note_id = ? ORDER BY id ASC;",
            (note_id,),
        ).fetchall()
    note = _row_to_note(note_row)
    note["items"] = [_row_to_item(r) for r in item_rows]
    return note


def delete_note(note_id: int, db_path: Path = DB_PATH) -> bool:
    with _db(db_path) as conn:
        cursor = conn.execute("DELETE FROM notes WHERE id = ?;", (note_id,))
        return cursor.rowcount > 0


def list_items(
    *,
    review_status: Optional[str] = None,
    bucket: Optional[str] = None,
    is_done: Optional[bool] = None,
    due_soon_days: Optional[int] = None,
    ticker: Optional[str] = None,
    note_id: Optional[int] = None,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    conditions: list[str] = []
    params: list[Any] = []

    if review_status is not None:
        conditions.append("review_status = ?")
        params.append(review_status)
    if bucket is not None:
        conditions.append("bucket = ?")
        params.append(bucket)
    if is_done is not None:
        conditions.append("is_done = ?")
        params.append(1 if is_done else 0)
    if due_soon_days is not None:
        cutoff = (date.today() + timedelta(days=due_soon_days)).isoformat()
        conditions.append("is_done = 0 AND due_date IS NOT NULL AND due_date <= ?")
        params.append(cutoff)
    if note_id is not None:
        conditions.append("note_id = ?")
        params.append(note_id)
    if ticker is not None and ticker.strip():
        needle = f"%{ticker.strip().upper()}%"
        conditions.append(
            "(UPPER(mentioned_tickers_json) LIKE ? OR UPPER(title) LIKE ? OR UPPER(source_quote) LIKE ?)"
        )
        params.extend([needle, needle, needle])

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    sql = f"""
        SELECT * FROM action_items
        {where_clause}
        ORDER BY
            is_done ASC,
            CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC,
            due_date ASC,
            CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC,
            id DESC;
    """
    with _db(db_path) as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_item(row) for row in rows]


def update_item(
    item_id: int,
    updates: dict[str, Any],
    db_path: Path = DB_PATH,
) -> Optional[dict[str, Any]]:
    set_clauses: list[str] = []
    params: list[Any] = []

    for key, value in updates.items():
        column = UPDATABLE_ITEM_COLUMNS.get(key)
        if column is None:
            continue
        if key == "is_done":
            value = 1 if value else 0
        elif key in {"owner", "due_date", "review_reason"} and value == "":
            value = None
        set_clauses.append(f"{column} = ?")
        params.append(value)

    if not set_clauses:
        with _db(db_path) as conn:
            row = conn.execute("SELECT * FROM action_items WHERE id = ?;", (item_id,)).fetchone()
        return _row_to_item(row) if row else None

    params.append(item_id)
    with _db(db_path) as conn:
        cursor = conn.execute(
            f"UPDATE action_items SET {', '.join(set_clauses)} WHERE id = ?;",
            params,
        )
        if cursor.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM action_items WHERE id = ?;", (item_id,)).fetchone()
    return _row_to_item(row) if row else None


def delete_item(item_id: int, db_path: Path = DB_PATH) -> bool:
    with _db(db_path) as conn:
        cursor = conn.execute("DELETE FROM action_items WHERE id = ?;", (item_id,))
        return cursor.rowcount > 0


def get_counts(due_soon_days: int = 35, db_path: Path = DB_PATH) -> dict[str, int]:
    cutoff = (date.today() + timedelta(days=due_soon_days)).isoformat()
    with _db(db_path) as conn:
        row = conn.execute(
            """
            SELECT
                SUM(CASE WHEN is_done = 0 AND review_status = 'needs_review' THEN 1 ELSE 0 END) AS needs_review,
                SUM(CASE WHEN is_done = 0 AND review_status = 'ready' THEN 1 ELSE 0 END) AS ready_open,
                SUM(CASE WHEN is_done = 0 THEN 1 ELSE 0 END) AS all_open,
                SUM(CASE WHEN is_done = 0 AND due_date IS NOT NULL AND due_date <= ? THEN 1 ELSE 0 END) AS due_soon,
                SUM(CASE WHEN is_done = 1 THEN 1 ELSE 0 END) AS done,
                (SELECT COUNT(*) FROM notes) AS notes_total
            FROM action_items;
            """,
            (cutoff,),
        ).fetchone()
    return {
        "needs_review": int(row["needs_review"] or 0),
        "ready_open": int(row["ready_open"] or 0),
        "all_open": int(row["all_open"] or 0),
        "due_soon": int(row["due_soon"] or 0),
        "done": int(row["done"] or 0),
        "notes_total": int(row["notes_total"] or 0),
    }


def get_settings(db_path: Path = DB_PATH) -> dict[str, Any]:
    with _db(db_path) as conn:
        row = conn.execute("SELECT * FROM settings WHERE id = 1;").fetchone()
    if row is None:
        init_db(db_path)
        with _db(db_path) as conn:
            row = conn.execute("SELECT * FROM settings WHERE id = 1;").fetchone()
    return _enrich_settings(row)


def update_settings(updates: dict[str, Any], db_path: Path = DB_PATH) -> dict[str, Any]:
    set_clauses: list[str] = []
    params: list[Any] = []

    for key, value in updates.items():
        column = UPDATABLE_SETTINGS_COLUMNS.get(key)
        if column is None or value is None:
            continue
        if isinstance(value, date):
            value = value.isoformat()
        set_clauses.append(f"{column} = ?")
        params.append(value)

    if set_clauses:
        with _db(db_path) as conn:
            conn.execute(
                f"UPDATE settings SET {', '.join(set_clauses)} WHERE id = 1;",
                params,
            )
    return get_settings(db_path)


def reset_db(db_path: Path = DB_PATH) -> None:
    init_db(db_path)
    with _db(db_path) as conn:
        conn.execute("DELETE FROM action_items;")
        conn.execute("DELETE FROM notes;")
        conn.execute(
            "DELETE FROM sqlite_sequence WHERE name IN ('action_items', 'notes');"
        )
        conn.execute(
            """
            UPDATE settings
            SET tfsa_annual_cap = ?, tfsa_contributed_ytd = 0, tax_year_end = ?
            WHERE id = 1;
            """,
            (DEFAULT_TFSA_ANNUAL_CAP, DEFAULT_TAX_YEAR_END),
        )