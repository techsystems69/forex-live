import { requireDistributor } from '@/lib/distributor-auth'
import { OVERVIEW_COLUMNS } from '@/lib/customer-limits'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import CustomerDetail from './CustomerDetail'
import { PageHeader } from '@/components/ui'

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireDistributor()
  const { id } = await params
  const supabase = createAdminClient()

  const [{ data: customer }, { data: keys }, { data: plans }] = await Promise.all([
    supabase
      .from('v_distributor_overview')
      .select(OVERVIEW_COLUMNS)
      .eq('id', id)
      .single(),
    supabase
      .from('license_keys')
      .select('id, label, issued_at, expires_at, redeemed_at, redeemed_by, is_revoked')
      .eq('customer_id', id)
      .order('issued_at', { ascending: false }),
    supabase
      .from('plans')
      .select('id, name, max_branches, max_screens')
      .eq('is_active', true)
      .order('name', { ascending: true }),
  ])

  if (!customer) notFound()

  return (
    <div>
      <PageHeader back={{ href: '/distributor/customers', label: 'Customers' }} title={customer.name} />
      <CustomerDetail customer={customer} keys={keys ?? []} plans={plans ?? []} customerId={id} />
    </div>
  )
}
