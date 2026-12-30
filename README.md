# ThesisInbox

A local-first, full-stack AI organiser for South African long-term investors. Paste messy research notes, ETF comparisons, podcast takeaways, or voice-note transcripts and turn them into structured, quote-verified action items routed across your TFSA, taxable, ETF due diligence, retirement, and portfolio-admin buckets—without giving financial advice or letting unverified LLM outputs slip straight into your task list.

> **Status (30 December 2026):** Full-stack local app, deterministic verifier tests (`9/9` passing), SQLite demo seeding, and live Gemini API extraction tests (`gemini-3.1-flash-lite`) across Samples `01`–`04` are running cleanly. Final step remaining before the 8 January 2027 submission: record and link the short demo walkthrough video.
>
> **Demo Video:** _Pending final recording before 8 January 2027._

> **Disclaimer:** ThesisInbox is a personal research and portfolio-administration tool, not a financial advisor. It never issues buy, sell, or pause instructions and never replaces official Minimum Disclosure Documents (MDDs) or SARS legislation.

---

## What It Does

* **Structured extraction with Gemini (`gemini-3.1-flash-lite`):** Converts raw notes into a 2–3 bullet summary, structured action items, and a count of skipped banter/filler lines.
* **Deterministic guardrails before anything hits `Ready`:** Every AI-extracted item passes through `backend/app/verifier.py`. Anything with an unverified quote, missing owner, vague deadline, market-timing panic phrasing, undated/stale/conflicting fund fee metric, index overlap, or TFSA cap ambiguity is automatically held in **Needs Review** with plain-English warning reasons.
* **SA tax-year context bar:** Displays the TFSA tax-year cut-off (`2027-02-28`), editable annual cap reference notes (`R36,000` vs `R46,000` while Bill B34—2026 awaits final enactment), and future Retirement Annuity (RA) reference limits (`27.5%` capped at `R430,000/yr`), noting explicitly that it is not synced to Standard Bank.
* **Unified Portfolio Board:** Aggregates open tasks across saved notes with search (`ticker` or keyword), status tabs (`Needs Review`, `Ready`, `Due Soon`, `All Open`, `Done`), bucket filters, expandable verbatim source quotes, inline `Assign Me` / `Confirm Ready` / `Edit` / `Delete` actions, and non-destructive duplicate hints (`May match item #...`).

### Portfolio Buckets

| Bucket Key | UI Label | Scope |
| --- | --- | --- |
| `standard_bank_tfsa` | Standard Bank TFSA | TFSA limits, deposits, withdrawals, IT3(s), tax-year deadlines |
| `easyequities_taxable` | EasyEquities (Taxable) | Non-TFSA ETF/equity holdings, CGT, dividend withholding tax, statements |
| `etf_due_diligence` | ETF Due Diligence | TER/TC/TIC audits, MDDs, factsheets, index overlap comparisons |
| `retirement_long_term` | Retirement / RA | Retirement Annuity (RA) or employer-fund planning |
| `portfolio_admin` | Portfolio Admin | Platform fees, emergency-fund buffer, recurring review cadence |

---

## Deterministic Verifier Guardrails (`backend/app/verifier.py`)

1. **Verbatim source quote check:** Normalises typography/whitespace and verifies that `source_quote` (minimum 6 characters) is an exact substring of the raw note. Sets `quote_verified=True` only on an exact match.
2. **Owner enforcement:** Treats blank or placeholder owners (`someone`, `anyone`, `tbd`, `unknown`, `n/a`, `none`, `unassigned`, `me/someone`) as `None` (`Unassigned`) and routes the item to `needs_review`.
3. **Date validation:** Validates ISO `YYYY-MM-DD` `due_date` strings and flags unresolved vague phrases (e.g. `soon`, `next payday`, `next quarter`) in `needs_review`.
4. **Market-timing & panic phrasing filter:** Converts phrases like `"pause my monthly debit order"`, `"wait for a crash"`, or `"sell half"` into a neutral `thesis_check` in `needs_review` and wraps directive title prefixes (`pause`, `stop`, `sell`, `exit`, `halt`, `delay`).
5. **Undated, stale, or conflicting fund metrics:** Inspects the enclosing raw-note bullet (not only a shortened `source_quote`) via `_enclosing_line()` so dropped adjacent sentences cannot hide `TER`, `TC`, `TIC`, fees, yields, or returns. Capped on long single-paragraph transcripts (> 350 chars) to avoid cross-topic bleed. Exempts statutory SA tax rates (`dividend withholding tax`, `withholding tax`, `DWT`, `CGT`, `VAT`) via `TAX_PERCENT_PATTERN`. Flags metrics without `data_as_of_date`, metrics older than 365 days relative to `note_date`, and quotes citing multiple distinct percentages.
6. **Index overlap warnings:** Flags known US/global equity overlap pairs (`STXWDM` / `STX500`, `STXWDM` / `10X TOTAL WORLD`, `STX500` / `10X TOTAL WORLD`).
7. **SA TFSA cap/enactment check:** Flags `standard_bank_tfsa` items mentioning `Bill B34`, `R46,000`, `R36,000`, combined provider totals (`other TFSA`), or withdrawal room rules.
8. **Cross-note duplicate hint (never auto-merges):** Queries open items via `list_open_items_for_dedup()` (including `source_quote`) and compares `max(title_jaccard, quote_jaccard)`—treating substring quote matches (≥ 12 chars) as `1.0`. Threshold is `0.45` when sharing a ticker and `0.60` otherwise.

