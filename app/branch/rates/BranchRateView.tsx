'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CurrencyCell } from '@/components/rates/currency-cell'
import { RateInput, focusRate } from '@/components/rates/rate-input'
import { SaveBar } from '@/components/rates/save-bar'
import { useUnsavedGuard } from '@/components/rates/use-unsaved-guard'
import { Empty, PageHeader, StatusDot, tableCls, tdCls, thCls, useToast } from '@/components/ui'
import { formatRate } from '@/lib/format-rate'

interface CurrencyRow {
  currency_id: string
  decimal_places: number | null
  currencies: {
    code: string
    name: string
    flag_path: string
    default_decimals: number
  }
  base_rate: { buy: number; sell: number; transfer: number; mode: string; updated_at: string | null }
  override: { buy: number; sell: number; transfer: number; updated_at: string | null } | null
  effective: { buy: number; sell: number; transfer: number }
}

interface Props {
  rows: CurrencyRow[]
  allowEdit: boolean
}

type Field = 'buy' | 'sell' | 'transfer'
const FIELDS: { key: Field; label: string }[] = [
  { key: 'buy', label: 'Buy' },
  { key: 'sell', label: 'Sell' },
  { key: 'transfer', label: 'Transfer' },
]

type Draft = Record<Field, string>

export default function BranchRateView({ rows, allowEdit }: Props) {
  const { toast } = useToast()
  const router = useRouter()
  const [edits, setEdits] = useState<Record<string, Draft>>({})
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const scope = useRef<HTMLDivElement>(null)

  const original = (row: CurrencyRow): Draft => ({
    buy: String(row.effective.buy),
    sell: String(row.effective.sell),
    transfer: String(row.effective.transfer),
  })
  const draft = (row: CurrencyRow): Draft => edits[row.currency_id] ?? original(row)
  const decimals = (row: CurrencyRow) => row.decimal_places ?? row.currencies.default_decimals
  const changed = (row: CurrencyRow) => {
    const e = edits[row.currency_id]
    if (!e) return false
    const o = original(row)
    return FIELDS.some(({ key }) => e[key] !== o[key])
  }
  const changedCount = rows.filter(changed).length

  const guard = useUnsavedGuard(changedCount > 0)

  function setField(row: CurrencyRow, field: Field, value: string) {
    setEdits((prev) => ({ ...prev, [row.currency_id]: { ...draft(row), [field]: value } }))
    setInvalid((prev) => {
      const next = new Set(prev)
      next.delete(`${row.currency_id}:${field}`)
      return next
    })
  }

  async function handleSave() {
    const bad = new Set<string>()
    for (const row of rows) {
      const d = draft(row)
      for (const { key } of FIELDS) if (d[key] !== '' && Number.isNaN(Number(d[key]))) bad.add(`${row.currency_id}:${key}`)
    }
    setInvalid(bad)
    if (bad.size > 0) {
      setError('Some rates are not numbers. Fix the boxes marked in red.')
      const first = [...bad][0]
      focusRate(scope.current, first)
      return
    }

    setSaving(true)
    setError('')
    try {
      // Only changed currencies: the rest keep following the main rates.
      const payload = rows.filter(changed).map((row) => {
        const e = draft(row)
        return {
          currency_id: row.currency_id,
          buy: Number(e.buy) || 0,
          sell: Number(e.sell) || 0,
          transfer: Number(e.transfer) || 0,
        }
      })
      const res = await fetch('/api/branch/rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Your rates were not saved. Try again.')
        return
      }
      toast('Rates saved. Your TV screens update within 30 seconds.')
      router.refresh()
      setEdits({})
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div ref={scope} data-rate-scope>
      <PageHeader
        title="Rates"
        description={
          allowEdit
            ? 'Type this branch’s rates and press Save. They show on your TV screens.'
            : 'The rates on your TV screens right now.'
        }
      />

      {!allowEdit && (
        <p className="mb-8 rounded-xl border-2 border-ink bg-white px-5 py-4 text-lg">
          <strong className="font-extrabold">You can look but not change.</strong> Changing rates is switched off for
          this branch. Ask your admin if a rate needs to change.
        </p>
      )}

      {rows.length === 0 ? (
        <Empty title="No rates to show yet">Your admin has not chosen any currencies for the TV screens.</Empty>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className={`${tableCls} min-w-[640px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Currency</th>
                  {FIELDS.map((f) => (
                    <th key={f.key} className={`${thCls} text-right`}>{f.label}</th>
                  ))}
                  <th className={`${thCls} text-left`}>
                    <span className="sr-only">Notes</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const d = draft(row)
                  const dec = decimals(row)
                  const isChanged = changed(row)
                  return (
                    <tr
                      key={row.currency_id}
                      className={`h-16 border-b-2 border-ink/10 ${isChanged ? 'bg-led/15' : ''}`}
                    >
                      <td className={tdCls}>
                        <CurrencyCell code={row.currencies.code} name={row.currencies.name} flagPath={row.currencies.flag_path} />
                      </td>
                      {FIELDS.map((f) => (
                        <td key={f.key} className={`${tdCls} text-right`}>
                          {allowEdit ? (
                            <RateInput
                              label={`${f.label} price for ${row.currencies.code}`}
                              rateKey={`${row.currency_id}:${f.key}`}
                              value={d[f.key]}
                              decimals={dec}
                              invalid={invalid.has(`${row.currency_id}:${f.key}`)}
                              onChange={(v) => setField(row, f.key, v)}
                            />
                          ) : (
                            <span className="text-xl font-semibold tabular-nums">{formatRate(Number(row.effective[f.key]), dec)}</span>
                          )}
                        </td>
                      ))}
                      <td className={tdCls}>
                        {isChanged ? (
                          <span className="font-bold">Not saved</span>
                        ) : row.override ? (
                          <StatusDot tone="mute">Set for this branch</StatusDot>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <ul className="grid gap-4 md:hidden">
            {rows.map((row) => {
              const d = draft(row)
              const dec = decimals(row)
              const isChanged = changed(row)
              return (
                <li
                  key={row.currency_id}
                  className={`rounded-xl border-2 border-ink p-5 ${isChanged ? 'bg-led/15' : 'bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <CurrencyCell code={row.currencies.code} name={row.currencies.name} flagPath={row.currencies.flag_path} />
                    {isChanged ? (
                      <span className="text-sm font-bold">Not saved</span>
                    ) : row.override ? (
                      <StatusDot tone="mute">Set for this branch</StatusDot>
                    ) : null}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    {FIELDS.map((f) => (
                      <div key={f.key} className={f.key === 'transfer' ? 'col-span-2' : undefined}>
                        <p className="mb-1 text-base font-bold">{f.label}</p>
                        {allowEdit ? (
                          <RateInput
                            label={`${f.label} price for ${row.currencies.code}`}
                            rateKey={`${row.currency_id}:${f.key}`}
                            value={d[f.key]}
                            decimals={dec}
                            invalid={invalid.has(`${row.currency_id}:${f.key}`)}
                            onChange={(v) => setField(row, f.key, v)}
                          />
                        ) : (
                          <p className="text-2xl font-semibold tabular-nums">{formatRate(Number(row.effective[f.key]), dec)}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {allowEdit && (
        <SaveBar
          count={changedCount}
          saving={saving}
          onSave={handleSave}
          onDiscard={() => {
            setEdits({})
            setInvalid(new Set())
            setError('')
          }}
          error={error}
        />
      )}
      {guard}
    </div>
  )
}
