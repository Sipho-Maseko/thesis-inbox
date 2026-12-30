from __future__ import annotations

import re
from datetime import date
from typing import Any, Optional

from app.schemas import ActionItemExtraction, NoteExtraction, VerifiedActionItem

PLACEHOLDER_OWNERS = {
    "",
    "someone",
    "somebody",
    "anyone",
    "tbd",
    "unknown",
    "n/a",
    "na",
    "none",
    "unassigned",
    "me/someone",
}

TIMING_PHRASES = (
    "pause my monthly debit order",
    "pause debit order",
    "pause my debit order",
    "stop contributing",
    "wait for a crash",
    "wait for a bigger dip",
    "wait for a dip",
    "time the market",
    "sell half",
    "sell everything",
    "pull out of",
)

DIRECTIVE_TITLE_PREFIX = re.compile(
    r"^(pause|stop|sell|exit|halt|delay)\b", re.IGNORECASE
)

FEE_METRIC_PATTERN = re.compile(
    r"(%|\bter\b|\btic\b|\btc\b|\bfees?\b|\byield\b|\breturns?\b)",
    re.IGNORECASE,
)

PERCENT_PATTERN = re.compile(r"\b\d+(?:\.\d+)?%")

TAX_PERCENT_PATTERN = re.compile(
    r"\b\d+(?:\.\d+)?%\s*(?:dividend\s+withholding\s+tax|withholding\s+tax|dwt|cgt|vat)\b",
    re.IGNORECASE,
)

TFSA_AMBIGUITY_PATTERN = re.compile(
    r"(bill\s*b\s*34|r\s*46[,\s]?000|r\s*36[,\s]?000|other\s+tfsa|withdrawals?\s+don'?t)",
    re.IGNORECASE,
)

KNOWN_OVERLAP_PAIRS: tuple[tuple[str, str], ...] = (
    ("STXWDM", "STX500"),
    ("STXWDM", "10X TOTAL WORLD"),
    ("STX500", "10X TOTAL WORLD"),
)

KNOWN_TICKERS = ("STXWDM", "STX500", "STX40")

STOPWORDS = {
    "and",
    "the",
    "a",
    "an",
    "to",
    "of",
    "for",
    "with",
    "in",
    "on",
    "my",
    "is",
    "are",
    "be",
    "by",
    "from",
    "that",
    "this",
    "it",
    "into",
    "or",
}


def _normalize_text(text: str) -> str:
    cleaned = (
        text.replace("’", "'")
        .replace("‘", "'")
        .replace("“", '"')
        .replace("”", '"')
        .replace("—", "-")
        .replace("–", "-")
    )
    return re.sub(r"\s+", " ", cleaned).strip().lower()


def _enclosing_line(raw_text: str, source_quote: str) -> str:
    norm_quote = _normalize_text(source_quote)
    if not norm_quote:
        return source_quote
    for line in raw_text.splitlines():
        if norm_quote in _normalize_text(line):
            stripped = line.strip()
            # Expand only for list bullets or short lines so a long single-paragraph
            # voice note doesn't bleed unrelated metrics (e.g. RA 27.5%) into TFSA tasks.
            if re.match(r"^(?:[-*•]|\d+[.)])\s+", stripped) or len(stripped) <= 350:
                return line
            return source_quote
    return source_quote


def _parse_iso_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError:
        return None


def _extract_tickers(item: ActionItemExtraction) -> list[str]:
    tickers = {t.strip().upper() for t in item.mentioned_tickers if t.strip()}
    combined_upper = f"{item.title} {item.source_quote}".upper()
    for known in KNOWN_TICKERS:
        if re.search(rf"\b{re.escape(known)}\b", combined_upper):
            tickers.add(known)
    if "10X TOTAL WORLD" in combined_upper:
        tickers.add("10X TOTAL WORLD")
    return sorted(tickers)


def _tokenize_title(title: str) -> set[str]:
    tokens = re.findall(r"[a-z0-9]+", title.lower())
    return {t for t in tokens if len(t) > 1 and t not in STOPWORDS}


def _find_possible_duplicate(
    title: str,
    tickers: list[str],
    existing_items: list[dict[str, Any]],
    source_quote: str = "",
) -> Optional[int]:
    if not existing_items:
        return None

    candidate_title_tokens = _tokenize_title(title)
    candidate_quote_norm = _normalize_text(source_quote)
    candidate_quote_tokens = _tokenize_title(source_quote)
    if not candidate_title_tokens and not candidate_quote_tokens:
        return None
    candidate_tickers = {t.upper() for t in tickers}

    best_id: Optional[int] = None
    best_score = 0.0

    for existing in existing_items:
        if existing.get("is_done"):
            continue

        existing_tickers = {
            str(t).upper() for t in (existing.get("mentioned_tickers") or [])
        }
        shares_ticker = bool(candidate_tickers & existing_tickers)
        threshold = 0.45 if shares_ticker else 0.60

        title_score = 0.0
        existing_title_tokens = _tokenize_title(str(existing.get("title", "")))
        if candidate_title_tokens and existing_title_tokens:
            title_score = len(candidate_title_tokens & existing_title_tokens) / len(
                candidate_title_tokens | existing_title_tokens
            )

        quote_score = 0.0
        existing_quote_raw = str(existing.get("source_quote") or "")
        if existing_quote_raw and candidate_quote_norm:
            existing_quote_norm = _normalize_text(existing_quote_raw)
            if min(len(candidate_quote_norm), len(existing_quote_norm)) >= 12 and (
                candidate_quote_norm == existing_quote_norm
                or candidate_quote_norm in existing_quote_norm
                or existing_quote_norm in candidate_quote_norm
            ):
                quote_score = 1.0
            else:
                existing_quote_tokens = _tokenize_title(existing_quote_raw)
                if candidate_quote_tokens and existing_quote_tokens:
                    quote_score = len(
                        candidate_quote_tokens & existing_quote_tokens
                    ) / len(candidate_quote_tokens | existing_quote_tokens)

        score = max(title_score, quote_score)
        if score >= threshold and score > best_score:
            best_score = score
            best_id = int(existing["id"])

    return best_id


