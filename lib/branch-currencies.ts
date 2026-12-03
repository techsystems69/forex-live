import type { createAdminClient } from '@/lib/supabase/admin'

type Admin = ReturnType<typeof createAdminClient>

const PAGE = 1000

/** Reads every row of a query. Supabase returns at most 1000 rows per request. */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if ((data?.length ?? 0) < PAGE) return rows
  }
}

/**
 * The currencies a branch's TVs show, in order. A branch with rows in
 * `branch_currencies` has its own list; otherwise it follows the main list.
 */
export async function getBranchCurrencies(supabase: Admin, customerId: string, branchId: string) {
  const columns = 'currency_id, is_enabled, display_order, decimal_places, currencies(code, name, flag_path, default_decimals)'

  const own = await supabase.from('branch_currencies').select(columns).eq('branch_id', branchId).order('display_order')
  if (own.error) throw new Error(own.error.message)
  if (own.data.length > 0) return own.data.filter((r) => r.is_enabled)

  const main = await supabase
    .from('customer_currencies')
    .select(columns)
    .eq('customer_id', customerId)
    .eq('is_enabled', true)
    .order('display_order')
  if (main.error) throw new Error(main.error.message)
  return main.data
}
