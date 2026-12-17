'use client'

import { useState } from 'react'
import {
  Empty,
  ErrorNote,
  Field,
  btnPrimary,
  btnSecondary,
  fmtDateTime,
  inputCls,
  monoNum,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'
import { formatRate } from '@/lib/format-rate'

interface RateRow {
  id: string
  changed_at: string
  currency_code: string
  buy: number | null
  sell: number | null
  transfer: number | null
  source: string
  changed_by_name: string
  branch_name: string | null
}

interface Currency { id: string; code: string }
interface Branch { id: string; name: string }

interface Props {
  initialRows: RateRow[]
  currencies: Currency[]
  branches: Branch[]
}

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Typed in',
  excel: 'Excel file',
  api: 'Connected service',
  live: 'Live feed',
  system: 'System',
}

const LIMIT = 500

export default function RateHistoryReport({ initialRows, currencies, branches }: Props) {
  const [rows, setRows] = useState<RateRow[]>(initialRows)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [applied, setApplied] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [currencyId, setCurrencyId] = useState('')
  const [branchId, setBranchId] = useState('')

  async function applyFilters() {
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to + 'T23:59:59Z')
    if (currencyId) params.set('currency_id', currencyId)
    if (branchId) params.set('branch_id', branchId)

    try {
      const res = await fetch(`/api/reports/rates?${params}`)
      if (!res.ok) {
        setError('The list could not be updated. Try again.')
        return
      }
      setRows(await res.json())
      setApplied(true)
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  function exportCsv() {
    const headers = ['Date/Time', 'Currency', 'Buy', 'Sell', 'Transfer', 'Source', 'Changed By', 'Branch']
    const csvRows = rows.map((r) => [
      new Date(r.changed_at).toISOString(),
      r.currency_code,
      r.buy ?? '',
      r.sell ?? '',
      r.transfer ?? '',
      r.source,
      r.changed_by_name,
      r.branch_name ?? 'Customer-wide',
    ])
    const csv = [headers, ...csvRows].map((row) => row.map((v) => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rate-history-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const num = (n: number | null) => (n != null ? formatRate(Number(n), 4) : '—')

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
        className="mb-6 rounded-xl border-2 border-ink bg-white p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="From">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} />
          </Field>
          <Field label="To">
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Currency">
            <select value={currencyId} onChange={(e) => setCurrencyId(e.target.value)} className={inputCls}>
              <option value="">All currencies</option>
              {currencies.map((c) => (
                <option key={c.id} value={c.id}>{c.code}</option>
              ))}
            </select>
          </Field>
          <Field label="Branch">
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputCls}>
              <option value="">All branches</option>
              <option value="__null__">Whole business (no branch)</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" disabled={loading} className={btnPrimary}>
            {loading ? 'Loading…' : 'Show changes'}
          </button>
          <button type="button" onClick={exportCsv} disabled={rows.length === 0} className={btnSecondary}>
            Download as CSV
          </button>
        </div>
        {error && (
          <div className="mt-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </form>

      <p aria-live="polite" className="mb-4 text-lg">
        {applied
          ? `Showing ${rows.length} ${rows.length === 1 ? 'change' : 'changes'} that match your filters.`
          : rows.length >= LIMIT
            ? `Showing the latest ${LIMIT} changes from the last 7 days.`
            : `Showing ${rows.length} ${rows.length === 1 ? 'change' : 'changes'} from the last 7 days.`}
      </p>

      {rows.length === 0 ? (
        <Empty title="No rate changes found">Try a wider date range, or clear the filters.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[900px]`}>
            <thead>
              <tr className="border-b-2 border-ink/15">
                <th className={`${thCls} text-left`}>When</th>
                <th className={`${thCls} text-left`}>Currency</th>
                <th className={`${thCls} text-left`}>Buy</th>
                <th className={`${thCls} text-left`}>Sell</th>
                <th className={`${thCls} text-left`}>Transfer</th>
                <th className={`${thCls} text-left`}>How</th>
                <th className={`${thCls} text-left`}>Changed by</th>
                <th className={`${thCls} text-left`}>Branch</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={trCls}>
                  <td className={`${tdCls} ${monoNum} text-base`}>{fmtDateTime(r.changed_at)}</td>
                  <td className={`${tdCls} font-mono text-lg font-bold`}>{r.currency_code}</td>
                  <td className={`${tdCls} ${monoNum}`}>{num(r.buy)}</td>
                  <td className={`${tdCls} ${monoNum}`}>{num(r.sell)}</td>
                  <td className={`${tdCls} ${monoNum}`}>{num(r.transfer)}</td>
                  <td className={tdCls}>{SOURCE_LABELS[r.source] ?? r.source}</td>
                  <td className={tdCls}>{r.changed_by_name}</td>
                  <td className={tdCls}>{r.branch_name ?? 'Whole business'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
