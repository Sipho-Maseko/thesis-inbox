import { useEffect, useState } from 'react'
import { AlertTriangle, Calendar, Pencil, Save, X } from 'lucide-react'
import type { ItemCounts, SettingsData, SettingsUpdatePayload } from '../types'

interface TaxGuardrailBarProps {
  settings: SettingsData | null
  counts: ItemCounts
  isSaving: boolean
  onSaveSettings: (payload: SettingsUpdatePayload) => Promise<void>
}

function formatZar(value: number): string {
  return `R${value.toLocaleString('en-ZA')}`
}

export function TaxGuardrailBar({
  settings,
  counts,
  isSaving,
  onSaveSettings,
}: TaxGuardrailBarProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [capInput, setCapInput] = useState('')
  const [ytdInput, setYtdInput] = useState('')

  useEffect(() => {
    if (settings) {
      setCapInput(String(settings.tfsa_annual_cap))
      setYtdInput(String(settings.tfsa_contributed_ytd))
    }
  }, [settings])

  if (!settings) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
        Loading South African tax-year guardrails...
      </div>
    )
  }

  const pct =
    settings.tfsa_annual_cap > 0
      ? Math.min(100, Math.round((settings.tfsa_contributed_ytd / settings.tfsa_annual_cap) * 100))
      : 0

  const handleSave = async () => {
    const parsedCap = Number(capInput)
    const parsedYtd = Number(ytdInput)
    if (Number.isNaN(parsedCap) || Number.isNaN(parsedYtd) || parsedCap < 0 || parsedYtd < 0) {
      return
    }
    await onSaveSettings({
      tfsa_annual_cap: Math.round(parsedCap),
      tfsa_contributed_ytd: Math.round(parsedYtd),
    })
    setIsEditing(false)
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
        {/* Tax-year countdown */}
        <div className="lg:col-span-3">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-emerald-600" />
            <span>SA 2026/27 Tax Year End</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-slate-900">
              {settings.days_to_tax_year_end}
            </span>
            <span className="text-sm text-slate-500">days left</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Cut-off: <span className="font-medium text-slate-700">{settings.tax_year_end}</span>
          </p>
        </div>

        {/* TFSA manual tracker */}
        <div className="lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              TFSA Annual Room (Manual Tracker)
            </div>
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <Pencil className="h-3 w-3" />
                Edit Cap / YTD
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Save className="h-3 w-3" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCapInput(String(settings.tfsa_annual_cap))
                    setYtdInput(String(settings.tfsa_contributed_ytd))
                    setIsEditing(false)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3 w-3" />
                  Cancel
                </button>
              </div>
            )}
          </div>

          {!isEditing ? (
            <>
              <div className="mt-1.5 flex items-baseline justify-between text-sm">
                <span className="font-semibold text-slate-900">
                  {formatZar(settings.tfsa_contributed_ytd)}{' '}
                  <span className="font-normal text-slate-500">
                    of {formatZar(settings.tfsa_annual_cap)}
                  </span>
                </span>
                <span className="text-xs font-medium text-emerald-700">
                  {formatZar(settings.tfsa_remaining)} remaining
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${
                    settings.tfsa_excess > 0 ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {settings.tfsa_excess > 0 && (
                <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Excess of {formatZar(settings.tfsa_excess)} — SARS levies a 40% penalty on over-contributions.
                </p>
              )}
            </>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-600">
                Annual Cap (ZAR)
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={capInput}
                  onChange={(e) => setCapInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </label>
              <label className="text-xs text-slate-600">
                Contributed YTD (ZAR)
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={ytdInput}
                  onChange={(e) => setYtdInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>
          )}

          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Not synced to Standard Bank. Cap is editable (e.g. R36,000 vs R46,000 while Bill B34—2026 awaits final enactment). Future RA reference: {settings.ra_percent_cap}% capped at {formatZar(settings.ra_annual_cap)}/yr.
          </p>
        </div>

        {/* Counts */}
        <div className="grid grid-cols-4 gap-2 lg:col-span-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-center">
            <div className="text-xl font-semibold text-amber-800">{counts.needs_review}</div>
            <div className="text-[11px] font-medium text-amber-700">Needs Review</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-center">
            <div className="text-xl font-semibold text-emerald-800">{counts.ready_open}</div>
            <div className="text-[11px] font-medium text-emerald-700">Ready</div>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-2.5 text-center">
            <div className="text-xl font-semibold text-sky-800">{counts.due_soon}</div>
            <div className="text-[11px] font-medium text-sky-700">Due Soon</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center">
            <div className="text-xl font-semibold text-slate-800">{counts.done}</div>
            <div className="text-[11px] font-medium text-slate-600">Done</div>
          </div>
        </div>
      </div>
    </section>
  )
}