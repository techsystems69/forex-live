import { createClient } from '@/lib/supabase/server'
import { refreshLiveRates } from '@/lib/live-rates'

// Pulls the latest Frankfurter rates for every live-enabled currency of the caller's customer.
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('users')
    .select('customer_id, role')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin') {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const result = await refreshLiveRates(profile.customer_id)
  if (result.error) return Response.json({ error: result.error, ...result }, { status: 502 })
  return Response.json({ ok: true, ...result })
}
