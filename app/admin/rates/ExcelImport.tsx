'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ErrorNote,
  Section,
  StatusDot,
  btnPrimary,
  btnSecondary,
  monoNum,
  plural,
  tableCls,
  tdCls,
  thCls,
  trCls,
  useToast,
} from '@/components/ui'

interface PreviewRow {
  row_index: number
  code: string
  buy: number
  sell: number
  transfer: number
  currency_id: string | null
  error?: string
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 border-b-2 border-ink/10 py-5 last:border-b-0">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-lg font-extrabold text-paper"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-xl font-extrabold">{title}</h3>
        <div className="mt-2 text-base text-ink/80">{children}</div>
      </div>
    </li>
  )
}

export default function ExcelImport({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter()
  const { toast } = useToast()
  const [preview, setPreview] = useState<PreviewRow[] | null>(null)
  const [validCount, setValidCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function reset() {
    setPreview(null)
    setError('')
    if (fileRef.current) fileRef.current.value = ''
  }

  async function handleFile(file: File) {
    setError('')
    setPreview(null)
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/rates/excel', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'We could not read that file. Use the example file and try again.')
        return
      }
      setPreview(data.preview)
      setValidCount(data.valid_count)
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleImport() {
    if (!preview) return
    const validRows = preview.filter((r) => !r.error)
    const errorRows = preview.filter((r) => !!r.error)

    setImporting(true)
    setError('')
    try {
      const res = await fetch('/api/rates/excel?action=commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: validRows.map((r) => ({
            currency_id: r.currency_id,
            buy: r.buy,
            sell: r.sell,
            transfer: r.transfer,
          })),
          rows_total: preview.length,
          rows_failed: errorRows.length,
          error_summary: errorRows.map((r) => ({
            row: r.row_index,
            currency_code: r.code,
            error: r.error,
          })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'The rates were not imported. Try again.')
        return
      }
      toast(`${plural(data.imported, 'rate')} updated. TV screens update within 30 seconds.`)
      reset()
      router.refresh()
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setImporting(false)
    }
  }

  const skipped = preview ? preview.length - validCount : 0

  return (
    <Section
      title="Update rates from an Excel file"
      description="Handy when you have many rates to change at once."
    >
      {disabled && (
        <p className="mb-5 rounded-lg border-2 border-warn bg-warn/10 px-4 py-3 text-base font-semibold">
          Save or discard your changes above first. Importing a file would replace them.
        </p>
      )}

      <ol className={`rounded-xl border-2 border-ink bg-white px-6 ${disabled ? 'opacity-60' : ''}`}>
        <Step n={1} title="Download the example file">
          <p>It already has the right columns: Code, Buy, Sell, Transfer.</p>
          <a href="/api/rates/excel/template" download className={`${btnSecondary} mt-3`}>
            Download example
          </a>
        </Step>
        <Step n={2} title="Fill it in">
          <p>Open it in Excel. Type the currency code and the new rates, one currency per row, then save it.</p>
        </Step>
        <Step n={3} title="Choose your file">
          <input
            ref={fileRef}
            id="excel-file"
            type="file"
            accept=".xlsx,.xls"
            disabled={disabled}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFile(f)
            }}
          />
          <label
            htmlFor="excel-file"
            className={`${btnPrimary} mt-1 cursor-pointer has-[:focus-visible]:ring-4 ${
              loading || disabled ? 'pointer-events-none opacity-45' : ''
            }`}
          >
            {loading ? 'Reading your file…' : preview ? 'Choose a different file' : 'Choose file'}
          </label>
        </Step>
      </ol>

      {error && (
        <div className="mt-5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {preview && (
        <div className="mt-8" aria-live="polite">
          <h3 className="text-2xl font-extrabold tracking-tight">
            {validCount === 0
              ? 'Nothing in this file can be imported'
              : `${plural(validCount, 'rate')} will be updated`}
          </h3>
          {skipped > 0 && (
            <p className="mt-1 text-base text-ink/80">
              {skipped} skipped: the currency is unknown, not shown on TV, or on a live feed.
            </p>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className={`${tableCls} min-w-[560px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Row</th>
                  <th className={`${thCls} text-left`}>Currency</th>
                  <th className={`${thCls} text-left`}>Buy</th>
                  <th className={`${thCls} text-left`}>Sell</th>
                  <th className={`${thCls} text-left`}>Transfer</th>
                  <th className={`${thCls} text-left`}>Result</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row) => (
                  <tr key={row.row_index} className={trCls}>
                    <td className={`${tdCls} ${monoNum}`}>{row.row_index}</td>
                    <td className={`${tdCls} font-mono text-lg font-bold`}>{row.code}</td>
                    <td className={`${tdCls} ${monoNum}`}>{row.buy}</td>
                    <td className={`${tdCls} ${monoNum}`}>{row.sell}</td>
                    <td className={`${tdCls} ${monoNum}`}>{row.transfer}</td>
                    <td className={tdCls}>
                      {row.error ? (
                        <span className="font-bold text-bad">Skipped: {row.error}</span>
                      ) : (
                        <StatusDot tone="ok">Will update</StatusDot>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleImport}
              disabled={importing || validCount === 0}
              className={btnPrimary}
            >
              {importing ? 'Updating…' : `Update ${plural(validCount, 'rate')}`}
            </button>
            <button type="button" onClick={reset} disabled={importing} className={btnSecondary}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </Section>
  )
}
