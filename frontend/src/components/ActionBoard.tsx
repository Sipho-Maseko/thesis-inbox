import { useMemo, useState } from 'react'
import { FolderOpen, Search, X } from 'lucide-react'
import {
  BUCKET_OPTIONS,
  type ActionItem,
  type ActionItemUpdatePayload,
  type BucketType,
  type ItemCounts,
} from '../types'
import { ActionItemCard } from './ActionItemCard'

type StatusTab = 'needs_review' | 'ready' | 'due_soon' | 'all_open' | 'done'

interface ActionBoardProps {
  items: ActionItem[]
  counts: ItemCounts
  selectedNoteId: number | null
  onClearNoteFilter: () => void
  onUpdateItem: (itemId: number, payload: ActionItemUpdatePayload) => Promise<void>
  onDeleteItem: (itemId: number) => Promise<void>
  onSelectNoteFilter: (noteId: number) => void
}

function isDueSoon(dueDate: string | null, days = 35): boolean {
  if (!dueDate) return false
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() + days)
  return dueDate <= cutoff.toISOString().slice(0, 10)
}

export function ActionBoard({
  items,
  counts,
  selectedNoteId,
  onClearNoteFilter,
  onUpdateItem,
  onDeleteItem,
  onSelectNoteFilter,
}: ActionBoardProps) {
  const [activeTab, setActiveTab] = useState<StatusTab>('needs_review')
  const [bucketFilter, setBucketFilter] = useState<BucketType | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(null)

  const itemsById = useMemo(() => {
    const map = new Map<number, ActionItem>()
    for (const item of items) map.set(item.id, item)
    return map
  }, [items])

  const filteredItems = useMemo(() => {
    const needle = searchQuery.trim().toUpperCase()
    return items.filter((item) => {
      if (selectedNoteId !== null && item.note_id !== selectedNoteId) return false
      if (bucketFilter !== 'all' && item.bucket !== bucketFilter) return false

      if (activeTab === 'needs_review' && (item.is_done || item.review_status !== 'needs_review')) {
        return false
      }
      if (activeTab === 'ready' && (item.is_done || item.review_status !== 'ready')) {
        return false
      }
      if (activeTab === 'due_soon' && (item.is_done || !isDueSoon(item.due_date))) {
        return false
      }
      if (activeTab === 'all_open' && item.is_done) return false
      if (activeTab === 'done' && !item.is_done) return false

      if (needle) {
        const haystack = [
          item.title,
          item.source_quote,
          item.owner ?? '',
          ...item.mentioned_tickers,
        ]
          .join(' ')
          .toUpperCase()
        if (!haystack.includes(needle)) return false
      }
      return true
    })
  }, [items, activeTab, bucketFilter, searchQuery, selectedNoteId])

  const handleJumpToItem = (targetId: number) => {
    const target = itemsById.get(targetId)
    if (!target) return
    setBucketFilter('all')
    setSearchQuery('')
    onClearNoteFilter()
    setActiveTab(target.is_done ? 'done' : 'all_open')
    setHighlightedItemId(targetId)

    window.setTimeout(() => {
      const el = document.getElementById(`item-card-${targetId}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)

    window.setTimeout(() => {
      setHighlightedItemId((current) => (current === targetId ? null : current))
    }, 2600)
  }

  const tabs: { id: StatusTab; label: string; count: number }[] = [
    { id: 'needs_review', label: 'Needs Review', count: counts.needs_review },
    { id: 'ready', label: 'Ready', count: counts.ready_open },
    { id: 'due_soon', label: 'Due Soon', count: counts.due_soon },
    { id: 'all_open', label: 'All Open', count: counts.all_open },
    { id: 'done', label: 'Done', count: counts.done },
  ]

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Unified Portfolio Board</h2>
          <p className="text-xs text-slate-500">
            Action items aggregated across every saved note.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ticker or keyword (STXWDM)"
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {tabs.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                  active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Bucket chips */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setBucketFilter('all')}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            bucketFilter === 'all'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          All Buckets
        </button>
        {BUCKET_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setBucketFilter(opt.value)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              bucketFilter === opt.value
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}

        {selectedNoteId !== null && (
          <button
            type="button"
            onClick={onClearNoteFilter}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
          >
            Filtered: Note #{selectedNoteId}
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Cards */}
      <div className="mt-4 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
            <FolderOpen className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No action items match these filters.
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Try switching status tabs, clearing the ticker search, or extracting a new note.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <ActionItemCard
              key={item.id}
              item={item}
              duplicateTitle={
                item.possible_duplicate_of !== null
                  ? itemsById.get(item.possible_duplicate_of)?.title
                  : undefined
              }
              isHighlighted={highlightedItemId === item.id}
              onUpdate={onUpdateItem}
              onDelete={onDeleteItem}
              onJumpToNote={onSelectNoteFilter}
              onJumpToItem={handleJumpToItem}
            />
          ))
        )}
      </div>
    </section>
  )
}