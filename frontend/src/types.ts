export type BucketType =
  | 'standard_bank_tfsa'
  | 'easyequities_taxable'
  | 'etf_due_diligence'
  | 'retirement_long_term'
  | 'portfolio_admin'

export type ActionType =
  | 'fee_audit'
  | 'overlap_check'
  | 'tax_check'
  | 'thesis_check'
  | 'rebalance_review'
  | 'contribution_check'
  | 'admin'

export type HorizonTag =
  | 'long_term_5y_plus'
  | 'annual_tax'
  | 'admin_immediate'
  | 'unclear'

export type PriorityType = 'high' | 'medium' | 'low'
export type ReviewStatus = 'ready' | 'needs_review'
export type SourceType =
  | 'research_notes'
  | 'voice_transcript'
  | 'podcast_notes'
  | 'review_followup'
  | 'general_note'

export interface ActionItem {
  id: number
  note_id: number
  title: string
  bucket: BucketType
  action_type: ActionType
  horizon_tag: HorizonTag
  owner: string | null
  due_date: string | null
  raw_date_phrase: string | null
  data_as_of_date: string | null
  priority: PriorityType
  review_status: ReviewStatus
  review_reason: string | null
  source_quote: string
  quote_verified: boolean
  mentioned_tickers: string[]
  possible_duplicate_of: number | null
  is_done: boolean
  created_at: string
}

export interface NoteRecord {
  id: number
  title: string | null
  raw_text: string
  note_date: string
  source_type: SourceType
  summary: string[]
  tickers_and_accounts: string[]
  ignored_noise_count: number
  created_at: string
  item_count?: number
}

export interface SampleSummary {
  filename: string
  label: string
  source_type: SourceType
  note_date: string
}

export interface SampleDetail extends SampleSummary {
  content: string
}

export interface ItemCounts {
  needs_review: number
  ready_open: number
  all_open: number
  due_soon: number
  done: number
  notes_total: number
}

export interface SettingsData {
  tfsa_annual_cap: number
  tfsa_contributed_ytd: number
  tfsa_remaining: number
  tfsa_excess: number
  tax_year_end: string
  days_to_tax_year_end: number
  ra_annual_cap: number
  ra_percent_cap: number
}

export interface HealthStatus {
  status: string
  api_key_configured: boolean
  model_configured: boolean
}

export interface NoteExtractPayload {
  raw_text: string
  note_date: string
  source_type: SourceType
  title?: string
}

export interface NoteExtractResponse {
  note: NoteRecord
  items: ActionItem[]
  counts: ItemCounts
}

export interface ActionItemUpdatePayload {
  title?: string
  bucket?: BucketType
  action_type?: ActionType
  owner?: string | null
  due_date?: string | null
  priority?: PriorityType
  review_status?: ReviewStatus
  review_reason?: string | null
  is_done?: boolean
}

export interface SettingsUpdatePayload {
  tfsa_annual_cap?: number
  tfsa_contributed_ytd?: number
  tax_year_end?: string
}

export const BUCKET_OPTIONS: { value: BucketType; label: string }[] = [
  { value: 'standard_bank_tfsa', label: 'Standard Bank TFSA' },
  { value: 'easyequities_taxable', label: 'EasyEquities (Taxable)' },
  { value: 'etf_due_diligence', label: 'ETF Due Diligence' },
  { value: 'retirement_long_term', label: 'Retirement / RA' },
  { value: 'portfolio_admin', label: 'Portfolio Admin' },
]

export const BUCKET_LABELS: Record<BucketType, string> = {
  standard_bank_tfsa: 'Standard Bank TFSA',
  easyequities_taxable: 'EasyEquities (Taxable)',
  etf_due_diligence: 'ETF Due Diligence',
  retirement_long_term: 'Retirement / RA',
  portfolio_admin: 'Portfolio Admin',
}

export const BUCKET_STYLES: Record<BucketType, string> = {
  standard_bank_tfsa: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  easyequities_taxable: 'bg-sky-50 text-sky-700 border-sky-200',
  etf_due_diligence: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  retirement_long_term: 'bg-violet-50 text-violet-700 border-violet-200',
  portfolio_admin: 'bg-slate-100 text-slate-700 border-slate-200',
}

export const ACTION_TYPE_LABELS: Record<ActionType, string> = {
  fee_audit: 'Fee Audit',
  overlap_check: 'Overlap Check',
  tax_check: 'Tax Check',
  thesis_check: 'Thesis Check',
  rebalance_review: 'Rebalance Review',
  contribution_check: 'Contribution Check',
  admin: 'Admin',
}

export const SOURCE_TYPE_OPTIONS: { value: SourceType; label: string }[] = [
  { value: 'research_notes', label: 'Research Notes' },
  { value: 'voice_transcript', label: 'Voice Transcript' },
  { value: 'podcast_notes', label: 'Podcast Notes' },
  { value: 'review_followup', label: 'Review Follow-up' },
  { value: 'general_note', label: 'General Note' },
]

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  research_notes: 'Research Notes',
  voice_transcript: 'Voice Transcript',
  podcast_notes: 'Podcast Notes',
  review_followup: 'Review Follow-up',
  general_note: 'General Note',
}