'use client'

import { Fragment, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CurrencyCell } from '@/components/rates/currency-cell'
import { PositionInput } from '@/components/rates/position-input'
import { RateInput, focusRate } from '@/components/rates/rate-input'
import { SaveBar } from '@/components/rates/save-bar'
import { useUnsavedGuard } from '@/components/rates/use-unsaved-guard'
import {
  ConfirmDialog,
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
import { formatRate } from '@/lib/format-rate'
import BranchPicker from './BranchPicker'
import ExcelImport from './ExcelImport'
import { FIELDS, compareBranches, rowsForBranch, sortRows, type BranchData, type CurrencyRateRow, type RateField } from './rate-rows'

const DECIMAL_OPTIONS = [0, 2, 3, 4]

type EditableRate = Record<RateField, string>

const MODE_WORDS: Record<string, string> = {
  manual: 'Typed in',
  live: 'Live feed',
  excel: 'Excel file',
  api: 'Connected service',
}

function modeWord(row: CurrencyRateRow, forBranch: boolean) {
  if (forBranch) {
    if (row.own_rate) return row.is_live ? 'This branch’s own live feed' : 'This branch’s own rate'
    return row.is_live ? 'Main rate (live feed)' : 'Main rate'
  }
  if (row.is_live) return 'Live feed'
  return row.mode ? (MODE_WORDS[row.mode] ?? row.mode) : 'No rate yet'
}

interface Props {
  initialData: CurrencyRateRow[]
  branches: BranchData[]
  baseCurrency: string
  allowLive: boolean
  allowExcel: boolean
}

export default function RatesManager({ initialData, branches, baseCurrency, allowLive, allowExcel }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const scope = useRef<HTMLDivElement>(null)
  const dragId = useRef<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [moreOpen, setMoreOpen] = useState<string | null>(null)

  // Which branches the page is editing. Empty = all branches (the main rates and list).
  const [target, setTarget] = useState<string[]>([])
  const chosen = useMemo(() => branches.filter((b) => target.includes(b.id)), [branches, target])
  const forBranch = chosen.length > 0
  const baseline = useMemo(
    () => (chosen.length ? rowsForBranch(initialData, chosen[0]) : initialData),
    [initialData, chosen],
  )
  const difference = useMemo(() => compareBranches(initialData, chosen), [initialData, chosen])

  const [source, setSource] = useState(baseline)
  const [rows, setRows] = useState(() => sortRows(baseline))
  const [edits, setEdits] = useState<Record<string, EditableRate>>({})
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  // Live switches that were pressed: they count as changes where the chosen branches disagree.
  const [liveTouched, setLiveTouched] = useState<Set<string>>(new Set())
  const [view, setView] = useState<'mine' | 'all'>('mine')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [confirmAll, setConfirmAll] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState('')

  // Other branches chosen, or new server data after router.refresh(): adopt it.
  if (source !== baseline) {
    setSource(baseline)
    setRows(sortRows(baseline))
    setEdits({})
    setInvalid(new Set())
    setLiveTouched(new Set())
  }

  const saved = new Map(baseline.map((r) => [r.currency_id, r]))

  /** Rates are "mixed" when saving the same number would still change what some branch shows. */
  const mixed = (id: string) => (forBranch ? difference.rates.has(id) : branches.some((b) => b.rates[id]))

  const rateChanged = (r: CurrencyRateRow) => {
    const e = edits[r.currency_id]
    const s = saved.get(r.currency_id)
    return !!e && !!s && (mixed(r.currency_id) || FIELDS.some(({ key }) => Number(e[key]) !== s[key]))
  }
  const listChangedFor = (r: CurrencyRateRow) => {
    const s = saved.get(r.currency_id)
    return (
      !s ||
      s.has_row !== r.has_row ||
      s.is_enabled !== r.is_enabled ||
      (r.has_row && s.display_order !== r.display_order) ||
      s.decimal_places !== r.decimal_places
    )
  }
  const liveChanged = (r: CurrencyRateRow) =>
    saved.get(r.currency_id)?.is_live !== r.is_live ||
    (forBranch && difference.live.has(r.currency_id) && liveTouched.has(r.currency_id))
  const isChanged = (r: CurrencyRateRow) => rateChanged(r) || listChangedFor(r) || liveChanged(r)
  const changedCount = rows.filter(isChanged).length
  const dirty = changedCount > 0
  const guard = useUnsavedGuard(dirty)

  const enabledCount = rows.filter((r) => r.is_enabled).length
  const mineIds = rows.filter((r) => r.has_row).map((r) => r.currency_id)
  const liveCount = rows.filter((r) => r.is_enabled && r.is_live).length
  const liveEligible = rows.filter((r) => r.is_enabled && r.live_supported)
  const q = search.trim().toLowerCase()
  const showAll = view === 'all' || q !== ''
  const canReorder = !showAll
  const visible = rows.filter((r) => {
    if (!showAll && !r.has_row) return false
    if (!q) return true
    return (
      r.code.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      (r.country ?? '').toLowerCase().includes(q)
    )
  })

  // Saving for all branches replaces whatever individual branches have of their own.
  const listChanged = rows.some(listChangedFor)
  const pushedRateIds = forBranch
    ? []
    : rows.filter((r) => rateChanged(r) || (r.is_live && !saved.get(r.currency_id)?.is_live)).map((r) => r.currency_id)
  const overwritten = forBranch
    ? []
    : branches
        .map((b) => ({
          branch: b,
          list: listChanged && !!b.list,
          codes: rows.filter((r) => pushedRateIds.includes(r.currency_id) && b.rates[r.currency_id]).map((r) => r.code),
        }))
        .filter((o) => o.list || o.codes.length > 0)
  // Switching the main live feed off also ends a branch's own live feed for that currency.
  const liveOffIds = forBranch ? [] : rows.filter((r) => !r.is_live && saved.get(r.currency_id)?.is_live).map((r) => r.currency_id)
  for (const branch of branches) {
    const codes = rows.filter((r) => liveOffIds.includes(r.currency_id) && branch.rates[r.currency_id]?.is_live).map((r) => r.code)
    if (codes.length === 0) continue
    const found = overwritten.find((o) => o.branch.id === branch.id)
    if (found) found.codes = [...new Set([...found.codes, ...codes])]
    else overwritten.push({ branch, list: false, codes })
  }

  function update(currency_id: string, patch: Partial<CurrencyRateRow>) {
    setRows((prev) => sortRows(prev.map((r) => (r.currency_id === currency_id ? { ...r, ...patch } : r))))
    setError('')
  }

  /** A currency joining "my currencies" goes to the end. One that was switched off returns to its old place. */
  function toggleEnabled(row: CurrencyRateRow) {
    if (row.is_enabled) {
      // The live feed belongs to the main settings, so a branch change leaves it alone.
      update(row.currency_id, forBranch ? { is_enabled: false } : { is_enabled: false, is_live: false })
    } else if (row.has_row) {
      update(row.currency_id, { is_enabled: true })
    } else {
      const next = Math.max(0, ...rows.filter((r) => r.has_row).map((r) => r.display_order)) + 1
      update(row.currency_id, { is_enabled: true, has_row: true, display_order: next })
    }
  }

  function setLive(row: CurrencyRateRow, on: boolean) {
    setLiveTouched((prev) => new Set(prev).add(row.currency_id))
    update(row.currency_id, { is_live: on })
  }

  function setAllLive(on: boolean) {
    setLiveTouched(new Set(liveEligible.map((r) => r.currency_id)))
    setRows((prev) => sortRows(prev.map((r) => (r.is_enabled && r.live_supported ? { ...r, is_live: on } : r))))
    setError('')
  }

  /** Puts a currency at a number in the TV order and renumbers the others. */
  function moveTo(currency_id: string, position: number) {
    const mine = rows.filter((r) => r.has_row)
    const from = mine.findIndex((r) => r.currency_id === currency_id)
    const to = Math.min(Math.max(position, 1), mine.length) - 1
    if (from < 0 || from === to) return
    const [moved] = mine.splice(from, 1)
    mine.splice(to, 0, moved)
    const order = new Map(mine.map((r, i) => [r.currency_id, i + 1]))
    setRows((prev) => sortRows(prev.map((r) => (order.has(r.currency_id) ? { ...r, display_order: order.get(r.currency_id)! } : r))))
    setError('')
  }

  const move = (currency_id: string, dir: -1 | 1) => moveTo(currency_id, mineIds.indexOf(currency_id) + 1 + dir)

  function dropOn(targetId: string) {
    const from = dragId.current
    dragId.current = null
    setDragOver(null)
    if (from && from !== targetId) moveTo(from, mineIds.indexOf(targetId) + 1)
  }

  function rateValue(row: CurrencyRateRow, field: RateField) {
    return edits[row.currency_id]?.[field] ?? String(row[field])
  }

  function setRateField(row: CurrencyRateRow, field: RateField, value: string) {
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
    setRows(sortRows(baseline))
    setEdits({})
    setInvalid(new Set())
    setLiveTouched(new Set())
    setError('')
  }

  /** Every typed rate must be a number before anything is sent. */
  function ratesAreValid() {
    const bad = new Set<string>()
    for (const r of rows) {
      if (!r.is_enabled || r.is_live || !edits[r.currency_id]) continue
      for (const { key } of FIELDS) {
        const v = rateValue(r, key)
        if (v !== '' && Number.isNaN(Number(v))) bad.add(`${r.currency_id}:${key}`)
      }
    }
    setInvalid(bad)
    if (bad.size === 0) return true
    setError('Some rates are not numbers. Fix the boxes marked in red.')
    focusRate(scope.current, [...bad][0])
    return false
  }

  const listPayload = () =>
    rows
      .filter((r) => r.has_row)
      .map((r) => ({
        currency_id: r.currency_id,
        is_enabled: r.is_enabled,
        display_order: r.display_order,
        decimal_places: r.decimal_places,
      }))

  /** Sends one request. Returns false (and shows the reason) when it fails. */
  async function send(url: string, method: string, body: unknown, failed: string) {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (res.ok) return true
    const data = await res.json().catch(() => ({}))
    setError(data.error ?? failed)
    return false
  }

  async function saveForBranches() {
    const changes = rows
      .filter((r) => r.is_enabled && (rateChanged(r) || liveChanged(r)))
      .map((r) => {
        // The server fills in the rates of a live currency.
        if (r.is_live) return { currency_id: r.currency_id, live: true }
        if (!rateChanged(r)) return { currency_id: r.currency_id, live: false }
        const was = saved.get(r.currency_id)!
        const fields = FIELDS.filter(({ key }) => mixed(r.currency_id) || Number(rateValue(r, key)) !== was[key])
        return {
          currency_id: r.currency_id,
          live: false,
          ...Object.fromEntries(fields.map(({ key }) => [key, Number(rateValue(r, key)) || 0])),
        }
      })
    const body = { branch_ids: chosen.map((b) => b.id), list: listChanged ? listPayload() : undefined, rates: changes }
    if (!(await send('/api/rates/branches', 'POST', body, 'The branch changes were not saved. Try again.'))) return
    const done = `Saved for ${chosen.map((b) => b.name).join(', ')}. TV screens update within 30 seconds.`
    await finishSave(done, changes.some((c) => c.live))
  }

  async function saveForAll() {
    // 1. Currency selection, order, decimals and live flags
    const currencyPayload = rows.filter((r) => r.has_row).map((r) => ({
      currency_id: r.currency_id,
      is_enabled: r.is_enabled,
      display_order: r.display_order,
      decimal_places: r.decimal_places,
      is_live: r.is_live,
    }))
    if (!(await send('/api/currencies', 'PATCH', currencyPayload, 'Your currencies were not saved. Try again.'))) return

    // 2. Typed-in rates: only currencies that were changed and are not on a live feed
    const ratePayload = rows
      .filter((r) => r.is_enabled && !r.is_live && rateChanged(r))
      .map((r) => ({
        currency_id: r.currency_id,
        buy: Number(rateValue(r, 'buy')) || 0,
        sell: Number(rateValue(r, 'sell')) || 0,
        transfer: Number(rateValue(r, 'transfer')) || 0,
      }))
    if (ratePayload.length > 0 && !(await send('/api/rates', 'POST', ratePayload, 'Your rates were not saved. Try again.'))) return

    // 3. "All branches" means all: drop the branch settings that would hide these changes
    if (overwritten.length > 0) {
      const body = {
        branch_ids: overwritten.map((o) => o.branch.id),
        rate_currency_ids: pushedRateIds,
        live_currency_ids: liveOffIds,
        reset_list: listChanged,
      }
      if (!(await send('/api/rates/branches', 'DELETE', body, 'Saved, but some branches kept their own settings. Try saving again.'))) return
    }

    // 4. Pull live rates for everything switched on
    await finishSave('Saved. TV screens update within 30 seconds.', liveCount > 0)
  }

  async function finishSave(done: string, fetchLive: boolean) {
    let text = done
    let failed = false
    if (fetchLive) {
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
  }

  async function runSave() {
    setSaving(true)
    setError('')
    try {
      await (forBranch ? saveForBranches() : saveForAll())
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  function handleSave() {
    if (!ratesAreValid()) return
    if (overwritten.length > 0) setConfirmAll(true)
    else runSave()
  }

  async function followMain() {
    const res = await fetch('/api/rates/branches', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ branch_ids: chosen.map((b) => b.id), rate_currency_ids: 'all', reset_list: true }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error ?? 'Nothing was changed. Try again.')
    }
    toast('Now following the main rates and currency list.')
    router.refresh()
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
      if (!row.has_row) return { f, node: <span className="text-ink/55">—</span> }
      const locked = !row.is_enabled || row.is_live
      const v = rateValue(row, f.key)
      return {
        f,
        node: (
          <RateInput
            label={`${f.label} price for ${row.code}`}
            rateKey={`${row.currency_id}:${f.key}`}
            value={locked ? (Number(v) ? formatRate(Number(v), dec) : '') : v}
            decimals={dec}
            disabled={locked}
            invalid={invalid.has(`${row.currency_id}:${f.key}`)}
            onChange={(next) => setRateField(row, f.key, next)}
          />
        ),
      }
    })

  const subline = (row: CurrencyRateRow, changed: boolean) => {
    if (!row.has_row) return showAll && row.country ? row.country : undefined
    const word = !row.is_enabled
      ? 'Off · hidden from TV'
      : forBranch && difference.rates.has(row.currency_id)
        ? 'Differs between branches'
        : modeWord(row, forBranch)
    return `${word}${changed ? ' · Not saved' : ''}`
  }

  const positionBox = (row: CurrencyRateRow) =>
    row.has_row ? (
      <PositionInput
        code={row.code}
        position={mineIds.indexOf(row.currency_id) + 1}
        total={mineIds.length}
        onMove={(to) => moveTo(row.currency_id, to)}
      />
    ) : null

  /** Rarely used settings: decimal places and the keyboard-friendly way to reorder. */
  const morePanel = (row: CurrencyRateRow, dec: number) => {
    const idx = mineIds.indexOf(row.currency_id)
    return (
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4 rounded-lg bg-ink/5 p-4">
        {row.is_enabled && (
          <Field label="Decimal places" hint="The fewest digits after the point. Small rates show more so they stay accurate.">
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
        {row.has_row && (
          <div>
            <p className="mb-2 text-base font-bold">Position on the TV</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => move(row.currency_id, -1)} disabled={idx <= 0} aria-label={`Move ${row.code} up`} className={btnSmall}>
                Move up
              </button>
              <button
                type="button"
                onClick={() => move(row.currency_id, 1)}
                disabled={idx === mineIds.length - 1}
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

      {branches.length > 0 && (
        <BranchPicker branches={branches} selected={target}
          onChange={(ids) => {
            setTarget(ids)
            setError('')
          }}
          locked={dirty || saving}>
          {forBranch && (
            <>
              {chosen.length > 1 && (difference.lists || difference.rates.size > 0) && (
                <p className="text-base">
                  These branches do not match yet. The page shows <strong>{chosen[0].name}</strong>. Saving a list or
                  rate change gives every chosen branch what you see.
                </p>
              )}
              {chosen.some((b) => b.list || Object.keys(b.rates).length > 0) && (
                <button type="button" onClick={() => setConfirmReset(true)} disabled={dirty} className={`${btnSmall} self-start`}>
                  Follow the main settings again
                </button>
              )}
            </>
          )}
        </BranchPicker>
      )}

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
              {!allowLive
                ? 'Live rates are not included in your plan.'
                : forBranch
                  ? 'A currency on the live feed follows the market by itself, so you cannot type its rates. Switch it off to type your own for the ticked branches.'
                  : 'A currency on the live feed follows the market by itself, so you cannot type its rates. All start switched off.'}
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
            { value: 'mine', label: 'My currencies', count: mineIds.length },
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
      {mineIds.length > 1 && (
        <p className="mb-4 text-base text-ink/80">
          The number beside a currency is its place on your TV screens. Type a new number and press Enter to move it.
          <span className="hidden 2xl:inline">
            {canReorder && (
              <>
                {' '}
                You can also drag the <span aria-hidden="true" className="font-bold">⠿</span> handle.
              </>
            )}
          </span>
        </p>
      )}

      {visible.length === 0 ? (
        <Empty title={q ? 'No currency matches your search' : 'You have not chosen any currencies yet'}>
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
          <div className="hidden overflow-x-auto 2xl:block">
            <table className={`${tableCls} min-w-[1040px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} w-px !px-2 text-left`}>No.</th>
                  <th className={`${thCls} text-left`}>Currency</th>
                  {FIELDS.map((f) => (
                    <th key={f.key} className={`${thCls} !px-2 text-right`}>{f.label}</th>
                  ))}
                  <th className={`${thCls} border-l-2 border-ink/10 !px-2 text-center`}>Live feed</th>
                  <th className={`${thCls} !px-2 text-center`}>On TV</th>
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
                  const draggable = canReorder && row.has_row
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
                          dragOver === row.currency_id ? 'bg-led/30' : changed ? 'bg-led/15' : row.has_row && !row.is_enabled ? 'bg-ink/10' : ''
                        }`}
                      >
                        <td className="pl-1">
                          <div className="flex items-center gap-1">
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
                              className="grid h-10 w-6 cursor-grab select-none place-items-center rounded-md text-2xl leading-none text-ink/60 hover:bg-ink/10 hover:text-ink active:cursor-grabbing"
                            >
                              ⠿
                            </span>
                          )}
                          {positionBox(row)}
                          </div>
                        </td>
                        <td className="max-w-56 px-3 py-3">
                          <CurrencyCell code={row.code} name={row.name} flagPath={row.flag_path} muted={!row.is_enabled} extra={subline(row, changed)} />
                        </td>
                        {boxes.map(({ f, node }) => (
                          <td key={f.key} className="px-2 py-3 text-right">{node}</td>
                        ))}
                        <td className="border-l-2 border-ink/10 px-2 py-3 text-center">
                          <div className="flex flex-col items-center">
                            <Switch
                              compact
                              checked={row.is_live}
                              onChange={() => setLive(row, !row.is_live)}
                              label={`Live feed for ${row.code}`}
                              disabled={!!hint}
                            />
                            {hint && <p className="text-sm text-ink/75">{hint}</p>}
                          </div>
                        </td>
                        <td className="px-2 py-3 text-center">
                          <Switch
                            compact
                            checked={row.is_enabled}
                            onChange={() => toggleEnabled(row)}
                            label={`Show ${row.code} on TV`}
                          />
                        </td>
                        <td className="px-2 py-3 text-right">{moreButton(row)}</td>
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
          <ul className="grid gap-4 2xl:hidden">
            {visible.map((row) => {
              const dec = row.decimal_places ?? row.default_decimals
              const changed = isChanged(row)
              const boxes = rateBoxes(row, dec)
              const hint = liveHint(row)
              return (
                <li
                  key={row.currency_id}
                  className={`rounded-xl border-2 p-5 ${row.has_row && !row.is_enabled ? 'border-ink/30' : 'border-ink'} ${
                    changed ? 'bg-led/15' : row.has_row && !row.is_enabled ? 'bg-ink/10' : 'bg-white'
                  }`}
                >
                  {row.has_row && (
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold">
                      <span>No.</span>
                      {positionBox(row)}
                    </div>
                  )}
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

                  {row.has_row && (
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
                            onChange={() => setLive(row, !row.is_live)}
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

      {allowExcel && !forBranch && (
        <div className="mt-14">
          <ExcelImport disabled={dirty} />
        </div>
      )}

      <SaveBar
        count={changedCount}
        saving={saving}
        onSave={handleSave}
        onDiscard={discard}
        error={dirty ? error : ''}
        saveLabel={forBranch ? `Save for ${chosen.length === 1 ? chosen[0].name : plural(chosen.length, 'branch', 'branches')}` : branches.length > 1 ? 'Save for all branches' : undefined}
      />

      <ConfirmDialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        title="Apply to all branches?"
        confirmLabel="Apply to all branches"
        onConfirm={runSave}
      >
        <p>Some branches have settings of their own. Saving for all branches replaces them:</p>
        <ul className="list-disc space-y-1 pl-6">
          {overwritten.map((o) => (
            <li key={o.branch.id}>
              <strong>{o.branch.name}</strong>:{' '}
              {[o.list ? 'its own currency list' : '', o.codes.length ? `its own rates for ${o.codes.join(', ')}` : ''].filter(Boolean).join(' and ')}
            </li>
          ))}
        </ul>
        <p>To leave a branch as it is, cancel and choose only the other branches at the top of the page.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Follow the main settings again?"
        confirmLabel="Follow main settings"
        destructive
        onConfirm={followMain}
      >
        <p>
          {chosen.map((b) => b.name).join(', ')} will drop their own rates and currency list and show the same as the main
          settings. This cannot be undone.
        </p>
      </ConfirmDialog>
      {guard}
    </div>
  )
}

