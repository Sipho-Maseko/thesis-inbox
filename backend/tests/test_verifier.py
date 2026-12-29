from __future__ import annotations

from datetime import date

from app.schemas import ActionItemExtraction
from app.verifier import verify_item

NOTE_DATE = date(2026, 12, 29)


def test_clean_ready_item_passes_verification() -> None:
    raw = (
        "Good practical reminder though: I must download my EasyEquities "
        "annual tax statements and back them up to Google Drive before 31 January 2027."
    )
    item = ActionItemExtraction(
        title="Download EasyEquities annual tax statements to Drive",
        bucket="easyequities_taxable",
        action_type="admin",
        horizon_tag="annual_tax",
        owner="Me",
        due_date="2027-01-31",
        raw_date_phrase="before 31 January 2027",
        priority="high",
        status_hint="ready",
        source_quote="I must download my EasyEquities annual tax statements and back them up to Google Drive before 31 January 2027.",
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.review_status == "ready"
    assert verified.quote_verified is True
    assert verified.owner == "Me"
    assert verified.due_date == "2027-01-31"
    assert verified.review_reason is None


def test_missing_owner_and_vague_date_force_needs_review() -> None:
    raw = "Still need to pull the factsheets sometime soon."
    item = ActionItemExtraction(
        title="Pull ETF factsheets",
        bucket="etf_due_diligence",
        action_type="admin",
        owner="Someone",
        due_date=None,
        raw_date_phrase="sometime soon",
        status_hint="ready",  # Model tried to mark ready incorrectly
        source_quote="Still need to pull the factsheets sometime soon.",
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.owner is None
    assert verified.review_status == "needs_review"
    assert "owner" in (verified.review_reason or "").lower()
    assert "vague deadline" in (verified.review_reason or "").lower()


def test_hallucinated_quote_fails_verification() -> None:
    raw = "Need to review my emergency fund buffer before increasing contributions."
    item = ActionItemExtraction(
        title="Review emergency fund buffer",
        bucket="portfolio_admin",
        action_type="admin",
        owner="Me",
        status_hint="ready",
        source_quote="I promised to double my monthly deposit next Monday.",
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.quote_verified is False
    assert verified.review_status == "needs_review"
    assert "verbatim" in (verified.review_reason or "").lower()


def test_market_timing_panic_blocked_from_ready_command() -> None:
    raw = (
        "Honestly maybe I should just pause my monthly debit order and wait "
        "for a crash before putting any more money into global equities."
    )
    item = ActionItemExtraction(
        title="Pause monthly debit order until crash",
        bucket="portfolio_admin",
        action_type="admin",
        owner="Me",
        status_hint="ready",  # Model wrongly accepted panic command as ready
        source_quote="pause my monthly debit order and wait for a crash",
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.review_status == "needs_review"
    assert verified.action_type == "thesis_check"
    assert verified.title.startswith("Review long-term plan before acting on:")
    assert "market-timing" in (verified.review_reason or "").lower()


def test_undated_conflicting_fee_metrics_require_mdd_check() -> None:
    raw = "STXWDM: saw 0.35% TER and 0.01% TC on one platform, then another breakdown cited 0.25% TIC."
    item = ActionItemExtraction(
        title="Confirm current STXWDM fee metrics",
        bucket="etf_due_diligence",
        action_type="fee_audit",
        owner="Me",
        data_as_of_date=None,
        status_hint="ready",
        source_quote=raw,
        mentioned_tickers=["STXWDM"],
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.review_status == "needs_review"
    reason = (verified.review_reason or "").lower()
    assert "undated fund metric" in reason
    assert "multiple fee/metric figures" in reason


def test_stale_fee_date_triggers_review() -> None:
    raw = "Old note says STX500 TER is 0.25% as of May 2024."
    item = ActionItemExtraction(
        title="Check STX500 TER",
        bucket="etf_due_diligence",
        action_type="fee_audit",
        owner="Me",
        data_as_of_date="2024-05-01",
        status_hint="ready",
        source_quote=raw,
        mentioned_tickers=["STX500"],
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.review_status == "needs_review"
    assert "stale fund metric" in (verified.review_reason or "").lower()


def test_stxwdm_and_stx500_overlap_flagged() -> None:
    raw = "Compare actual US large-cap overlap between STXWDM and STX500."
    item = ActionItemExtraction(
        title="Compare STXWDM and STX500 overlap",
        bucket="etf_due_diligence",
        action_type="overlap_check",
        owner="Me",
        status_hint="ready",
        source_quote=raw,
        mentioned_tickers=["STXWDM", "STX500"],
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.review_status == "needs_review"
    assert "overlap between stxwdm and stx500" in (verified.review_reason or "").lower()


def test_tfsa_cap_ambiguity_preserves_quote_and_flags_review() -> None:
    raw = "Verify whether the R46,000 limit from Bill B34 of 2026 is officially enacted yet or stay conservative against R36,000."
    item = ActionItemExtraction(
        title="Verify Bill B34 TFSA annual cap status",
        bucket="standard_bank_tfsa",
        action_type="contribution_check",
        owner="Me",
        status_hint="ready",
        source_quote=raw,
    )
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE)

    assert verified.review_status == "needs_review"
    assert "R46,000" in verified.source_quote
    assert "sars tfsa cap" in (verified.review_reason or "").lower()


def test_possible_duplicate_hint_detected() -> None:
    raw = "Revisit the STXWDM fee discrepancy and confirm the official MDD date."
    item = ActionItemExtraction(
        title="Check STXWDM fee discrepancy and confirm MDD date",
        bucket="etf_due_diligence",
        action_type="fee_audit",
        owner="Me",
        source_quote=raw,
        mentioned_tickers=["STXWDM"],
    )
    existing = [
        {
            "id": 12,
            "title": "Revisit STXWDM fee discrepancy and verify latest MDD date",
            "mentioned_tickers": ["STXWDM"],
            "is_done": False,
        }
    ]
    verified = verify_item(item, raw_text=raw, note_date=NOTE_DATE, existing_items=existing)

    assert verified.possible_duplicate_of == 12