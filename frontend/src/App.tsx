import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react'
import {
  deleteItem,
  deleteNote,
  extractNote,
  fetchHealth,
  fetchItems,
  fetchNotes,
  fetchSamples,
  fetchSettings,
  updateItem,
  updateSettings,
} from './api/client'
import { ActionBoard } from './components/ActionBoard'
import { NoteInputPanel } from './components/NoteInputPanel'
import { RecentNotesList } from './components/RecentNotesList'
import { TaxGuardrailBar } from './components/TaxGuardrailBar'
import type {
  ActionItem,
  ActionItemUpdatePayload,
  HealthStatus,
  ItemCounts,
  NoteExtractPayload,
  NoteExtractResponse,
  NoteRecord,
  SampleSummary,
  SettingsData,
  SettingsUpdatePayload,
} from './types'

const EMPTY_COUNTS: ItemCounts = {
  needs_review: 0,
  ready_open: 0,
  all_open: 0,
  due_soon: 0,
  done: 0,
  notes_total: 0,
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [samples, setSamples] = useState<SampleSummary[]>([])
  const [settings, setSettings] = useState<SettingsData | null>(null)
  const [notes, setNotes] = useState<NoteRecord[]>([])
  const [items, setItems] = useState<ActionItem[]>([])
  const [counts, setCounts] = useState<ItemCounts>(EMPTY_COUNTS)

  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [isExtracting, setIsExtracting] = useState(false)
  const [extractError, setExtractError] = useState<string | null>(null)
  const [lastExtract, setLastExtract] = useState<NoteExtractResponse | null>(null)
  const [isSavingSettings, setIsSavingSettings] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [healthRes, samplesRes, settingsRes, notesRes, itemsRes] = await Promise.all([
        fetchHealth(),
        fetchSamples(),
        fetchSettings(),
        fetchNotes(),
        fetchItems(),
      ])
      setHealth(healthRes)
      setSamples(samplesRes)
      setSettings(settingsRes)
      setNotes(notesRes)
      setItems(itemsRes.items)
      setCounts(itemsRes.counts)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load data from API.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleExtract = async (payload: NoteExtractPayload) => {
    setIsExtracting(true)
    setExtractError(null)
    setLastExtract(null)
    try {
      const result = await extractNote(payload)
      setLastExtract(result)
      const [notesRes, itemsRes] = await Promise.all([fetchNotes(), fetchItems()])
      setNotes(notesRes)
      setItems(itemsRes.items)
      setCounts(itemsRes.counts)
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Extraction failed.')
    } finally {
      setIsExtracting(false)
    }
  }

  const handleUpdateItem = async (
    itemId: number,
    payload: ActionItemUpdatePayload
  ) => {
    const res = await updateItem(itemId, payload)
    setItems((prev) => prev.map((item) => (item.id === itemId ? res.item : item)))
    setCounts(res.counts)
  }

  const handleDeleteItem = async (itemId: number) => {
    const res = await deleteItem(itemId)
    setItems((prev) => prev.filter((item) => item.id !== itemId))
    setCounts(res.counts)
    const notesRes = await fetchNotes()
    setNotes(notesRes)
  }

  const handleDeleteNote = async (noteId: number) => {
    await deleteNote(noteId)
    if (selectedNoteId === noteId) setSelectedNoteId(null)
    const [notesRes, itemsRes] = await Promise.all([fetchNotes(), fetchItems()])
    setNotes(notesRes)
    setItems(itemsRes.items)
    setCounts(itemsRes.counts)
  }

  const handleSaveSettings = async (payload: SettingsUpdatePayload) => {
    setIsSavingSettings(true)
    try {
      const updated = await updateSettings(payload)
      setSettings(updated)
    } finally {
      setIsSavingSettings(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                ThesisInbox
              </h1>
              <p className="text-xs text-slate-500">
                AI organiser for long-term South African investment research — no trading hype, no silent guessing.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {loadError && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        <TaxGuardrailBar
          settings={settings}
          counts={counts}
          isSaving={isSavingSettings}
          onSaveSettings={handleSaveSettings}
        />

        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-5">
            <NoteInputPanel
              samples={samples}
              health={health}
              isExtracting={isExtracting}
              error={extractError}
              lastExtract={lastExtract}
              onExtract={handleExtract}
              onClearError={() => setExtractError(null)}
              onDismissBanner={() => setLastExtract(null)}
            />
            <RecentNotesList
              notes={notes}
              selectedNoteId={selectedNoteId}
              onSelectNoteFilter={setSelectedNoteId}
              onDeleteNote={handleDeleteNote}
            />
          </div>

          <div className="lg:col-span-7">
            <ActionBoard
              items={items}
              counts={counts}
              selectedNoteId={selectedNoteId}
              onClearNoteFilter={() => setSelectedNoteId(null)}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
              onSelectNoteFilter={setSelectedNoteId}
            />
          </div>
        </div>
      </main>
    </div>
  )
}