import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { checkScreenAccess } from '@/lib/screen-lock'
import { PageHeader } from '@/components/ui'
import type { AdItem } from '../../BranchAds'
import type { Screen } from '../../types'
import ScreenSettings from './ScreenSettings'

export default async function ScreenPage({ params }: { params: Promise<{ id: string; screenId: string }> }) {
  const user = await requireAdmin()
  const { id, screenId } = await params
  const supabase = createAdminClient()

  const [{ data: screen }, { data: branch }, { data: templates }, { data: ads }, { data: assigned }] = await Promise.all([
    supabase
      .from('screens')
      .select('id, name, screen_token, template_id, orientation, layout, rates_per_page, bg_color, rate_motion, scroll_speed, ad_fit, is_active, created_at, display_templates(id, name)')
      .eq('id', screenId)
      .eq('branch_id', id)
      .eq('customer_id', user.customer_id)
      .single(),
    supabase.from('branches').select('name').eq('id', id).eq('customer_id', user.customer_id).single(),
    supabase
      .from('display_templates')
      .select('id, name, is_default')
      .eq('customer_id', user.customer_id)
      .order('created_at', { ascending: true }),
    supabase
      .from('ads')
      .select('id, original_name, file_type, file_url, duration_seconds, is_active')
      .eq('customer_id', user.customer_id)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase.from('screen_ads').select('ad_id').eq('screen_id', screenId).order('display_order', { ascending: true }),
  ])

  if (!screen || !branch) notFound()

  // Without a device secret this answers: is there a password on this screen, or one required?
  const access = await checkScreenAccess(supabase, { id: screenId, customer_id: user.customer_id }, undefined)

  const host = (await headers()).get('host') ?? 'localhost:3000'
  const baseUrl = `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`

  return (
    <div>
      <PageHeader
        title={screen.name}
        description={`A TV at ${branch.name}`}
        back={{ href: `/admin/branches/${id}`, label: 'this branch' }}
      />
      <ScreenSettings
        branchId={id}
        screen={screen as unknown as Screen}
        baseUrl={baseUrl}
        passwordProtected={access !== 'open'}
        templates={templates ?? []}
        allAds={(ads ?? []) as AdItem[]}
        initialAdIds={(assigned ?? []).map((r) => r.ad_id)}
      />
    </div>
  )
}
