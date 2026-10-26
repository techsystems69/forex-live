import { requireDistributor } from '@/lib/distributor-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import NewCustomerForm from './NewCustomerForm'
import { PageHeader } from '@/components/ui'

export default async function NewCustomerPage() {
  await requireDistributor()
  const supabase = createAdminClient()

  const { data: plans } = await supabase
    .from('plans')
    .select('id, name, max_branches, max_screens, storage_mb, duration_days')
    .eq('is_active', true)
    .order('name', { ascending: true })

  return (
    <div>
      <PageHeader
        back={{ href: '/distributor/customers', label: 'Customers' }}
        title="New customer"
        description="Fill in the details below. You will get a license key to send to the customer."
      />
      <NewCustomerForm plans={plans ?? []} />
    </div>
  )
}