---

## Tech Stack

* **Backend:** Python (`3.15.2`), FastAPI, Uvicorn, SQLite (`backend/data/thesis_inbox.db`), Google GenAI SDK (`google-genai`), `pytest`
* **AI Model:** `gemini-3.1-flash-lite` (configurable via `GEMINI_MODEL` in `backend/.env`)
* **Frontend:** React, TypeScript, Vite (`http://localhost:5173`)

---

## Project Structure

```text
thesis_inbox/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   └── notes.py
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── extractor.py
│   │   ├── main.py
│   │   ├── prompts.py
│   │   ├── repository.py
│   │   ├── schemas.py
│   │   └── verifier.py
│   ├── scripts/
│   │   └── seed_demo.py
│   ├── tests/
│   │   └── test_verifier.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts
│   │   ├── components/
│   │   │   ├── ActionBoard.tsx
│   │   │   ├── ActionItemCard.tsx
│   │   │   ├── NoteInputPanel.tsx
│   │   │   ├── RecentNotesList.tsx
│   │   │   └── TaxGuardrailBar.tsx
│   │   ├── App.tsx
│   │   ├── index.css
│   │   ├── main.tsx
│   │   ├── types.ts
│   │   └── vite.config.ts
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── samples/
│   ├── 01_etf_comparison_notes.txt
│   ├── 02_voice_note_tfsa_and_ra.txt
│   ├── 03_podcast_notes_market_dip_panic.txt
│   └── 04_*.txt
├── .gitignore
└── README.md
```

---

## Local Setup (Windows / PowerShell)

### 1. Backend

```powershell
Set-Location "C:\Users\smase\Documents\thesis_inbox\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend\.env` and set your own API key (never commit this file):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
FRONTEND_ORIGIN=http://localhost:5173
```

Run the offline verifier tests, seed the demo database (`01` and `04`), and start Uvicorn:

```powershell
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe scripts\seed_demo.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Verify health at `http://127.0.0.1:8000/api/health`—confirm both `"api_key_configured": true` and `"model_configured": true`.

> **Tip:** Uvicorn `--reload` watches `.py` files, not `.env`. Restart Uvicorn after changing `GEMINI_MODEL` or `GEMINI_API_KEY`. If a previous process keeps holding port `8000`, inspect it with `netstat -ano | findstr :8000` and terminate the `LISTENING` PID with `taskkill /PID <PID> /T /F`.

### 2. Frontend

Open a second PowerShell terminal:

