from __future__ import annotations

import sys
from datetime import date
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import SAMPLES_DIR  # noqa: E402
from app.repository import (  # noqa: E402
    list_open_items_for_dedup,
    reset_db,
    save_note_with_items,
)
from app.schemas import ActionItemExtraction, NoteExtraction  # noqa: E402
from app.verifier import verify_extraction  # noqa: E402


def _read_sample(filename: str) -> str:
    path = SAMPLES_DIR / filename
    if not path.exists():
        raise SystemExit(f"Missing sample file: {path}")
    text = path.read_text(encoding="utf-8").strip()
    if not text:
        raise SystemExit(
            f"Sample file is empty: {path}. Save the sample text before running seed_demo.py."
        )
    return text


def main() -> None:
    reset_db()

    # Sample 01 — ETF comparison notes (seeded 2026-12-27)
    raw_01 = _read_sample("01_etf_comparison_notes.txt")
    date_01 = date(2026, 12, 27)
    extraction_01 = NoteExtraction(
        summary=[
            "Compares STXWDM, STX500, 10X Total World, and STX40 fees and structures.",
            "Highlights a fee discrepancy for STXWDM (0.35% TER / 0.01% TC vs 0.25% TIC).",
            "Flags open questions on US equity overlap and SA dividend tax wrapper placement.",
        ],
        tickers_and_accounts=["STXWDM", "STX500", "10X Total World", "STX40", "TFSA", "EasyEquities"],
        ignored_noise_count=1,
        items=[
            ActionItemExtraction(
                title="Confirm current STXWDM fee figures and official MDD date",
                bucket="etf_due_diligence",
                action_type="fee_audit",
                horizon_tag="long_term_5y_plus",
                owner=None,
                due_date=None,
                data_as_of_date=None,
                priority="high",
                status_hint="needs_review",
                source_quote=(
                    "Satrix MSCI World Feeder (STXWDM): saw 0.35% TER and 0.01% TC on one "
                    "platform, then another breakdown cited 0.25% TIC. Need to check the "
                    "latest Minimum Disclosure Document (MDD) to confirm which figure is "
                    "current and what date it is from."
                ),
                mentioned_tickers=["STXWDM"],
            ),
            ActionItemExtraction(
                title="Compare US large-cap overlap between STXWDM and STX500",
                bucket="etf_due_diligence",
                action_type="overlap_check",
                horizon_tag="long_term_5y_plus",
                owner=None,
                due_date=None,
                priority="medium",
                status_hint="needs_review",
                source_quote=(
                    "Someone should compare actual US large-cap overlap % between STXWDM "
                    "and STX500 so I don't think buying both equals diversification."
                ),
                mentioned_tickers=["STXWDM", "STX500"],
            ),
            ActionItemExtraction(
                title="Compare 10X Total World emerging markets weight vs STXWDM",
                bucket="etf_due_diligence",
                action_type="fee_audit",
                horizon_tag="long_term_5y_plus",
                owner=None,
                due_date=None,
                priority="medium",
                status_hint="needs_review",
                source_quote=(
                    "10X Total World Stock Tracker Feeder Fund: targeting around 0.29% TER — "
                    "double-check emerging markets weight vs STXWDM."
                ),
                mentioned_tickers=["STXWDM", "10X TOTAL WORLD"],
            ),
            ActionItemExtraction(
                title="Compare STX40 quarterly dividends in TFSA vs EasyEquities taxable",
                bucket="easyequities_taxable",
                action_type="tax_check",
                horizon_tag="annual_tax",
                owner=None,
                due_date=None,
                priority="medium",
                status_hint="needs_review",
                source_quote=(
                    "Look at whether dividend-paying SA funds make more sense inside TFSA "
                    "or EasyEquities taxable."
                ),
                mentioned_tickers=["STX40"],
            ),
            ActionItemExtraction(
                title="Pull ETF factsheets",
                bucket="etf_due_diligence",
                action_type="admin",
                horizon_tag="unclear",
                owner=None,
                due_date=None,
                raw_date_phrase="sometime soon",
                priority="low",
                status_hint="needs_review",
                source_quote="Still need to pull the factsheets sometime soon.",
            ),
        ],
    )
    verified_01 = verify_extraction(extraction_01, raw_01, date_01, existing_items=[])
    save_note_with_items(
        title="01 — ETF Comparison Notes (Demo Seed)",
        raw_text=raw_01,
        note_date=date_01.isoformat(),
        source_type="research_notes",
        summary=extraction_01.summary,
        tickers_and_accounts=extraction_01.tickers_and_accounts,
        ignored_noise_count=extraction_01.ignored_noise_count,
        verified_items=verified_01,
    )

    # Sample 04 — Quarterly review follow-up (seeded 2026-12-29)
    raw_04 = _read_sample("04_quarterly_review_followup.txt")
    date_04 = date(2026, 12, 29)
    extraction_04 = NoteExtraction(
        summary=[
            "Follows up on the STXWDM fee discrepancy and STX40 dividend tax impact.",
            "Adds an emergency-fund check before raising monthly ETF contributions.",
            "Establishes a calm 6-month portfolio review cadence.",
        ],
        tickers_and_accounts=["STXWDM", "STX40", "Standard Bank TFSA", "EasyEquities"],
        ignored_noise_count=0,
        items=[
            ActionItemExtraction(
                title="Revisit STXWDM fee discrepancy and official MDD date",
                bucket="etf_due_diligence",
                action_type="fee_audit",
                horizon_tag="long_term_5y_plus",
                owner="Me",
                due_date=None,
                priority="high",
                status_hint="needs_review",
                source_quote=(
                    "Revisit the STXWDM fee discrepancy (0.35% TER vs 0.25% TIC) and update "
                    "my comparison sheet with the official MDD date."
                ),
                mentioned_tickers=["STXWDM"],
            ),
            ActionItemExtraction(
                title="Confirm 20% dividend withholding tax impact on STX40 outside TFSA",
                bucket="standard_bank_tfsa",
                action_type="tax_check",
                horizon_tag="long_term_5y_plus",
                owner=None,
                due_date=None,
                priority="medium",
                status_hint="needs_review",
                source_quote=(
                    "Check STX40 quarterly dividends inside EasyEquities taxable vs Standard "
                    "Bank TFSA — specifically confirm how the 20% dividend withholding tax "
                    "affects long-term compounding outside the TFSA."
                ),
                mentioned_tickers=["STX40"],
            ),
            ActionItemExtraction(
                title="Review emergency-fund buffer before increasing ETF contributions",
                bucket="portfolio_admin",
                action_type="contribution_check",
                horizon_tag="admin_immediate",
                owner="Me",
                due_date=None,
                raw_date_phrase="next payday",
                priority="high",
                status_hint="needs_review",
                source_quote=(
                    "I should review my emergency-fund buffer before increasing any monthly "
                    "ETF contribution next payday."
                ),
            ),
            ActionItemExtraction(
                title="Set recurring 6-month portfolio plan calendar reminder",
                bucket="portfolio_admin",
                action_type="admin",
                horizon_tag="long_term_5y_plus",
                owner="Me",
                due_date="2027-01-05",
                priority="medium",
                status_hint="ready",
                source_quote=(
                    "Set a recurring calendar reminder to review my portfolio plan every "
                    "6 months instead of checking prices every week."
                ),
            ),
        ],
    )
    existing_open = list_open_items_for_dedup()
    verified_04 = verify_extraction(extraction_04, raw_04, date_04, existing_items=existing_open)
    save_note_with_items(
        title="04 — Quarterly Review Follow-up (Demo Seed)",
        raw_text=raw_04,
        note_date=date_04.isoformat(),
        source_type="review_followup",
        summary=extraction_04.summary,
        tickers_and_accounts=extraction_04.tickers_and_accounts,
        ignored_noise_count=extraction_04.ignored_noise_count,
        verified_items=verified_04,
    )

    print("Seeded 2 demo notes (01 and 04) into backend/data/thesis_inbox.db")


if __name__ == "__main__":
    main()