import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { PageHeader } from '@/components/ui'
import TickerManager from './TickerManager'

export default async function TickerPage() {
  const user = await requireAdmin()
  const supabase = createAdminClient()

  const { data: messages } = await supabase
    .from('ticker_messages')
    .select('id, message, display_order, is_active, branch_id, text_color, font_family, font_size')
    .eq('customer_id', user.customer_id)
    .is('branch_id', null)
    .order('display_order', { ascending: true })

  return (
    <div>
      <PageHeader title="Ticker" description="Messages that scroll along the bottom of your TV screens." />
      <TickerManager initialMessages={messages ?? []} />
    </div>
  )
}
