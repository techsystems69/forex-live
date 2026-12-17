// Shared shapes and pure helpers for the Rates page. Safe on server and client.

export interface CurrencyRateRow {
  currency_id: string
  code: string
  name: string
  country: string | null
  flag_path: string
  default_decimals: number
  sort_order: number
  has_row: boolean // in "my currencies" (switched on or off)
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
  own_rate?: boolean // the shown rate belongs to the chosen branch, not the main rates
}

export type RateField = 'buy' | 'sell' | 'transfer'

export const FIELDS: { key: RateField; label: string }[] = [
  { key: 'buy', label: 'Buy' },
  { key: 'sell', label: 'Sell' },
  { key: 'transfer', label: 'Transfer' },
]

export interface BranchData {
  id: string
  name: string
  /** null = this branch follows the main currency list. */
  list: Record<string, { is_enabled: boolean; display_order: number; decimal_places: number | null }> | null
  /** Only the currencies this branch has its own rate or live feed for. */
  rates: Record<string, Record<RateField, number> & { is_live: boolean }>
}

/** "My currencies" first, in TV order (switched-off ones keep their place), then the rest of the world list. */
export function sortRows(rows: CurrencyRateRow[]) {
  return [...rows].sort((a, b) => {
    if (a.has_row !== b.has_row) return a.has_row ? -1 : 1
    if (a.has_row && a.display_order !== b.display_order) return a.display_order - b.display_order
    return a.sort_order - b.sort_order || a.code.localeCompare(b.code)
  })
}

/** What one branch shows: its own list and rates where it has them, the main ones otherwise. */
export function rowsForBranch(main: CurrencyRateRow[], branch: BranchData): CurrencyRateRow[] {
  return main.map((r) => {
    const item = branch.list?.[r.currency_id]
    const own = branch.rates[r.currency_id]
    return {
      ...r,
      ...(branch.list && {
        has_row: !!item,
        is_enabled: item?.is_enabled ?? false,
        display_order: item?.display_order ?? 0,
        decimal_places: item?.decimal_places ?? null,
      }),
      ...own,
      is_live: own ? own.is_live : r.is_live,
      own_rate: !!own,
    }
  })
}

const listSignature = (rows: CurrencyRateRow[]) =>
  sortRows(rows)
    .filter((r) => r.has_row)
    .map((r) => `${r.currency_id}:${r.is_enabled}:${r.decimal_places}`)
    .join('|')

/** Where the chosen branches do not currently match each other. */
export function compareBranches(main: CurrencyRateRow[], chosen: BranchData[]) {
  const views = chosen.map((b) => rowsForBranch(main, b))
  const rates = new Set<string>()
  const live = new Set<string>()
  for (const view of views.slice(1)) {
    view.forEach((row, i) => {
      if (FIELDS.some(({ key }) => row[key] !== views[0][i][key])) rates.add(row.currency_id)
      if (row.is_live !== views[0][i].is_live) live.add(row.currency_id)
    })
  }
  const lists = new Set(views.map(listSignature)).size > 1
  return { rates, live, lists }
}
