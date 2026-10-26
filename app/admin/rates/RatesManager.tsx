'use client'

import { Fragment, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CurrencyCell } from '@/components/rates/currency-cell'
import { RateInput, focusRate } from '@/components/rates/rate-input'
import { SaveBar } from '@/components/rates/save-bar'
import { useUnsavedGuard } from '@/components/rates/use-unsaved-guard'
import {
  Empty,
  ErrorNote,
  Field,
  PageHeader,
  Segmented,
  Switch,
  btnSmall,
  inputCls,
  linkAction,
  plural,
  tableCls,
  thCls,
  useToast,
} from '@/components/ui'
import ExcelImport from './ExcelImport'

export interface CurrencyRateRow {
  currency_id: string
  code: string
  name: string
  country: string | null
  flag_path: string
  default_decimals: number
  sort_order: number
  has_row: boolean // a customer_currencies row already exists
  is_enabled: boolean
  display_order: number
  decimal_places: number | null
  is_live: boolean
  live_supported: boolean
  buy: number
  sell: number
  transfer: number
  mode: string | null
  updated_at: string | null
}

type Field3 = 'buy' | 'sell' | 'transfer'
type EditableRate = Record<Field3, string>

const FIELDS: { key: Field3; label: string }[] = [
  { key: 'buy', label: 'Buy' },
  { key: 'sell', label: 'Sell' },
  { key: 'transfer', label: 'Transfer' },
]

const DECIMAL_OPTIONS = [0, 2, 3, 4]

// Enabled currencies first (in display order), then the rest of the world list.
function sortRows(rows: CurrencyRateRow[]) {
  return [...rows].sort((a, b) => {
    if (a.is_enabled !== b.is_enabled) return a.is_enabled ? -1 : 1
    if (a.is_enabled) return a.display_order - b.display_order
    return a.sort_order - b.sort_order || a.code.localeCompare(b.code)
  })
}

const MODE_WORDS: Record<string, string> = {
  manual: 'Typed in',
  live: 'Live feed',
  excel: 'Excel file',
  api: 'Connected service',
}

function modeWord(row: CurrencyRateRow) {
  if (row.is_live) return 'Live feed'
  return row.mode ? (MODE_WORDS[row.mode] ?? row.mode) : 'No rate yet'
}

interface Props {
  initialData: CurrencyRateRow[]
  baseCurrency: string
  allowLive: boolean
  allowExcel: boolean
}

