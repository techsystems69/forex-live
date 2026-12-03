import { requireDistributor } from '@/lib/distributor-auth'
import { OVERVIEW_COLUMNS } from '@/lib/customer-limits'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import CustomerDetail from './CustomerDetail'
import ScreenPasswords from './ScreenPasswords'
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

  const [screenResult, policyResult] = await Promise.all([
    supabase
      .from('screens')
      .select('id, name, branches(name)')
      .eq('customer_id', id)
      .order('branch_id')
      .order('created_at'),
    supabase.from('customer_screen_policies').select('require_password').eq('customer_id', id).maybeSingle(),
  ])
  const screenIds = (screenResult.data ?? []).map((s) => s.id)
  const lockResult = screenIds.length
    ? await supabase.from('screen_locks').select('screen_id, linked_at').in('screen_id', screenIds)
    : { data: [], error: null }
  const loadError = screenResult.error ?? policyResult.error ?? lockResult.error
  if (loadError) throw new Error(loadError.message)

  const locks = new Map((lockResult.data ?? []).map((l) => [l.screen_id, l]))
  const screens = (screenResult.data ?? []).map((s) => {
    const branch = s.branches as unknown as { name: string } | { name: string }[] | null
    return {
      id: s.id,
      name: s.name,
      branch_name: (Array.isArray(branch) ? branch[0]?.name : branch?.name) ?? 'Branch',
      has_password: locks.has(s.id),
      linked_at: locks.get(s.id)?.linked_at ?? null,
    }
  })

  return (
    <div>
      <PageHeader back={{ href: '/distributor/customers', label: 'Customers' }} title={customer.name} />
      <CustomerDetail customer={customer} keys={keys ?? []} plans={plans ?? []} customerId={id} />
      <div className="mt-12">
        <ScreenPasswords customerId={id} screens={screens} requirePassword={policyResult.data?.require_password ?? false} />
      </div>
    </div>
  )
}
