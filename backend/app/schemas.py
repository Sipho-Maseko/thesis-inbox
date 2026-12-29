from __future__ import annotations

from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field

BucketType = Literal[
    "standard_bank_tfsa",
    "easyequities_taxable",
    "etf_due_diligence",
    "retirement_long_term",
    "portfolio_admin",
]

ActionType = Literal[
    "fee_audit",
    "overlap_check",
    "tax_check",
    "thesis_check",
    "rebalance_review",
    "contribution_check",
    "admin",
]

HorizonTag = Literal[
    "long_term_5y_plus",
    "annual_tax",
    "admin_immediate",
    "unclear",
]

PriorityType = Literal["high", "medium", "low"]
ReviewStatus = Literal["ready", "needs_review"]
SourceType = Literal[
    "research_notes",
    "voice_transcript",
    "podcast_notes",
    "review_followup",
    "general_note",
]


# --- LLM structured output schemas ---

class ActionItemExtraction(BaseModel):
    title: str
    bucket: BucketType
    action_type: ActionType
    horizon_tag: HorizonTag = "unclear"
    owner: Optional[str] = None
    due_date: Optional[str] = None          # YYYY-MM-DD only when unambiguous
    raw_date_phrase: Optional[str] = None   # e.g. "next payday", "before 28 Feb cut-off"
    data_as_of_date: Optional[str] = None   # YYYY-MM-DD attached to any fee/return cited
    priority: PriorityType = "medium"
    status_hint: ReviewStatus = "needs_review"
    review_reason: Optional[str] = None
    source_quote: str                       # Exact verbatim snippet from the raw note
    mentioned_tickers: list[str] = Field(default_factory=list)


class NoteExtraction(BaseModel):
    summary: list[str]                      # 2-3 concise bullet points
    tickers_and_accounts: list[str] = Field(default_factory=list)
    items: list[ActionItemExtraction] = Field(default_factory=list)
    ignored_noise_count: int = Field(default=0, ge=0)


# --- Verifier output ---

class VerifiedActionItem(BaseModel):
    title: str
    bucket: BucketType
    action_type: ActionType
    horizon_tag: HorizonTag
    owner: Optional[str] = None
    due_date: Optional[str] = None
    raw_date_phrase: Optional[str] = None
    data_as_of_date: Optional[str] = None
    priority: PriorityType
    review_status: ReviewStatus
    review_reason: Optional[str] = None
    source_quote: str
    quote_verified: bool
    mentioned_tickers: list[str] = Field(default_factory=list)
    possible_duplicate_of: Optional[int] = None


# --- API request/response schemas ---

class NoteExtractRequest(BaseModel):
    raw_text: str = Field(..., min_length=10, max_length=20000)
    note_date: date
    source_type: SourceType = "general_note"
    title: Optional[str] = Field(default=None, max_length=160)


class ActionItemUpdate(BaseModel):
    title: Optional[str] = None
    bucket: Optional[BucketType] = None
    action_type: Optional[ActionType] = None
    owner: Optional[str] = None
    due_date: Optional[str] = None
    priority: Optional[PriorityType] = None
    review_status: Optional[ReviewStatus] = None
    review_reason: Optional[str] = None
    is_done: Optional[bool] = None


class SettingsUpdate(BaseModel):
    tfsa_annual_cap: Optional[int] = Field(default=None, ge=0, le=500000)
    tfsa_contributed_ytd: Optional[int] = Field(default=None, ge=0, le=500000)
    tax_year_end: Optional[date] = None