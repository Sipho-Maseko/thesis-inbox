import { useState } from 'react'
import { ChevronDown, ChevronUp, FileText, Filter, Trash2 } from 'lucide-react'
import { SOURCE_TYPE_LABELS, type NoteRecord } from '../types'

interface RecentNotesListProps {
  notes: NoteRecord[]
  selectedNoteId: number | null
  onSelectNoteFilter: (noteId: number | null) => void
  onDeleteNote: (noteId: number) => Promise<void>
}

export function RecentNotesList({
  notes,
  selectedNoteId,
  onSelectNoteFilter,
  onDeleteNote,
}: RecentNotesListProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [rawOpenId, setRawOpenId] = useState<number | null>(null)

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900">
            Saved Notes ({notes.length})
          </h2>
        </div>
        {selectedNoteId !== null && (
          <button
            type="button"
            onClick={() => onSelectNoteFilter(null)}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            Show all notes
          </button>
        )}
      </div>

      {notes.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          No notes saved yet. Paste a note above or run <code>seed_demo.py</code>.
        </p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {notes.map((note) => {
            const isExpanded = expandedId === note.id
            const isRawOpen = rawOpenId === note.id
            const isFiltered = selectedNoteId === note.id

            return (
              <div
                key={note.id}
                className={`rounded-xl border p-3 transition ${
                  isFiltered
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : note.id)}
                    className="flex-1 text-left"
                  >
                    <div className="text-sm font-medium text-slate-900">
                      {note.title || `Note #${note.id}`}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                      <span>{note.note_date}</span>
                      <span>·</span>
                      <span>{SOURCE_TYPE_LABELS[note.source_type]}</span>
                      <span>·</span>
                      <span>{note.item_count ?? 0} item(s)</span>
                      {note.ignored_noise_count > 0 && (
                        <>
                          <span>·</span>
                          <span>{note.ignored_noise_count} noise skipped</span>
                        </>
                      )}
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : note.id)}
                      className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                      aria-label="Toggle note details"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-2.5 text-xs">
                    {note.summary.length > 0 && (
                      <ul className="list-disc space-y-1 pl-4 text-slate-700">
                        {note.summary.map((bullet, idx) => (
                          <li key={idx}>{bullet}</li>
                        ))}
                      </ul>
                    )}

                    {note.tickers_and_accounts.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {note.tickers_and_accounts.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {isRawOpen && (
                      <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-slate-700">
                        {note.raw_text}
                      </pre>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectNoteFilter(isFiltered ? null : note.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Filter className="h-3 w-3" />
                        {isFiltered ? 'Clear note filter' : 'Filter tasks'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRawOpenId(isRawOpen ? null : note.id)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {isRawOpen ? 'Hide raw note' : 'View raw note'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this note and its extracted action items?')) {
                            void onDeleteNote(note.id)
                          }
                        }}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}