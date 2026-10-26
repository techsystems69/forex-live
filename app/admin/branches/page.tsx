import { requireAdmin, getCustomerWithPlan } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import BranchList from './BranchList'

export default async function BranchesPage() {
  const user = await requireAdmin()
  const customer = await getCustomerWithPlan(user.customer_id)
  const supabase = createAdminClient()

  const [{ data: branches }, { data: statusRows }, { data: screens }] = await Promise.all([
    supabase
      .from('branches')
      .select('id, name, location_note, is_active')
      .eq('customer_id', user.customer_id)
      .order('created_at', { ascending: true }),
    supabase
      .from('v_branch_screen_status')
      .select('branch_id, screens_online')
      .eq('customer_id', user.customer_id),
    supabase.from('screens').select('branch_id').eq('customer_id', user.customer_id),
  ])

  const online = Object.fromEntries((statusRows ?? []).map((s) => [s.branch_id, Number(s.screens_online ?? 0)]))
  const screenCount: Record<string, number> = {}
  for (const s of screens ?? []) screenCount[s.branch_id] = (screenCount[s.branch_id] ?? 0) + 1

  return (
    <BranchList
      initialBranches={(branches ?? []).map((b) => ({
        ...b,
        screens_total: screenCount[b.id] ?? 0,
        screens_online: online[b.id] ?? 0,
      }))}
      maxBranches={customer?.plan.max_branches ?? 5}
    />
  )
}