```powershell
Set-Location "C:\Users\smase\Documents\thesis_inbox\frontend"
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. The seeded baseline board starts at **`Needs Review 8`**, **`Ready 1`**, **`Due Soon 1`**, **`All Open 9`**, **`Done 0`**.

---

## Tests & Live Sample Runs

### Offline Unit Tests

`.\.venv\Scripts\python.exe -m pytest -v` passes **`9/9` (`0.13s`)**, covering verifier checks including:

* Stale fee date triggers review (`test_stale_fee_date_triggers_review`)
* `STXWDM` + `STX500` overlap flagged (`test_stxwdm_and_stx500_overlap_flagged`)
* TFSA cap ambiguity preserves exact quote and flags review (`test_tfsa_cap_ambiguity_preserves_quote_and_flags_review`)
* Cross-note duplicate hint detection (`test_possible_duplicate_hint_detected`)

### Live Extraction Results (`gemini-3.1-flash-lite`)

| Sample | Source Type | Latest Extraction Split | Observed Highlights |
| --- | --- | --- | --- |
| `01 — ETF Comparison Notes` | Research Notes | `5` items: `0 Ready`, `5 Needs Review` · `1` noise line skipped | Held all unowned/undated/overlapping ETF items in `Needs Review`; duplicate hint linked `10X Total World` and `STXWDM` |
| `02 — Voice Note (TFSA & RA)` | Voice Transcript | `4` items: `1 Ready`, `3 Needs Review` · `2` noise lines skipped | Captured `20 January 2027` deadline in summary, preserved `R46,000` vs `R36,000`, routed TFSA enactment check to `Needs Review` under `Standard Bank TFSA` (`Unassigned`, `Quote verified`) |
| `03 — Podcast Notes (Market Dip)` | Podcast Notes | `3` items: `1 Ready`, `2 Needs Review` · `3` noise lines skipped | Framed pause/sell reactions neutrally as a long-term plan review; EasyEquities tax statements card routed to `Ready` with `2027-01-31` (`"before 31 January 2027"`) |
| `04` (seeded with `01`) | Seeded demo baseline | Clean baseline (`Needs Review 8`, `Ready 1`, `Due Soon 1`, `All Open 9`, `Done 0`) | Includes recurring 6-month reminder (`Ready`, `2027-01-05`), `STXWDM` conflict check, emergency-fund buffer (`"next payday"`), and `STX40` dividend tax check |

---

## AI Failure & Fix Log

* **Model availability & deprecated IDs (resolved):**
  * **Failure:** Initial live requests against `gemini-3.8-flash` hit repeated `503 UNAVAILABLE` high-demand spikes, while `gemini-2.5-flash` and `gemini-2.5-flash-lite` returned `404 NOT_FOUND` (`no longer available to new user`).
  * **Fix:** Probed the models enabled on the active API key and switched `GEMINI_MODEL` in `.env` and `.env.example` to `gemini-3.1-flash-lite`, which responded reliably end-to-end.
* **Sample `01` `STX40` owner inconsistency & quote-narrowing bypass (fixed):**
  * **Failure:** On the first live run of `01_etf_comparison_notes.txt`, `gemini-3.1-flash-lite` returned `1 Ready, 4 Needs Review`. It assigned `owner="Me"` to the unowned `STX40` bullet (*"Look at whether dividend-paying SA funds..."*) and quoted only the second sentence, dropping the preceding `0.10% TER, 0.05% TC, 0.15% TIC` sentence. Because that narrowed quote was still a valid verbatim substring, it passed `Quote verified` and slipped into **`Ready`** with `No firm date`, no undated-metric warning, and no duplicate link against seeded `Note #1` (despite sharing the exact same quote). A second unpatched run of identical text returned `0 Ready, 5 Needs Review`, confirming LLM non-determinism.
  * **Fix:**
    1. Updated `backend/app/prompts.py` to exclude bare imperatives (`"look at"`, `"double-check"`, `"check"`, `"compare"`, `"pull"`) from `owner="Me"`, instruct the model to quote full bullets, and add a cross-account bucket tie-breaker.
    2. Updated `backend/app/verifier.py` with `_enclosing_line()` so fee-metric checks inspect the enclosing raw-note bullet (not only `source_quote`), capping expansion to bullets or lines ≤ 350 chars so single-paragraph voice notes do not bleed unrelated metrics across topics.
    3. Added `TAX_PERCENT_PATTERN` in `verifier.py` to exempt statutory SA tax rates (`20% dividend withholding tax`, `DWT`, `CGT`, `VAT`) from triggering false MDD fee warnings.
    4. Added `source_quote` to `list_open_items_for_dedup()` in `backend/app/repository.py` and updated `_find_possible_duplicate()` to score `max(title_jaccard, quote_jaccard)` (exact/substring quote matches ≥ 12 chars score `1.0`).
  * **Result after fix:** `pytest` passed `9/9` (`0.13s`). Live reruns yielded `0 Ready, 5 Needs Review` on Sample `01`, `1 Ready, 3 Needs Review` on Sample `02`, and `1 Ready, 2 Needs Review` on Sample `03`.

---

## Security & Repository Hygiene

`.gitignore` excludes secrets, local databases, and generated environments:

* `backend/.env`
* `backend/data/thesis_inbox.db`
* `.venv/`
* `node_modules/`

Before committing, double-check that no secret or database file is staged:

```powershell
git status --short | Select-String -Pattern "(\.env$|\.db$|\.venv|node_modules)"
```

---

## Known Limitations & Next Improvements

* **Off-screen live spot-check & demo video:** Verify the scrolled-below-the-fold cards in the browser (`02`'s `2027-01-20` `Ready` card and `Retirement / RA` card keeping `27.5%` / `R430,000`, `03`'s `Thesis Check` and `"next quarter"` cards, and `01`'s `STX40` duplicate pill / `Note #2`'s cleared `20%` tax warning), re-seed with `scripts\seed_demo.py`, and record the demo video link before 8 January 2027.
* **Single-user local SQLite storage:** Designed for local single-investor workflows without authentication, multi-user sync, or brokerage API integration.
* **Retry / fallback resilience:** `extractor.py` surfaces transient API `503` spikes directly; adding bounded exponential backoff and a secondary Flash fallback model list is a planned hardening step.
* **Heuristic regex & overlap checks:** Statutory tax exemptions cover common SA tax labels (`DWT`, `CGT`, `VAT`, `withholding tax`), and `KNOWN_OVERLAP_PAIRS` tracks `STXWDM`, `STX500`, and `10X TOTAL WORLD` manually—new tickers and edge-case phrasing require rule updates.
* **LLM non-determinism:** Identical notes can still produce slightly different titles or splits across calls; the deterministic verifier layer is what keeps safety-critical routing consistent.

---

## License / Author

Built by **Sipho Maseko** — [GitHub](https://github.com/Sipho-Maseko/thesis-inbox)