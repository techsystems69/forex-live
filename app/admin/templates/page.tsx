import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { PageHeader } from '@/components/ui'
import TemplateManager from './TemplateManager'
import type { DisplayTemplate, ColumnDef } from './TemplateEditor'

export default async function TemplatesPage() {
  const user = await requireAdmin()
  const supabase = createAdminClient()

  const { data: templates } = await supabase
    .from('display_templates')
    .select('*')
    .eq('customer_id', user.customer_id)
    .order('created_at', { ascending: true })

  const mapped: DisplayTemplate[] = (templates ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    is_default: t.is_default,
    columns: (t.columns ?? []) as unknown as ColumnDef[],
    created_at: t.created_at,
  }))

  return (
    <div>
      <PageHeader
        title="Templates"
        description="Choose which columns your TV screens show. The default template is used at every branch."
      />
      <TemplateManager initialTemplates={mapped} />
    </div>
  )
}