def verify_item(
    item: ActionItemExtraction,
    raw_text: str,
    note_date: date,
    existing_items: Optional[list[dict[str, Any]]] = None,
) -> VerifiedActionItem:
    reasons: list[str] = []
    if item.review_reason and item.review_reason.strip():
        reasons.append(item.review_reason.strip())

    def add_reason(message: str) -> None:
        if message not in reasons:
            reasons.append(message)

    title = item.title.strip()
    action_type = item.action_type
    review_status = item.status_hint
    owner: Optional[str] = item.owner.strip() if item.owner else None

    # 1. Verbatim source quote check
    normalized_raw = _normalize_text(raw_text)
    normalized_quote = _normalize_text(item.source_quote)
    quote_verified = len(normalized_quote) >= 6 and normalized_quote in normalized_raw
    if not quote_verified:
        review_status = "needs_review"
        add_reason("Source quote could not be verified verbatim in raw note")

    # 2. Owner check
    if owner is None or owner.lower() in PLACEHOLDER_OWNERS:
        owner = None
        review_status = "needs_review"
        add_reason("Missing or ambiguous owner")

    # 3. Due date validation
    parsed_due = _parse_iso_date(item.due_date)
    due_date_str = parsed_due.isoformat() if parsed_due else None
    if item.due_date and not parsed_due:
        review_status = "needs_review"
        add_reason(f"Invalid due date format from AI: '{item.due_date}'")
    if item.raw_date_phrase and due_date_str is None:
        review_status = "needs_review"
        add_reason(f"Vague deadline: '{item.raw_date_phrase}'")

    # 4. Market-timing / panic phrasing guardrail
    combined_lower = _normalize_text(f"{title} {item.source_quote}")
    if any(phrase in combined_lower for phrase in TIMING_PHRASES):
        action_type = "thesis_check"
        review_status = "needs_review"
        if DIRECTIVE_TITLE_PREFIX.search(title):
            title = f"Review long-term plan before acting on: {title}"
        add_reason("Market-timing phrasing converted to thesis check (not a sell/pause order)")

    # 5. Stale, undated, or conflicting fund fee/return figures
    enclosing_line = (
        _enclosing_line(raw_text, item.source_quote)
        if quote_verified
        else item.source_quote
    )
    cleaned_metric_text = TAX_PERCENT_PATTERN.sub("", f"{title} {enclosing_line}")
    cleaned_quote = TAX_PERCENT_PATTERN.sub("", item.source_quote)
    if FEE_METRIC_PATTERN.search(cleaned_metric_text):
        parsed_as_of = _parse_iso_date(item.data_as_of_date)
        if parsed_as_of is None:
            review_status = "needs_review"
            add_reason("Undated fund metric — verify against latest Minimum Disclosure Document (MDD)")
        elif (note_date - parsed_as_of).days > 365:
            review_status = "needs_review"
            add_reason(
                f"Stale fund metric (as of {parsed_as_of.isoformat()}) — verify against latest MDD"
            )
        pct_values = set(PERCENT_PATTERN.findall(cleaned_quote))
        if len(pct_values) >= 2:
            review_status = "needs_review"
            add_reason(
                f"Multiple fee/metric figures cited ({', '.join(sorted(pct_values))}) — confirm current figure"
            )

    # 6. Index overlap guardrail
    tickers = _extract_tickers(item)
    ticker_set = set(tickers)
    for left, right in KNOWN_OVERLAP_PAIRS:
        if left in ticker_set and right in ticker_set:
            review_status = "needs_review"
            add_reason(f"Potential US equity index overlap between {left} and {right}")

    # 7. SA TFSA rule/cap enactment ambiguity check
    if item.bucket == "standard_bank_tfsa" and TFSA_AMBIGUITY_PATTERN.search(item.source_quote):
        review_status = "needs_review"
        add_reason("Confirm current SARS TFSA cap/enactment status and combined provider total before topping up")

    # 8. Cross-note duplicate hint (never auto-merges)
    possible_duplicate_of = _find_possible_duplicate(
        title=title,
        tickers=tickers,
        existing_items=existing_items or [],
        source_quote=item.source_quote,
    )

    return VerifiedActionItem(
        title=title,
        bucket=item.bucket,
        action_type=action_type,
        horizon_tag=item.horizon_tag,
        owner=owner,
        due_date=due_date_str,
        raw_date_phrase=item.raw_date_phrase,
        data_as_of_date=item.data_as_of_date,
        priority=item.priority,
        review_status=review_status,
        review_reason="; ".join(reasons) if reasons else None,
        source_quote=item.source_quote.strip(),
        quote_verified=quote_verified,
        mentioned_tickers=tickers,
        possible_duplicate_of=possible_duplicate_of,
    )


def verify_extraction(
    extraction: NoteExtraction,
    raw_text: str,
    note_date: date,
    existing_items: Optional[list[dict[str, Any]]] = None,
) -> list[VerifiedActionItem]:
    return [
        verify_item(item, raw_text=raw_text, note_date=note_date, existing_items=existing_items)
        for item in extraction.items
    ]