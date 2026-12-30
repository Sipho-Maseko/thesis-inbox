# ThesisInbox

An AI-assisted research and portfolio-admin organiser for South African long-term investors. Paste messy reading notes, voice transcripts, podcast summaries, or quarterly check-ins, and ThesisInbox extracts structured summaries and actionable tasks—while running every AI-extracted item through a deterministic Python verifier so nothing slips through silently.

Built specifically for calm, long-horizon investing (ETFs, Tax-Free Savings Accounts, Retirement Annuities, and tax-year admin), deliberately excluding crypto alerts, price-watching noise, and market-timing prompts.

> **Status (29 December 2026 — WIP):** Full-stack local app, offline verifier suite (`9/9` passing), SQLite seeding, and Gemini API health check are working. Live extraction runs on Samples `02` and `03`, the Note #2 seed-quote alignment, and the short demo video are the remaining steps before final submission on 8 January 2027.

---

## Features

* **Structured note extraction:** Uses the Google GenAI SDK (`google-genai`) with Pydantic response schemas (`NoteExtraction`) to turn unstructured text into a 2–3 bullet summary, tickers/accounts, skipped-noise count, and structured action items.
* **Deterministic Python verifier (`backend/app/verifier.py`):** Checks every extracted item locally before saving to SQLite (no extra LLM tokens spent). Anything questionable is forced into **Needs Review** with explicit reasons instead of **Ready**.
* **Five South African portfolio buckets:**
  * `Standard Bank TFSA` — contribution caps, deposits, withdrawals, IT3(s), tax-year deadlines
  * `EasyEquities (Taxable)` — non-TFSA holdings, CGT, dividend withholding tax, annual statements
  * `ETF Due Diligence` — TER/TC/TIC audits, MDDs, factsheets, US index overlap checks
  * `Retirement / RA` — Retirement Annuity and employer-fund planning
  * `Portfolio Admin` — platform fees, emergency-fund checks, recurring review cadence
* **Manual SA tax-year guardrail bar:** Tracks countdown to tax-year end (`2027-02-28`), manual TFSA YTD progress, editable annual cap (default `R46,000` while Bill B34—2026 awaits final enactment, easily toggled back to `R36,000`), and RA deduction cap reference (`27.5%`, capped at `R430,000/yr`).
* **Unified board & source traceability:** Filter by status (`Needs Review`, `Ready`, `Due Soon`, `All Open`, `Done`), bucket, source note, or ticker search (`STXWDM`, `STX500`, `STX40`, etc.). Every card supports inline editing, one-click `Assign Me` / `Confirm Ready`, completion toggles, expandable verbatim source quotes, and clickable duplicate-hint jumps.

---

## Tech Stack

* **Backend:** Python, FastAPI, Pydantic, SQLite, `google-genai`, `python-dotenv`, Uvicorn, `pytest`
* **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`

---

## Running Locally

### Prerequisites
* Python 3.11+ (built and tested on Python 3.15.2 on Windows)
* Node.js 18+ and npm
* A free-tier Gemini API key from Google AI Studio (required only for live `/api/notes/extract` calls—the seeded demo board and `pytest` suite run fully offline)

### 1. Clone the repo
```bash
git clone [https://github.com/Sipho-Maseko/thesis-inbox.git](https://github.com/Sipho-Maseko/thesis-inbox.git)
cd thesis-inbox