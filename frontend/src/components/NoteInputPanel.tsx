import { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, Sparkles, X } from 'lucide-react'
import { fetchSampleDetail } from '../api/client'
import {
  SOURCE_TYPE_OPTIONS,
  type HealthStatus,
  type NoteExtractPayload,
  type NoteExtractResponse,
  type SampleSummary,
  type SourceType,
} from '../types'

interface NoteInputPanelProps {
  samples: SampleSummary[]
  health: HealthStatus | null
  isExtracting: boolean
  error: string | null
  lastExtract: NoteExtractResponse | null
  onExtract: (payload: NoteExtractPayload) => Promise<void>
  onClearError: () => void
  onDismissBanner: () => void
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function NoteInputPanel({
  samples,
  health,
  isExtracting,
  error,
  lastExtract,
  onExtract,
  onClearError,
  onDismissBanner,
}: NoteInputPanelProps) {
  const [selectedSample, setSelectedSample] = useState('')
  const [loadingSample, setLoadingSample] = useState(false)
  const [title, setTitle] = useState('')
  const [noteDate, setNoteDate] = useState(todayIso())
  const [sourceType, setSourceType] = useState<SourceType>('research_notes')
  const [rawText, setRawText] = useState('')

  const apiReady = Boolean(health?.api_key_configured && health?.model_configured)

  const handleLoadSample = async (filename: string) => {
    setSelectedSample(filename)
    if (!filename) return
    setLoadingSample(true)
    onClearError()
    try {
      const detail = await fetchSampleDetail(filename)
      setTitle(detail.label)
      setNoteDate(detail.note_date)
      setSourceType(detail.source_type)
      setRawText(detail.content)
    } catch {
      // Keep UI usable if sample fails to load
    } finally {
      setLoadingSample(false)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (rawText.trim().length < 10 || isExtracting) return
    await onExtract({
      raw_text: rawText.trim(),
      note_date: noteDate,
      source_type: sourceType,
      title: title.trim() || undefined,
    })
  }

  const readyAdded = lastExtract
    ? lastExtract.items.filter((item) => item.review_status === 'ready').length
    : 0
  const reviewAdded = lastExtract
    ? lastExtract.items.filter((item) => item.review_status === 'needs_review').length
    : 0

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Paste Research Note</h2>
          <p className="text-xs text-slate-500">
            Transcripts, ETF comparisons, podcast notes, or check-ins.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            apiReady
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-amber-200 bg-amber-50 text-amber-700'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              apiReady ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {apiReady ? 'Gemini API ready' : 'Add key in backend/.env'}
        </span>
      </div>

      {/* Sample picker */}
      <div className="mt-4">
        <label className="block text-xs font-medium text-slate-600">
          Load a sample note from <code className="text-[11px]">/samples/</code>
        </label>
        <div className="mt-1 flex items-center gap-2">
          <select
            value={selectedSample}
            onChange={(e) => void handleLoadSample(e.target.value)}
            disabled={loadingSample || samples.length === 0}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
          >
            <option value="">— Select sample note —</option>
            {samples.map((sample) => (
              <option key={sample.filename} value={sample.filename}>
                {sample.label}
              </option>
            ))}
          </select>
          {loadingSample && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-500" />}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Optional note title"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-medium text-slate-600">
            Note Date (anchors relative dates)
            <input
              type="date"
              required
              value={noteDate}
              onChange={(e) => setNoteDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Source Type
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as SourceType)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
            >
              {SOURCE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs font-medium text-slate-600">
          Raw Note Text
          <textarea
            required
            minLength={10}
            rows={7}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste messy notes, filler words, self-corrections, or fund comparisons here..."
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
          />
        </label>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1">{error}</div>
            <button
              type="button"
              onClick={onClearError}
              className="text-rose-500 hover:text-rose-800"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {lastExtract && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div className="flex-1 space-y-1">
              <div className="font-semibold">
                Extracted {lastExtract.items.length} action item(s): {readyAdded} Ready, {reviewAdded} Needs Review
                {lastExtract.note.ignored_noise_count > 0 &&
                  ` · ${lastExtract.note.ignored_noise_count} noise line(s) skipped`}
              </div>
              <ul className="list-disc pl-4 text-emerald-700">
                {lastExtract.note.summary.map((bullet, idx) => (
                  <li key={idx}>{bullet}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={onDismissBanner}
              className="text-emerald-600 hover:text-emerald-900"
              aria-label="Dismiss extraction summary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={isExtracting || rawText.trim().length < 10}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isExtracting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Extracting & running Python verifier...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Extract Actions
            </>
          )}
        </button>
      </form>
    </section>
  )
}