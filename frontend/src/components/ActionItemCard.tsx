import { useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Pencil,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react'
import {
  ACTION_TYPE_LABELS,
  BUCKET_LABELS,
  BUCKET_OPTIONS,
  BUCKET_STYLES,
  type ActionItem,
  type ActionItemUpdatePayload,
  type BucketType,
  type PriorityType,
} from '../types'

interface ActionItemCardProps {
  item: ActionItem
  duplicateTitle?: string
  isHighlighted: boolean
  onUpdate: (itemId: number, payload: ActionItemUpdatePayload) => Promise<void>
  onDelete: (itemId: number) => Promise<void>
  onJumpToNote: (noteId: number) => void
  onJumpToItem: (itemId: number) => void
}

const PRIORITY_STYLES: Record<PriorityType, string> = {
  high: 'bg-rose-50 text-rose-700 border-rose-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function ActionItemCard({
  item,
  duplicateTitle,
  isHighlighted,
  onUpdate,
  onDelete,
  onJumpToNote,
  onJumpToItem,
}: ActionItemCardProps) {
  const [quoteOpen, setQuoteOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState(item.title)
  const [draftBucket, setDraftBucket] = useState<BucketType>(item.bucket)
  const [draftOwner, setDraftOwner] = useState(item.owner ?? '')
  const [draftDueDate, setDraftDueDate] = useState(item.due_date ?? '')
  const [draftPriority, setDraftPriority] = useState<PriorityType>(item.priority)
  const [saving, setSaving] = useState(false)

  const reasons = item.review_reason
    ? item.review_reason
        .split(';')
        .map((r) => r.trim())
        .filter(Boolean)
    : []

  const handleSaveEdit = async () => {
    if (!draftTitle.trim()) return
    setSaving(true)
    try {
      await onUpdate(item.id, {
        title: draftTitle.trim(),
        bucket: draftBucket,
        owner: draftOwner.trim() || null,
        due_date: draftDueDate || null,
        priority: draftPriority,
      })
      setIsEditing(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <article
      id={`item-card-${item.id}`}
      className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
        isHighlighted
          ? 'border-indigo-400 ring-2 ring-indigo-200'
          : item.is_done
          ? 'border-slate-200 opacity-75'
          : item.review_status === 'needs_review'
          ? 'border-amber-200'
          : 'border-slate-200'
      }`}
    >
      {/* Badges row */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className={`rounded-full border px-2 py-0.5 font-medium ${BUCKET_STYLES[item.bucket]}`}
        >
          {BUCKET_LABELS[item.bucket]}
        </span>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
          {ACTION_TYPE_LABELS[item.action_type]}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 font-medium capitalize ${PRIORITY_STYLES[item.priority]}`}
        >
          {item.priority}
        </span>
        {item.quote_verified ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
            <ShieldCheck className="h-3 w-3" />
            Quote verified
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
            <ShieldAlert className="h-3 w-3" />
            Quote unverified
          </span>
        )}
        {item.mentioned_tickers.map((ticker) => (
          <span
            key={ticker}
            className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white"
          >
            {ticker}
          </span>
        ))}
      </div>

      {/* Main row or inline editor */}
      {!isEditing ? (
        <div className="mt-3 flex items-start gap-3">
          <button
            type="button"
            onClick={() => void onUpdate(item.id, { is_done: !item.is_done })}
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
              item.is_done
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-transparent hover:border-emerald-500'
            }`}
            aria-label={item.is_done ? 'Mark as open' : 'Mark as done'}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <div className="min-w-0 flex-1">
            <h3
              className={`text-sm font-semibold leading-snug ${
                item.is_done ? 'text-slate-500 line-through' : 'text-slate-900'
              }`}
            >
              {item.title}
            </h3>

            {/* Metadata */}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {item.owner ? (
                  <span className="font-medium text-slate-800">{item.owner}</span>
                ) : (
                  <span className="font-medium text-amber-700">Unassigned</span>
                )}
              </span>

              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {item.due_date ? (
                  <span className="font-medium text-slate-800">{item.due_date}</span>
                ) : (
                  <span className="text-slate-500">No firm date</span>
                )}
                {item.raw_date_phrase && (
                  <span className="text-[11px] italic text-slate-500">
                    (“{item.raw_date_phrase}”)
                  </span>
                )}
              </span>

              {item.data_as_of_date && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock className="h-3 w-3" />
                  Metric as of {item.data_as_of_date}
                </span>
              )}

              <button
                type="button"
                onClick={() => onJumpToNote(item.note_id)}
                className="text-[11px] text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
              >
                Note #{item.note_id}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-[11px] font-medium text-slate-600">
              Bucket
              <select
                value={draftBucket}
                onChange={(e) => setDraftBucket(e.target.value as BucketType)}
                className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {BUCKET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-medium text-slate-600">
              Priority
              <select
                value={draftPriority}
                onChange={(e) => setDraftPriority(e.target.value as PriorityType)}
                className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label className="text-[11px] font-medium text-slate-600">
              Owner
              <input
                type="text"
                placeholder="e.g. Me"
                value={draftOwner}
                onChange={(e) => setDraftOwner(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-[11px] font-medium text-slate-600">
              Due Date
              <input
                type="date"
                value={draftDueDate}
                onChange={(e) => setDraftDueDate(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              />
            </label>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveEdit()}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              Save changes
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Review reason warning banner */}
      {item.review_status === 'needs_review' && reasons.length > 0 && !item.is_done && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <div className="flex items-center gap-1.5 font-semibold text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Flagged by verifier — review before acting
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-amber-800">
            {reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Cross-note duplicate hint */}
      {item.possible_duplicate_of !== null && (
        <button
          type="button"
          onClick={() => onJumpToItem(item.possible_duplicate_of as number)}
          className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100"
        >
          <Copy className="h-3 w-3 shrink-0" />
          May match item #{item.possible_duplicate_of}
          {duplicateTitle ? `: “${duplicateTitle.slice(0, 52)}${duplicateTitle.length > 52 ? '…' : ''}”` : ''}
        </button>
      )}

      {/* Expandable verbatim source quote */}
      {quoteOpen && (
        <blockquote className="mt-3 rounded-xl border-l-2 border-slate-400 bg-slate-50 px-3 py-2 text-xs italic leading-relaxed text-slate-700">
          “{item.source_quote}”
        </blockquote>
      )}

      {/* Card footer controls */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
        <button
          type="button"
          onClick={() => setQuoteOpen((open) => !open)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        >
          {quoteOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {quoteOpen ? 'Hide quote' : 'Source quote'}
        </button>

        {!item.owner && !item.is_done && (
          <button
            type="button"
            onClick={() => void onUpdate(item.id, { owner: 'Me' })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <User className="h-3 w-3" />
            Assign Me
          </button>
        )}

        {item.review_status === 'needs_review' && !item.is_done && (
          <button
            type="button"
            onClick={() =>
              void onUpdate(item.id, { review_status: 'ready', review_reason: null })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirm Ready
          </button>
        )}

        {!isEditing && (
          <button
            type="button"
            onClick={() => {
              setDraftTitle(item.title)
              setDraftBucket(item.bucket)
              setDraftOwner(item.owner ?? '')
              setDraftDueDate(item.due_date ?? '')
              setDraftPriority(item.priority)
              setIsEditing(true)
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (window.confirm('Delete this action item?')) {
              void onDelete(item.id)
            }
          }}
          className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
        >
          <Trash2 className="h-3 w-3" />
          Delete
        </button>
      </div>
    </article>
  )
}