export default function RatesManager({ initialData, baseCurrency, allowLive, allowExcel }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const scope = useRef<HTMLDivElement>(null)
  const dragId = useRef<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [moreOpen, setMoreOpen] = useState<string | null>(null)
  const [source, setSource] = useState(initialData)
  const [rows, setRows] = useState(() => sortRows(initialData))
  const [edits, setEdits] = useState<Record<string, EditableRate>>({})
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const [view, setView] = useState<'tv' | 'all'>('tv')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  // Server data changed (after router.refresh()): adopt it.
  if (source !== initialData) {
    setSource(initialData)
    setRows(sortRows(initialData))
    setEdits({})
    setInvalid(new Set())
  }

  const saved = new Map(initialData.map((r) => [r.currency_id, r]))
  const isChanged = (r: CurrencyRateRow) => {
    const s = saved.get(r.currency_id)
    return (
      !!edits[r.currency_id] ||
      !s ||
      s.is_enabled !== r.is_enabled ||
      s.display_order !== r.display_order ||
      s.decimal_places !== r.decimal_places ||
      s.is_live !== r.is_live
    )
  }
  const changedCount = rows.filter(isChanged).length
  const dirty = changedCount > 0
  const guard = useUnsavedGuard(dirty)

  const enabledCount = rows.filter((r) => r.is_enabled).length
  const liveCount = rows.filter((r) => r.is_enabled && r.is_live).length
  const liveEligible = rows.filter((r) => r.is_enabled && r.live_supported)
  const q = search.trim().toLowerCase()
  const showAll = view === 'all' || q !== ''
  const canReorder = !showAll
  const visible = rows.filter((r) => {
    if (!showAll && !r.is_enabled) return false
    if (!q) return true
    return (
      r.code.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      (r.country ?? '').toLowerCase().includes(q)
    )
  })
  const enabledIds = rows.filter((r) => r.is_enabled).map((r) => r.currency_id)

  function update(currency_id: string, patch: Partial<CurrencyRateRow>) {
    setRows((prev) => sortRows(prev.map((r) => (r.currency_id === currency_id ? { ...r, ...patch } : r))))
    setError('')
  }

  function toggleEnabled(row: CurrencyRateRow) {
    if (row.is_enabled) {
      update(row.currency_id, { is_enabled: false, is_live: false })
    } else {
      const next = Math.max(0, ...rows.filter((r) => r.is_enabled).map((r) => r.display_order)) + 1
      update(row.currency_id, { is_enabled: true, display_order: next })
    }
  }

  function setAllLive(on: boolean) {
    setRows((prev) => sortRows(prev.map((r) => (r.is_enabled && r.live_supported ? { ...r, is_live: on } : r))))
    setError('')
  }

  function move(currency_id: string, dir: -1 | 1) {
    const enabled = rows.filter((r) => r.is_enabled)
    const from = enabled.findIndex((r) => r.currency_id === currency_id)
    const to = from + dir
    if (from < 0 || to < 0 || to >= enabled.length) return
    const [moved] = enabled.splice(from, 1)
    enabled.splice(to, 0, moved)
    const order = new Map(enabled.map((r, i) => [r.currency_id, i + 1]))
    setRows((prev) => sortRows(prev.map((r) => (order.has(r.currency_id) ? { ...r, display_order: order.get(r.currency_id)! } : r))))
  }

  function dropOn(targetId: string) {
    const from = dragId.current
    dragId.current = null
    setDragOver(null)
    if (!from || from === targetId) return
    const enabled = rows.filter((r) => r.is_enabled)
    const fromIdx = enabled.findIndex((r) => r.currency_id === from)
    const toIdx = enabled.findIndex((r) => r.currency_id === targetId)
    if (fromIdx < 0 || toIdx < 0) return
    const [moved] = enabled.splice(fromIdx, 1)
    enabled.splice(toIdx, 0, moved)
    const order = new Map(enabled.map((r, i) => [r.currency_id, i + 1]))
    setRows((prev) => sortRows(prev.map((r) => (order.has(r.currency_id) ? { ...r, display_order: order.get(r.currency_id)! } : r))))
  }

  function rateValue(row: CurrencyRateRow, field: Field3) {
    return edits[row.currency_id]?.[field] ?? String(row[field])
  }

  function setRateField(row: CurrencyRateRow, field: Field3, value: string) {
    const current: EditableRate = edits[row.currency_id] ?? {
      buy: rateValue(row, 'buy'),
      sell: rateValue(row, 'sell'),
      transfer: rateValue(row, 'transfer'),
    }
    setEdits((prev) => ({ ...prev, [row.currency_id]: { ...current, [field]: value } }))
    setInvalid((prev) => {
      const next = new Set(prev)
      next.delete(`${row.currency_id}:${field}`)
      return next
    })
    setError('')
  }

  function discard() {
    setRows(sortRows(initialData))
    setEdits({})
    setInvalid(new Set())
    setError('')
  }

  async function handleSave() {
    // Every typed rate must be a number before anything is sent.
    const bad = new Set<string>()
    for (const r of rows) {
      if (!r.is_enabled || r.is_live || !edits[r.currency_id]) continue
      for (const { key } of FIELDS) {
        const v = rateValue(r, key)
        if (v !== '' && Number.isNaN(Number(v))) bad.add(`${r.currency_id}:${key}`)
      }
    }
    setInvalid(bad)
    if (bad.size > 0) {
      setError('Some rates are not numbers. Fix the boxes marked in red.')
      focusRate(scope.current, [...bad][0])
      return
    }

    setSaving(true)
    setError('')
    try {
      // 1. Currency selection, order, decimals and live flags
      const currencyPayload = rows
        .filter((r) => r.is_enabled || r.has_row)
        .map((r) => ({
          currency_id: r.currency_id,
          is_enabled: r.is_enabled,
          display_order: r.display_order,
          decimal_places: r.decimal_places,
          is_live: r.is_live,
        }))
      const curRes = await fetch('/api/currencies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currencyPayload),
      })
      if (!curRes.ok) {
        const body = await curRes.json().catch(() => ({}))
        setError(body.error ?? 'Your currencies were not saved. Try again.')
        return
      }

      // 2. Typed-in rates: only currencies that were edited and are not on a live feed
      const ratePayload = rows
        .filter((r) => r.is_enabled && !r.is_live && edits[r.currency_id])
        .map((r) => ({
          currency_id: r.currency_id,
          buy: Number(rateValue(r, 'buy')) || 0,
          sell: Number(rateValue(r, 'sell')) || 0,
          transfer: Number(rateValue(r, 'transfer')) || 0,
        }))
      if (ratePayload.length > 0) {
        const rateRes = await fetch('/api/rates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ratePayload),
        })
        if (!rateRes.ok) {
          const body = await rateRes.json().catch(() => ({}))
          setError(body.error ?? 'Your rates were not saved. Try again.')
          return
        }
      }

      // 3. Pull live rates for everything switched on
      let text = 'Saved. TV screens update within 30 seconds.'
      let failed = false
      if (liveCount > 0) {
        const liveRes = await fetch('/api/rates/live', { method: 'POST' })
        const body = await liveRes.json().catch(() => ({}))
        if (!liveRes.ok) {
          failed = true
          text = `Your changes are saved, but live rates could not be fetched. ${body.error ?? 'Try “Update live rates now”.'}`
        } else if (body.skipped?.length) {
          text = `Saved. No live rate is available for ${body.skipped.join(', ')}.`
        }
      }

      if (failed) setError(text)
      else toast(text)
      router.refresh()
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRefreshLive() {
    setRefreshing(true)
    setError('')
    try {
      const res = await fetch('/api/rates/live', { method: 'POST' })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(body.error ?? 'Live rates could not be updated. Try again.')
        return
      }
      toast(`Live rates updated for ${plural(body.updated, 'currency', 'currencies')}.`)
      router.refresh()
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setRefreshing(false)
    }
  }

  const liveHint = (row: CurrencyRateRow) =>
    !allowLive
      ? 'Not in your plan'
      : !row.is_enabled
        ? 'Show on TV first'
        : !row.live_supported
          ? 'No live source'
          : ''

  const rateBoxes = (row: CurrencyRateRow, dec: number) =>
    FIELDS.map((f) => {
      if (!row.is_enabled) return { f, node: <span className="text-ink/55">—</span> }
      const v = rateValue(row, f.key)
      return {
        f,
        node: (
          <RateInput
            label={`${f.label} price for ${row.code}`}
            rateKey={`${row.currency_id}:${f.key}`}
            value={row.is_live ? (Number(v) ? Number(v).toFixed(dec) : '') : v}
            decimals={dec}
            disabled={row.is_live}
            invalid={invalid.has(`${row.currency_id}:${f.key}`)}
            onChange={(next) => setRateField(row, f.key, next)}
          />
        ),
      }
    })

  const subline = (row: CurrencyRateRow, changed: boolean) =>
    row.is_enabled
      ? `${modeWord(row)}${changed ? ' · Not saved' : ''}`
      : showAll && row.country
        ? row.country
        : undefined

  /** Rarely used settings: decimal places and the keyboard-friendly way to reorder. */
  const morePanel = (row: CurrencyRateRow, dec: number) => {
    const idx = enabledIds.indexOf(row.currency_id)
    return (
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4 rounded-lg bg-ink/5 p-4">
        {row.is_enabled && (
          <Field label="Decimal places" hint="How many digits the TV shows after the point.">
            <select
              value={dec}
              onChange={(e) => update(row.currency_id, { decimal_places: Number(e.target.value) })}
              className={`${inputCls} w-44`}
            >
              {DECIMAL_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                  {d === row.default_decimals ? ' (usual)' : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
        {canReorder && row.is_enabled && (
          <div>
            <p className="mb-2 text-base font-bold">Position on the TV</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => move(row.currency_id, -1)} disabled={idx <= 0} aria-label={`Move ${row.code} up`} className={btnSmall}>
                Move up
              </button>
              <button
                type="button"
                onClick={() => move(row.currency_id, 1)}
                disabled={idx === enabledIds.length - 1}
                aria-label={`Move ${row.code} down`}
                className={btnSmall}
              >
                Move down
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  const moreButton = (row: CurrencyRateRow) => (
    <button
      type="button"
      onClick={() => setMoreOpen(moreOpen === row.currency_id ? null : row.currency_id)}
      aria-expanded={moreOpen === row.currency_id}
      aria-label={`More settings for ${row.code}`}
      className={linkAction}
    >
      {moreOpen === row.currency_id ? 'Less' : 'More'}
    </button>
  )

  return (
    <div ref={scope} data-rate-scope>
      <PageHeader
        title="Rates"
        description="Choose the currencies shown on your TV screens and set their Buy, Sell and Transfer rates. Changes reach your TVs within 30 seconds."
      />

      <p className="mb-8 text-lg">
        Main currency: <strong className="font-extrabold">{baseCurrency}</strong>
        <span className="mx-3 text-ink/40" aria-hidden="true">|</span>
        <strong className="font-extrabold">{enabledCount}</strong> of {rows.length} shown on TV
        <span className="mx-3 text-ink/40" aria-hidden="true">|</span>
        <strong className="font-extrabold">{liveCount}</strong> on a live feed
      </p>

      {/* Live feed controls */}
      <section aria-label="Live feed" className="mb-8 rounded-xl border-2 border-ink bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-xl font-extrabold">Live feed</h2>
            <p className="mt-1 text-base text-ink/80">
              {allowLive
                ? 'A currency on the live feed follows the market by itself, so you cannot type its rates. All start switched off.'
                : 'Live rates are not included in your plan.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAllLive(true)}
              disabled={!allowLive || liveEligible.length === 0 || liveEligible.every((r) => r.is_live)}
              className={btnSmall}
            >
              Put all on live feed
            </button>
            <button type="button" onClick={() => setAllLive(false)} disabled={!allowLive || liveCount === 0} className={btnSmall}>
              Take all off
            </button>
            <button type="button" onClick={handleRefreshLive} disabled={refreshing || dirty || liveCount === 0} className={btnSmall}>
              {refreshing ? 'Updating…' : 'Update live rates now'}
            </button>
          </div>
        </div>
        {dirty && liveCount > 0 && <p className="mt-3 text-sm text-ink/75">Save your changes first to update live rates.</p>}
      </section>

      {!dirty && error && (
        <div className="mb-6">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
        <Segmented
          label="Which currencies to list"
          value={view}
          onChange={setView}
          options={[
            { value: 'tv', label: 'On TV', count: enabledCount },
            { value: 'all', label: 'All currencies', count: rows.length },
          ]}
        />
        <Field label="Find a currency" className="w-full sm:w-80">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Code, name or country"
            className={inputCls}
          />
        </Field>
      </div>
      {canReorder && enabledCount > 1 && (
        <p className="mb-4 hidden text-base text-ink/80 xl:block">
          Drag the <span aria-hidden="true" className="font-bold">⠿</span> handle to change the order on your TV screens.
        </p>
      )}

      {visible.length === 0 ? (
        <Empty title={q ? 'No currency matches your search' : 'No currencies are on TV yet'}>
          {q ? (
            'Check the spelling, or try the country name.'
          ) : (
            <button type="button" onClick={() => setView('all')} className={`${btnSmall} mt-2`}>
              Choose currencies to show
            </button>
          )}
        </Empty>
      ) : (
        <>
          {/* Wide screens: rates first, switches together on the right */}
          <div className="hidden overflow-x-auto xl:block">
            <table className={`${tableCls} min-w-[900px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} w-10`}>
                    <span className="sr-only">Drag to reorder</span>
                  </th>
                  <th className={`${thCls} text-left`}>Currency</th>
                  {FIELDS.map((f) => (
                    <th key={f.key} className={`${thCls} text-right`}>{f.label}</th>
                  ))}
                  <th className={`${thCls} border-l-2 border-ink/10 text-center`}>Live feed</th>
                  <th className={`${thCls} text-center`}>On TV</th>
                  <th className={`${thCls} text-right`}>
                    <span className="sr-only">More settings</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const dec = row.decimal_places ?? row.default_decimals
                  const changed = isChanged(row)
                  const boxes = rateBoxes(row, dec)
                  const draggable = canReorder && row.is_enabled
                  const hint = liveHint(row)
                  return (
                    <Fragment key={row.currency_id}>
                      <tr
                        onDragOver={(e) => {
                          if (draggable && dragId.current) {
                            e.preventDefault()
                            setDragOver(row.currency_id)
                          }
                        }}
                        onDrop={() => draggable && dropOn(row.currency_id)}
                        className={`h-20 align-middle transition-colors ${moreOpen === row.currency_id ? '' : 'border-b-2 border-ink/10'} ${
                          dragOver === row.currency_id ? 'bg-led/30' : changed ? 'bg-led/15' : ''
                        }`}
                      >
                        <td className="pl-2">
                          {draggable && (
                            <span
                              draggable
                              onDragStart={(e) => {
                                dragId.current = row.currency_id
                                e.dataTransfer.effectAllowed = 'move'
                                const tr = e.currentTarget.closest('tr')
                                if (tr) e.dataTransfer.setDragImage(tr, 24, 24)
                              }}
                              onDragEnd={() => {
                                dragId.current = null
                                setDragOver(null)
                              }}
                              title="Drag to change the order"
                              aria-hidden="true"
                              className="grid h-10 w-8 cursor-grab select-none place-items-center rounded-md text-2xl leading-none text-ink/60 hover:bg-ink/10 hover:text-ink active:cursor-grabbing"
                            >
                              ⠿
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <CurrencyCell code={row.code} name={row.name} flagPath={row.flag_path} muted={!row.is_enabled} extra={subline(row, changed)} />
                        </td>
                        {boxes.map(({ f, node }) => (
                          <td key={f.key} className="px-3 py-3 text-right">{node}</td>
                        ))}
                        <td className="border-l-2 border-ink/10 px-3 py-3 text-center">
                          <div className="flex flex-col items-center">
                            <Switch
                              compact
                              checked={row.is_live}
                              onChange={() => update(row.currency_id, { is_live: !row.is_live })}
                              label={`Live feed for ${row.code}`}
                              disabled={!!hint}
                            />
                            {hint && <p className="text-sm text-ink/75">{hint}</p>}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Switch
                            compact
                            checked={row.is_enabled}
                            onChange={() => toggleEnabled(row)}
                            label={`Show ${row.code} on TV`}
                          />
                        </td>
                        <td className="px-3 py-3 text-right">{moreButton(row)}</td>
                      </tr>
                      {moreOpen === row.currency_id && (
                        <tr className="border-b-2 border-ink/10">
                          <td colSpan={8} className="px-3 pb-4 pt-0">
                            {morePanel(row, dec)}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Smaller screens: one card per currency */}
          <ul className="grid gap-4 xl:hidden">
            {visible.map((row) => {
              const dec = row.decimal_places ?? row.default_decimals
              const changed = isChanged(row)
              const boxes = rateBoxes(row, dec)
              const hint = liveHint(row)
              return (
                <li key={row.currency_id} className={`rounded-xl border-2 border-ink p-5 ${changed ? 'bg-led/15' : 'bg-white'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <CurrencyCell code={row.code} name={row.name} flagPath={row.flag_path} muted={!row.is_enabled} extra={subline(row, changed)} />
                    <div className="text-center">
                      <Switch
                        compact
                        checked={row.is_enabled}
                        onChange={() => toggleEnabled(row)}
                        label={`Show ${row.code} on TV`}
                      />
                      <p className="-mt-1 text-sm font-bold">On TV</p>
                    </div>
                  </div>

                  {row.is_enabled && (
                    <>
                      <div className="mt-4 grid grid-cols-2 gap-4">
                        {boxes.map(({ f, node }) => (
                          <div key={f.key} className={f.key === 'transfer' ? 'col-span-2' : undefined}>
                            <p className="mb-1 text-base font-bold">{f.label}</p>
                            {node}
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink/10 pt-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            compact
                            checked={row.is_live}
                            onChange={() => update(row.currency_id, { is_live: !row.is_live })}
                            label={`Live feed for ${row.code}`}
                            disabled={!!hint}
                          />
                          <div>
                            <p className="text-base font-bold">Live feed</p>
                            <p className="text-sm text-ink/75">{hint || (row.is_live ? 'Updates by itself' : 'Off')}</p>
                          </div>
                        </div>
                        {moreButton(row)}
                      </div>
                      {moreOpen === row.currency_id && <div className="mt-3">{morePanel(row, dec)}</div>}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {allowExcel && (
        <div className="mt-14">
          <ExcelImport disabled={dirty} />
        </div>
      )}

      <SaveBar count={changedCount} saving={saving} onSave={handleSave} onDiscard={discard} error={dirty ? error : ''} />
      {guard}
    </div>
  )
}

