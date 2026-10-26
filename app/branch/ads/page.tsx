import Image from 'next/image'
import { requireBranchUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { Empty, PageHeader, Section, StatusDot } from '@/components/ui'

interface AdRow {
  id: string
  file_url: string
  file_type: string
  duration_seconds: number
  original_name: string | null
  file_size_bytes: number
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function Thumb({ ad }: { ad: AdRow }) {
  return ad.file_type === 'image' ? (
    <div className="h-14 w-24 shrink-0 overflow-hidden rounded-md border-2 border-ink/15 bg-ink/5">
      <Image
        src={ad.file_url}
        alt=""
        width={96}
        height={56}
        unoptimized
        className="h-full w-full object-cover"
      />
    </div>
  ) : (
    <div className="grid h-14 w-24 shrink-0 place-items-center rounded-md border-2 border-ink/15 bg-ink/5 text-sm font-bold text-ink/75">
      Video
    </div>
  )
}

function AdList({ ads }: { ads: AdRow[] | null }) {
  if (!ads || ads.length === 0) return <Empty title="No ads here yet" />
  return (
    <ul className="border-t-[3px] border-ink">
      {ads.map((ad) => (
        <li key={ad.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b-2 border-ink/10 py-4">
          <Thumb ad={ad} />
          <div className="min-w-0 flex-1 basis-48">
            <p className="break-words text-lg font-bold">{ad.original_name ?? 'Untitled ad'}</p>
            <p className="text-base text-ink/75">
              {ad.file_type === 'image' ? 'Picture' : 'Video'} · {formatBytes(ad.file_size_bytes)}
            </p>
          </div>
          <p className="text-lg font-semibold tabular-nums">{ad.duration_seconds} seconds</p>
          <StatusDot tone="ok">On</StatusDot>
        </li>
      ))}
    </ul>
  )
}

export default async function BranchAdsPage() {
  const user = await requireBranchUser()
  const supabase = createAdminClient()

  const { data: assignment } = await supabase
    .from('branch_user_assignments')
    .select('branch_id, branches(customer_id)')
    .eq('user_id', user.id)
    .single()

  if (!assignment) return null

  const branchRaw = Array.isArray(assignment.branches) ? assignment.branches[0] : assignment.branches
  const customerId = branchRaw?.customer_id ?? user.customer_id
  const branchId = assignment.branch_id

  // Fetch both customer-wide and branch-specific ads
  const [{ data: customerAds }, { data: branchAds }] = await Promise.all([
    supabase
      .from('ads')
      .select('id, file_url, file_type, duration_seconds, is_active, original_name, file_size_bytes')
      .eq('customer_id', customerId)
      .is('branch_id', null)
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    supabase
      .from('ads')
      .select('id, file_url, file_type, duration_seconds, is_active, original_name, file_size_bytes')
      .eq('customer_id', customerId)
      .eq('branch_id', branchId)
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
  ])

  return (
    <div className="space-y-12">
      <PageHeader
        title="Ads"
        description="The ads shown on your branch’s TV screens. To add or change ads, ask your admin."
      />
      <Section title="Shown at every branch">
        <AdList ads={customerAds} />
      </Section>
      <Section title="Shown only at this branch">
        <AdList ads={branchAds} />
      </Section>
    </div>
  )
}
