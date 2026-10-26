import { requireDistributor } from '@/lib/distributor-auth'
import { OVERVIEW_COLUMNS } from '@/lib/customer-limits'
import { createAdminClient } from '@/lib/supabase/admin'
import Link from 'next/link'
import CustomerList from './CustomerList'
import { PageHeader, btnPrimary } from '@/components/ui'

export default async function DistributorCustomersPage() {
  await requireDistributor()
  const supabase = createAdminClient()

  const { data } = await supabase
    .from('v_distributor_overview')
    .select(OVERVIEW_COLUMNS)
    .order('name', { ascending: true })

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Every business you’ve given access to. See who is active, how long their plan has left, and how much they are using."
        actions={
          <Link href="/distributor/customers/new" className={btnPrimary}>
            + Add customer
          </Link>
        }
      />

      <CustomerList initialCustomers={(data ?? []) as Parameters<typeof CustomerList>[0]['initialCustomers']} />
    </div>
  )
}
