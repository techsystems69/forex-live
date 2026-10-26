import { requireDistributor } from '@/lib/distributor-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import KeyManager from './KeyManager'
import { PageHeader } from '@/components/ui'

export default async function KeysPage() {
  await requireDistributor()
  const supabase = createAdminClient()

  const { data: keys } = await supabase
    .from('license_keys')
    .select('id, customer_id, label, issued_at, expires_at, redeemed_at, redeemed_by, is_revoked')
    .order('issued_at', { ascending: false })

  const customerIds = [...new Set((keys ?? []).map((k) => k.customer_id))]
  const { data: customers } = await supabase
    .from('customers')
    .select('id, name')
    .in('id', customerIds.length > 0 ? customerIds : ['00000000-0000-0000-0000-000000000000'])

  const customerMap = Object.fromEntries((customers ?? []).map((c) => [c.id, c.name]))

  const rows = (keys ?? []).map((k) => ({
    ...k,
    customer_name: customerMap[k.customer_id] ?? 'Unknown',
  }))

  return (
    <div>
      <PageHeader
        title="License keys"
        description="Every license key you have created. To make a new one, open a customer."
      />
      <KeyManager initialKeys={rows} />
    </div>
  )
}
