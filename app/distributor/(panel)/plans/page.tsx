import { requireDistributor } from '@/lib/distributor-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import PlanManager from './PlanManager'
import { PageHeader } from '@/components/ui'

export default async function PlansPage() {
  await requireDistributor()
  const supabase = createAdminClient()

  const { data } = await supabase
    .from('plans')
    .select('id, name, max_branches, max_screens, storage_mb, allow_live_rates, allow_excel_import, allow_layout_config, allow_branch_rate_edit, duration_days, price_note, is_active, created_at')
    .order('name', { ascending: true })

  return (
    <div>
      <PageHeader
        title="Plans"
        description="The plans you can give to customers. A plan decides how many branches and screens they can have and how much they can upload."
      />
      <PlanManager initialPlans={(data ?? []) as Parameters<typeof PlanManager>[0]['initialPlans']} />
    </div>
  )
}
