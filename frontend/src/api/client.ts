import type {
  ActionItem,
  ActionItemUpdatePayload,
  BucketType,
  HealthStatus,
  ItemCounts,
  NoteExtractPayload,
  NoteExtractResponse,
  NoteRecord,
  ReviewStatus,
  SampleDetail,
  SampleSummary,
  SettingsData,
  SettingsUpdatePayload,
} from '../types'

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    })
  } catch {
    throw new Error(
      `Could not reach the backend at ${API_BASE}. Make sure Uvicorn is running.`
    )
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { detail?: string }
      if (body.detail) {
        message = body.detail
      }
    } catch {
      // Keep fallback message when body is not JSON
    }
    throw new Error(message)
  }

  return (await response.json()) as T
}

export function fetchHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/api/health')
}

export async function fetchSamples(): Promise<SampleSummary[]> {
  const data = await request<{ samples: SampleSummary[] }>('/api/samples')
  return data.samples
}

export function fetchSampleDetail(filename: string): Promise<SampleDetail> {
  return request<SampleDetail>(`/api/samples/${encodeURIComponent(filename)}`)
}

export function extractNote(
  payload: NoteExtractPayload
): Promise<NoteExtractResponse> {
  return request<NoteExtractResponse>('/api/notes/extract', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function fetchNotes(): Promise<NoteRecord[]> {
  const data = await request<{ notes: NoteRecord[] }>('/api/notes')
  return data.notes
}

export function deleteNote(
  noteId: number
): Promise<{ deleted: boolean; id: number; counts: ItemCounts }> {
  return request(`/api/notes/${noteId}`, { method: 'DELETE' })
}

export interface FetchItemsFilters {
  review_status?: ReviewStatus
  bucket?: BucketType
  is_done?: boolean
  due_soon_days?: number
  ticker?: string
  note_id?: number
}

export function fetchItems(
  filters?: FetchItemsFilters
): Promise<{ items: ActionItem[]; counts: ItemCounts }> {
  const params = new URLSearchParams()
  if (filters?.review_status) params.set('review_status', filters.review_status)
  if (filters?.bucket) params.set('bucket', filters.bucket)
  if (filters?.is_done !== undefined) params.set('is_done', String(filters.is_done))
  if (filters?.due_soon_days !== undefined) {
    params.set('due_soon_days', String(filters.due_soon_days))
  }
  if (filters?.ticker) params.set('ticker', filters.ticker)
  if (filters?.note_id !== undefined) params.set('note_id', String(filters.note_id))

  const query = params.toString()
  return request(`/api/items${query ? `?${query}` : ''}`)
}

export function updateItem(
  itemId: number,
  payload: ActionItemUpdatePayload
): Promise<{ item: ActionItem; counts: ItemCounts }> {
  return request(`/api/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function deleteItem(
  itemId: number
): Promise<{ deleted: boolean; id: number; counts: ItemCounts }> {
  return request(`/api/items/${itemId}`, { method: 'DELETE' })
}

export function fetchSettings(): Promise<SettingsData> {
  return request<SettingsData>('/api/settings')
}

export function updateSettings(
  payload: SettingsUpdatePayload
): Promise<SettingsData> {
  return request<SettingsData>('/api/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}