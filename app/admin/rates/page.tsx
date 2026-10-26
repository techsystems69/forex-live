import { requireAdmin, getCustomerWithPlan } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLiveSupportedCodes } from '@/lib/live-rates'
import { Empty, PageHeader } from '@/components/ui'
import RatesManager, { type CurrencyRateRow } from './RatesManager'

export default async function RatesPage() {
  const user = await requireAdmin()
  const customer = await getCustomerWithPlan(user.customer_id)
  const supabase = createAdminClient()

  const [{ data: currencies }, { data: ccRows }, { data: rateRows }, liveCodes] = await Promise.all([
    supabase.from('currencies').select('*').eq('is_active', true),
    supabase.from('customer_currencies').select('*').eq('customer_id', user.customer_id),
    supabase
      .from('rates')
      .select('currency_id, buy, sell, transfer, mode, updated_at')
      .eq('customer_id', user.customer_id),
    getLiveSupportedCodes(),
  ])

  const ccMap = new Map((ccRows ?? []).map((r) => [r.currency_id, r]))
  const rateMap = new Map((rateRows ?? []).map((r) => [r.currency_id, r]))
  const liveSet = new Set(liveCodes)

  const rows: CurrencyRateRow[] = (currencies ?? []).map((cur) => {
    const cc = ccMap.get(cur.id)
    const rate = rateMap.get(cur.id)
    return {
      currency_id: cur.id,
      code: cur.code,
      name: cur.name,
      country: cur.country,
      flag_path: cur.flag_path ?? '/globe.svg',
      default_decimals: cur.default_decimals,
      sort_order: cur.sort_order,
      has_row: !!cc,
      is_enabled: cc?.is_enabled ?? false,
      display_order: cc?.display_order ?? 0,
      decimal_places: cc?.decimal_places ?? null,
      is_live: cc?.is_live ?? false,
      live_supported: liveSet.has(cur.code),
      buy: Number(rate?.buy ?? 0),
      sell: Number(rate?.sell ?? 0),
      transfer: Number(rate?.transfer ?? 0),
      mode: rate?.mode ?? null,
      updated_at: rate?.updated_at ?? null,
    }
  })

  if (rows.length === 0) {
    return (
      <div>
        <PageHeader title="Rates" description="Choose the currencies shown on your TV screens and set their rates." />
        <Empty title="No currencies are available yet">
          The world currency list has not been loaded. Ask your provider to run{' '}
          <code className="font-mono font-bold">DB/migration_003_world_currencies_live.sql</code>.
        </Empty>
      </div>
    )
  }

  return (
    <RatesManager
      initialData={rows}
      baseCurrency={customer?.base_currency ?? 'AED'}
      allowLive={customer?.plan.allow_live_rates ?? false}
      allowExcel={customer?.plan.allow_excel_import ?? false}
    />
  )
}
