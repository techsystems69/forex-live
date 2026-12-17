import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { LinkTabs, PageHeader, StatusDot } from '@/components/ui'
import BranchSettings from './BranchSettings'
import ScreenList from './ScreenList'
import type { Screen } from './types'

const TABS = [
  { value: 'screens', label: 'Screens' },
  { value: 'settings', label: 'Settings' },
]

export default async function BranchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const user = await requireAdmin()
  const { id } = await params
  const { tab } = await searchParams
  const current = tab === 'settings' ? 'settings' : 'screens'
  const supabase = createAdminClient()

  const { data: branch } = await supabase
    .from('branches')
    .select('id, name, location_note, allow_user_rate_edit, is_active')
    .eq('id', id)
    .eq('customer_id', user.customer_id)
    .single()

  if (!branch) notFound()

  let screens: Screen[] = []
  let baseUrl = ''
  if (current === 'screens') {
    const { data } = await supabase
      .from('screens')
      .select('id, name, screen_token, template_id, orientation, layout, rates_per_page, bg_color, rate_motion, scroll_speed, ad_fit, is_active, created_at, display_templates(id, name)')
      .eq('branch_id', id)
      .order('created_at', { ascending: true })
    screens = (data ?? []) as unknown as Screen[]

    const host = (await headers()).get('host') ?? 'localhost:3000'
    baseUrl = `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`
  }

  return (
    <div>
      <PageHeader
        title={branch.name}
        description={branch.location_note ?? undefined}
        back={{ href: '/admin/branches', label: 'Branches' }}
        actions={<StatusDot tone={branch.is_active ? 'ok' : 'mute'}>{branch.is_active ? 'Active' : 'Switched off'}</StatusDot>}
      />
      <LinkTabs
        label="Branch"
        current={current}
        tabs={TABS.map((t) => ({ ...t, href: `/admin/branches/${id}${t.value === 'screens' ? '' : `?tab=${t.value}`}` }))}
      />
      {current === 'screens' ? (
        <ScreenList branchId={id} initialScreens={screens} baseUrl={baseUrl} />
      ) : (
        <BranchSettings branch={branch} />
      )}
    </div>
  )
}
