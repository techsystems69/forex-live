import { createAdminClient } from '@/lib/supabase/admin'
import type { Database } from '@/types/database.types'

const FRANKFURTER = 'https://api.frankfurter.dev/v2'

// Live rates are refreshed lazily — Frankfurter only publishes once a day, so polling
// faster than this just burns requests.
export const LIVE_STALE_MS = 60 * 60 * 1000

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

/**
 * Overwrites buy/sell/transfer for every live-enabled currency of a customer with the
 * current Frankfurter rate. Rates are stored the way the rest of the app does:
 * base-currency units per 1 unit of the foreign currency.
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

  if (!liveRows || liveRows.length === 0) return { updated: 0, skipped: [] }

  const quotes = await fetchQuotes(customer.base_currency)
  if (!quotes) {
    return { updated: 0, skipped: [], error: 'Could not reach Frankfurter for live rates' }
  }

  const now = new Date().toISOString()
  const skipped: string[] = []
  const upserts: Database['public']['Tables']['rates']['Insert'][] = []

  for (const row of liveRows) {
    const cur = row.currencies as unknown as { code: string } | { code: string }[] | null
    const code = Array.isArray(cur) ? cur[0]?.code : cur?.code
    if (!code) continue
    const perBase = quotes[code]
    if (!perBase || perBase <= 0) {
      skipped.push(code)
      continue
    }
    const value = Number((1 / perBase).toFixed(4))
    upserts.push({
      customer_id,
      currency_id: row.currency_id,
      buy: value,
      sell: value,
      transfer: value,
      mode: 'live',
      updated_by: null,
      updated_at: now,
    })
  }

  if (upserts.length > 0) {
    const { error } = await supabase
      .from('rates')
      .upsert(upserts, { onConflict: 'customer_id,currency_id' })
    if (error) return { updated: 0, skipped, error: error.message }
  }

  return { updated: upserts.length, skipped }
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
  if (!liveRows || liveRows.length === 0) return

  const { data: rates } = await supabase
    .from('rates')
    .select('currency_id, mode, updated_at')
    .eq('customer_id', customer_id)
    .in('currency_id', liveRows.map((r) => r.currency_id))

  const fresh = new Map(
    (rates ?? [])
      .filter((r) => r.mode === 'live')
      .map((r) => [r.currency_id, new Date(r.updated_at).getTime()])
  )
  const cutoff = Date.now() - LIVE_STALE_MS
  const stale = liveRows.some((r) => (fresh.get(r.currency_id) ?? 0) < cutoff)
  if (stale) {
    lastAttempt.set(customer_id, Date.now())
    await refreshLiveRates(customer_id)
  }
}
