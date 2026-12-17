import { createAdminClient } from '@/lib/supabase/admin'
import { MAX_RATE_DECIMALS } from '@/lib/format-rate'
import type { Database } from '@/types/database.types'

const FRANKFURTER = 'https://api.frankfurter.dev/v2'

// Live rates are refreshed lazily — Frankfurter only publishes once a day, so polling
// faster than this just burns requests.
export const LIVE_STALE_MS = 60 * 60 * 1000

// Remittance currencies: Transfer is quoted the other way round, as how many of them
// one unit of the main currency buys (INR 25.07 for 1 AED). Buy and Sell are not.
const REVERSED_TRANSFER = new Set(['INR', 'PKR', 'BDT', 'PHP', 'NPR', 'LKR', 'IDR'])

interface FrankfurterRate {
  base: string
  quote: string
  rate: number
}

/** Currency codes Frankfurter can quote. Cached for a day by Next's fetch cache. */
export async function getLiveSupportedCodes(): Promise<string[]> {
  try {
    const res = await fetch(`${FRANKFURTER}/currencies`, { next: { revalidate: 86400 } })
    if (!res.ok) return []
    const list = (await res.json()) as { iso_code: string }[]
    return list.map((c) => c.iso_code)
  } catch {
    return []
  }
}

/**
 * Fetches quotes with `base` as the base currency: how many units of each currency
 * one unit of `base` buys. Returns null if Frankfurter is unreachable or rejects the base.
 */
async function fetchQuotes(base: string): Promise<Record<string, number> | null> {
  try {
    const res = await fetch(`${FRANKFURTER}/rates?base=${encodeURIComponent(base)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const rows = (await res.json()) as FrankfurterRate[]
    return Object.fromEntries(rows.map((r) => [r.quote, r.rate]))
  } catch {
    return null
  }
}

export interface LiveRefreshResult {
  updated: number
  skipped: string[]
  error?: string
}

/** Currencies that individual branches have put on their own live feed. */
async function branchLiveRows(customer_id: string) {
  const { data, error } = await createAdminClient()
    .from('branch_rate_overrides')
    .select('branch_id, currency_id, updated_at, currencies(code), branches!inner(customer_id)')
    .eq('branches.customer_id', customer_id)
    .eq('is_live', true)
  if (error) console.error('[live-rates] branch rows:', error.message)
  return data ?? []
}

/**
 * Overwrites buy/sell/transfer for every live-enabled currency of a customer with the
 * current Frankfurter rate. Rates are stored the way the rest of the app does:
 * base-currency units per 1 unit of the foreign currency (except REVERSED_TRANSFER).
 */
export async function refreshLiveRates(customer_id: string): Promise<LiveRefreshResult> {
  const supabase = createAdminClient()

  const { data: customer } = await supabase
    .from('customers')
    .select('base_currency')
    .eq('id', customer_id)
    .single()
  if (!customer) return { updated: 0, skipped: [], error: 'Customer not found' }

  const { data: liveRows } = await supabase
    .from('customer_currencies')
    .select('currency_id, currencies(code)')
    .eq('customer_id', customer_id)
    .eq('is_enabled', true)
    .eq('is_live', true)

  const branchRows = await branchLiveRows(customer_id)
  const mainRows = liveRows ?? []
  if (mainRows.length === 0 && branchRows.length === 0) return { updated: 0, skipped: [] }

  const quotes = await fetchQuotes(customer.base_currency)
  if (!quotes) {
    return { updated: 0, skipped: [], error: 'Could not reach Frankfurter for live rates' }
  }

  const now = new Date().toISOString()
  const skipped = new Set<string>()
  const upserts: Database['public']['Tables']['rates']['Insert'][] = []
  const branchUpserts: Database['public']['Tables']['branch_rate_overrides']['Insert'][] = []

  /** Buy, Sell and Transfer for a row, or null (and noted as skipped) when there is no quote. */
  const quoteFor = (currencies: unknown) => {
    const cur = currencies as { code: string } | { code: string }[] | null
    const code = Array.isArray(cur) ? cur[0]?.code : cur?.code
    if (!code) return null
    const perBase = quotes[code]
    if (!perBase || perBase <= 0) {
      skipped.add(code)
      return null
    }
    const round = (n: number) => Number(n.toFixed(MAX_RATE_DECIMALS))
    const value = round(1 / perBase)
    return { buy: value, sell: value, transfer: REVERSED_TRANSFER.has(code) ? round(perBase) : value }
  }

  for (const row of mainRows) {
    const quote = quoteFor(row.currencies)
    if (!quote) continue
    upserts.push({
      customer_id,
      currency_id: row.currency_id,
      ...quote,
      mode: 'live',
      updated_by: null,
      updated_at: now,
    })
  }

  for (const row of branchRows) {
    const quote = quoteFor(row.currencies)
    if (!quote) continue
    branchUpserts.push({
      branch_id: row.branch_id,
      currency_id: row.currency_id,
      ...quote,
      is_live: true,
      updated_by: null,
      updated_at: now,
    })
  }

  if (upserts.length > 0) {
    const { error } = await supabase
      .from('rates')
      .upsert(upserts, { onConflict: 'customer_id,currency_id' })
    if (error) return { updated: 0, skipped: [...skipped], error: error.message }
  }

  if (branchUpserts.length > 0) {
    const { error } = await supabase
      .from('branch_rate_overrides')
      .upsert(branchUpserts, { onConflict: 'branch_id,currency_id' })
    if (error) return { updated: 0, skipped: [...skipped], error: error.message }
  }

  const updated = new Set([...upserts, ...branchUpserts].map((r) => r.currency_id)).size
  return { updated, skipped: [...skipped] }
}

// Per-process throttle so a failing/unsupported currency doesn't trigger a Frankfurter call on every TV poll.
const lastAttempt = new Map<string, number>()
const RETRY_MS = 10 * 60 * 1000

/** Refreshes only if the oldest live rate for this customer is older than LIVE_STALE_MS. */
export async function refreshLiveRatesIfStale(customer_id: string): Promise<void> {
  if (Date.now() - (lastAttempt.get(customer_id) ?? 0) < RETRY_MS) return

  const supabase = createAdminClient()

  const { data: liveRows } = await supabase
    .from('customer_currencies')
    .select('currency_id')
    .eq('customer_id', customer_id)
    .eq('is_enabled', true)
    .eq('is_live', true)
  const branchRows = await branchLiveRows(customer_id)
  const mainRows = liveRows ?? []
  if (mainRows.length === 0 && branchRows.length === 0) return

  const { data: rates } = await supabase
    .from('rates')
    .select('currency_id, mode, updated_at')
    .eq('customer_id', customer_id)
    .in('currency_id', mainRows.map((r) => r.currency_id))

  const fresh = new Map(
    (rates ?? [])
      .filter((r) => r.mode === 'live')
      .map((r) => [r.currency_id, new Date(r.updated_at).getTime()])
  )
  const cutoff = Date.now() - LIVE_STALE_MS
  const stale =
    mainRows.some((r) => (fresh.get(r.currency_id) ?? 0) < cutoff) ||
    branchRows.some((r) => new Date(r.updated_at).getTime() < cutoff)
  if (stale) {
    lastAttempt.set(customer_id, Date.now())
    await refreshLiveRates(customer_id)
  }
}
