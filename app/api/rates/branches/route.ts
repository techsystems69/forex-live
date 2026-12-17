import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Rates and currency lists for chosen branches.
//   POST   gives the chosen branches their own rates and/or currency list.
//   DELETE puts the chosen branches back on the main rates and/or main list.

type Field = 'buy' | 'sell' | 'transfer'
const FIELDS: Field[] = ['buy', 'sell', 'transfer']

interface RateChange {
  currency_id: string
  buy?: number
  sell?: number
  transfer?: number
  live?: boolean
}

interface ListRow {
  currency_id: string
  is_enabled: boolean
  display_order: number
  decimal_places: number | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string' && UUID.test(id))

/** Signed-in admin with an active plan, and branches that all belong to them. */
async function authorise(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized', status: 401 } as const

  const { data: profile } = await supabase.from('users').select('id, customer_id, role').eq('id', user.id).single()
  if (!profile || profile.role !== 'admin') return { error: 'Unauthorized', status: 401 } as const

  const body = await request.json().catch(() => null)
  if (!body || !isIdList(body.branch_ids) || body.branch_ids.length === 0) {
    return { error: 'Choose at least one branch', status: 400 } as const
  }
  const branchIds = [...new Set<string>(body.branch_ids)]

  const admin = createAdminClient()
  const [{ data: customer }, { data: branches }] = await Promise.all([
    admin.from('customers').select('plan_expires_at, is_active, plans(allow_live_rates)').eq('id', profile.customer_id).single(),
    admin.from('branches').select('id').eq('customer_id', profile.customer_id).in('id', branchIds),
  ])
  if (!customer?.is_active || new Date(customer.plan_expires_at) < new Date()) {
    return { error: 'Plan expired or account inactive', status: 403 } as const
  }
  if ((branches?.length ?? 0) !== branchIds.length) return { error: 'Branch not found', status: 404 } as const

  const planRaw = customer.plans as unknown as { allow_live_rates: boolean } | { allow_live_rates: boolean }[] | null
  const plan = Array.isArray(planRaw) ? planRaw[0] : planRaw

  return { admin, body, branchIds, userId: profile.id, customerId: profile.customer_id, allowLive: !!plan?.allow_live_rates } as const
}

export async function POST(request: NextRequest) {
  const ctx = await authorise(request)
  if ('error' in ctx) return Response.json({ error: ctx.error }, { status: ctx.status })
  const { admin, body, branchIds, userId, customerId, allowLive } = ctx

  const list: ListRow[] | undefined = body.list
  const rates: RateChange[] = body.rates ?? []

  if (list !== undefined) {
    const ok =
      Array.isArray(list) &&
      list.length > 0 &&
      isIdList(list.map((r) => r.currency_id)) &&
      list.every((r) => Number.isInteger(r.display_order) && (r.decimal_places === null || [0, 2, 3, 4].includes(r.decimal_places)))
    if (!ok) return Response.json({ error: 'The currency list is not valid' }, { status: 400 })
  }
  if (!Array.isArray(rates) || !isIdList(rates.map((r) => r.currency_id))) {
    return Response.json({ error: 'The rates are not valid' }, { status: 400 })
  }
  for (const r of rates) {
    if (FIELDS.some((f) => r[f] !== undefined && !(Number.isFinite(r[f]) && r[f]! >= 0))) {
      return Response.json({ error: 'Rates must be numbers, 0 or higher' }, { status: 400 })
    }
  }

  if (!allowLive && rates.some((r) => r.live)) {
    return Response.json({ error: 'Live rates are not included in your plan' }, { status: 403 })
  }

  const now = new Date().toISOString()
  const rateIds = rates.map((r) => r.currency_id)

  for (const branchId of branchIds) {
    if (list) {
      const { error } = await admin.from('branch_currencies').upsert(
        list.map((r) => ({
          branch_id: branchId,
          currency_id: r.currency_id,
          is_enabled: !!r.is_enabled,
          display_order: r.display_order,
          decimal_places: r.decimal_places,
          updated_at: now,
        })),
        { onConflict: 'branch_id,currency_id' },
      )
      if (error) return Response.json({ error: error.message }, { status: 500 })

      const { error: pruneError } = await admin
        .from('branch_currencies')
        .delete()
        .eq('branch_id', branchId)
        .not('currency_id', 'in', `(${list.map((r) => r.currency_id).join(',')})`)
      if (pruneError) return Response.json({ error: pruneError.message }, { status: 500 })
    }

    if (rates.length === 0) continue

    // Only the boxes that were changed are replaced; the rest keep this branch's current value.
    const [own, main] = await Promise.all([
      admin.from('branch_rate_overrides').select('currency_id, buy, sell, transfer').eq('branch_id', branchId).in('currency_id', rateIds),
      admin.from('rates').select('currency_id, buy, sell, transfer').eq('customer_id', customerId).in('currency_id', rateIds),
    ])
    if (own.error || main.error) return Response.json({ error: (own.error ?? main.error)!.message }, { status: 500 })

    const ownMap = new Map(own.data.map((r) => [r.currency_id, r]))
    const mainMap = new Map(main.data.map((r) => [r.currency_id, r]))

    const { error } = await admin.from('branch_rate_overrides').upsert(
      rates.map((r) => {
        const current = ownMap.get(r.currency_id) ?? mainMap.get(r.currency_id)
        return {
          branch_id: branchId,
          currency_id: r.currency_id,
          buy: r.buy ?? Number(current?.buy ?? 0),
          sell: r.sell ?? Number(current?.sell ?? 0),
          transfer: r.transfer ?? Number(current?.transfer ?? 0),
          is_live: r.live === true,
          updated_by: userId,
          updated_at: now,
        }
      }),
      { onConflict: 'branch_id,currency_id' },
    )
    if (error) return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ ok: true })
}

export async function DELETE(request: NextRequest) {
  const ctx = await authorise(request)
  if ('error' in ctx) return Response.json({ error: ctx.error }, { status: ctx.status })
  const { admin, body, branchIds } = ctx

  const rateIds: unknown = body.rate_currency_ids
  if (rateIds !== undefined && rateIds !== 'all' && !isIdList(rateIds)) {
    return Response.json({ error: 'The currencies are not valid' }, { status: 400 })
  }

  if (rateIds === 'all') {
    const { error } = await admin.from('branch_rate_overrides').delete().in('branch_id', branchIds)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  } else if (isIdList(rateIds) && rateIds.length > 0) {
    const { error } = await admin.from('branch_rate_overrides').delete().in('branch_id', branchIds).in('currency_id', rateIds)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  }

  // Only rows on a branch's own live feed; its typed rates stay.
  const liveIds: unknown = body.live_currency_ids
  if (isIdList(liveIds) && liveIds.length > 0) {
    const { error } = await admin
      .from('branch_rate_overrides')
      .delete()
      .in('branch_id', branchIds)
      .in('currency_id', liveIds)
      .eq('is_live', true)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  }

  if (body.reset_list) {
    const { error } = await admin.from('branch_currencies').delete().in('branch_id', branchIds)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ ok: true })
}
