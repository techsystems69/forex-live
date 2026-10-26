import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import RateHistoryReport from './rates/RateHistoryReport'
import {
  Empty,
  FactGrid,
  LinkTabs,
  Meter,
  PageHeader,
  Section,
  Stat,
  StatusDot,
  fmtDateTime,
  fmtMb,
  monoNum,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'

const TABS = [
  { key: 'history', label: 'Rate History' },
  { key: 'screens', label: 'Screen Uptime' },
  { key: 'storage', label: 'Storage' },
]

const ONLINE_THRESHOLD_MS = 90 * 1000

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const user = await requireAdmin()
  const supabase = createAdminClient()
  const { tab } = await searchParams
  const activeTab = TABS.some((t) => t.key === tab) ? (tab as string) : 'history'

  const titles: Record<string, { title: string; desc: string }> = {
    history: {
      title: 'Rate History',
      desc: 'Every rate change, newest first. Use the filters to find a particular change.',
    },
    screens: {
      title: 'Screen Uptime',
      desc: 'Which TV screens are online at each branch. A screen is online if it checked in within the last 90 seconds.',
    },
    storage: {
      title: 'Storage',
      desc: 'How much of your ad space is used, and which files take the most.',
    },
  }

  const { title, desc } = titles[activeTab]
  let content: React.ReactNode = null

  if (activeTab === 'history') {
    const sevenDaysAgo = new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()

    const [{ data: history }, { data: currencies }, { data: branches }, { data: users }] = await Promise.all([
      supabase
        .from('rate_history')
        .select('id, currency_id, branch_id, changed_by, source, buy, sell, transfer, changed_at')
        .eq('customer_id', user.customer_id)
        .gte('changed_at', sevenDaysAgo)
        .order('changed_at', { ascending: false })
        .limit(500),
      supabase.from('currencies').select('id, code'),
      supabase
        .from('branches')
        .select('id, name')
        .eq('customer_id', user.customer_id)
        .order('name', { ascending: true }),
      supabase
        .from('users')
        .select('id, full_name')
        .eq('customer_id', user.customer_id),
    ])

    const currencyMap = Object.fromEntries((currencies ?? []).map((c) => [c.id, c.code]))
    const userMap = Object.fromEntries((users ?? []).map((u) => [u.id, u.full_name]))
    const branchMap = Object.fromEntries((branches ?? []).map((b) => [b.id, b.name]))

    const rows = (history ?? []).map((h) => ({
      id: h.id,
      changed_at: h.changed_at,
      currency_code: currencyMap[h.currency_id] ?? h.currency_id,
      buy: h.buy,
      sell: h.sell,
      transfer: h.transfer,
      source: h.source,
      changed_by_name: h.changed_by ? (userMap[h.changed_by] ?? 'Unknown') : 'System',
      branch_name: h.branch_id ? (branchMap[h.branch_id] ?? 'Unknown') : null,
    }))

    content = (
      <RateHistoryReport
        initialRows={rows}
        currencies={currencies ?? []}
        branches={branches ?? []}
      />
    )
  } else if (activeTab === 'screens') {
    const { data: customerBranches } = await supabase
      .from('branches')
      .select('id')
      .eq('customer_id', user.customer_id)

    const branchIds = (customerBranches ?? []).map((b) => b.id)

    const [{ data: branchStatus }, { data: branchRows }, { data: sessions }] = await Promise.all([
      supabase
        .from('v_branch_screen_status')
        .select('branch_id, branch_name, screens_online, screens_total, last_seen_at')
        .eq('customer_id', user.customer_id)
        .order('branch_name', { ascending: true }),
      supabase
        .from('branches')
        .select('id, name')
        .eq('customer_id', user.customer_id)
        .order('name', { ascending: true }),
      supabase
        .from('screen_sessions')
        .select('id, branch_id, session_key, last_seen_at, user_agent, ip_address')
        .in('branch_id', branchIds.length > 0 ? branchIds : ['00000000-0000-0000-0000-000000000000'])
        .order('last_seen_at', { ascending: false })
        .limit(200),
    ])

    const now = new Date().getTime()
    const statusMap = Object.fromEntries((branchStatus ?? []).map((b) => [b.branch_id, b]))
    const sessionsByBranch = (sessions ?? []).reduce<Record<string, typeof sessions>>((acc, s) => {
      if (!s) return acc
      const arr = acc[s.branch_id] ?? []
      arr.push(s)
      acc[s.branch_id] = arr
      return acc
    }, {})

    content =
      (branchRows ?? []).length === 0 ? (
        <Empty title="You have no branches yet">Add a branch and connect a TV screen to see it here.</Empty>
      ) : (
        <div className="space-y-12">
          {(branchRows ?? []).map((branch) => {
            const branchSessions = sessionsByBranch[branch.id] ?? []
            const status = statusMap[branch.id]
            const online = status?.screens_online ?? 0
            return (
              <Section
                key={branch.id}
                title={branch.name}
                description={status?.last_seen_at ? `Last heard from a screen on ${fmtDateTime(status.last_seen_at)}` : undefined}
                actions={
                  <StatusDot tone={online > 0 ? 'ok' : 'mute'}>
                    {online} of {status?.screens_total ?? 0} online
                  </StatusDot>
                }
              >
                {branchSessions.length === 0 ? (
                  <Empty title="No screens have connected yet" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`${tableCls} min-w-[720px]`}>
                      <thead>
                        <tr className="border-b-2 border-ink/15">
                          <th className={`${thCls} text-left`}>Screen</th>
                          <th className={`${thCls} text-left`}>Status</th>
                          <th className={`${thCls} text-left`}>Last seen</th>
                          <th className={`${thCls} text-left`}>Network address</th>
                          <th className={`${thCls} text-left`}>Device</th>
                        </tr>
                      </thead>
                      <tbody>
                        {branchSessions.map((s) => {
                          if (!s) return null
                          const lastSeen = new Date(s.last_seen_at)
                          const isOnline = now - lastSeen.getTime() < ONLINE_THRESHOLD_MS
                          const minsAgo = Math.floor((now - lastSeen.getTime()) / 60000)
                          return (
                            <tr key={s.id} className={trCls}>
                              <td className={`${tdCls} font-mono`}>{s.session_key.slice(0, 12)}…</td>
                              <td className={tdCls}>
                                <StatusDot tone={isOnline ? 'ok' : 'mute'}>{isOnline ? 'Online' : 'Offline'}</StatusDot>
                              </td>
                              <td className={`${tdCls} font-semibold`}>
                                {isOnline
                                  ? 'Just now'
                                  : minsAgo < 60
                                    ? `${minsAgo} ${minsAgo === 1 ? 'minute' : 'minutes'} ago`
                                    : fmtDateTime(s.last_seen_at)}
                              </td>
                              <td className={`${tdCls} font-mono text-ink/80`}>{s.ip_address ?? '—'}</td>
                              <td className={`${tdCls} max-w-[16rem] truncate text-sm text-ink/75`} title={s.user_agent ?? ''}>
                                {s.user_agent ? s.user_agent.slice(0, 60) + (s.user_agent.length > 60 ? '…' : '') : '—'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>
            )
          })}
        </div>
      )
  } else if (activeTab === 'storage') {
    const [{ data: storageRow }, { data: ads }] = await Promise.all([
      supabase
        .from('v_customer_storage')
        .select('used_mb, limit_mb, used_percent')
        .eq('customer_id', user.customer_id)
        .single(),
      supabase
        .from('ads')
        .select('id, original_name, file_type, file_url, file_size_bytes, is_active, branch_id, created_at')
        .eq('customer_id', user.customer_id)
        .order('file_size_bytes', { ascending: false }),
    ])

    const usedMb = Number(storageRow?.used_mb ?? 0)
    const limitMb = Number(storageRow?.limit_mb ?? 500)
    const usedPercent = limitMb > 0 ? Math.min(100, (usedMb / limitMb) * 100) : 0
    const adList = ads ?? []

    content = (
      <div className="space-y-12">
        <section aria-label="Space used" className="rounded-xl border-2 border-ink bg-white p-6">
          <p className="text-lg">
            <strong className="text-3xl font-extrabold tabular-nums">{fmtMb(usedMb)}</strong> of {fmtMb(limitMb)} used
          </p>
          <div className="mt-4">
            <Meter used={usedMb} limit={limitMb} wide label="Space for ads used" />
          </div>
          <p className="mt-3 text-base text-ink/80">
            {usedPercent.toFixed(1)}% used · {fmtMb(Math.max(0, limitMb - usedMb))} free
          </p>
        </section>

        <FactGrid className="-mt-4">
          <Stat label="Files uploaded">{adList.length}</Stat>
          <Stat label="Files shown on TV">{adList.filter((a) => a.is_active).length}</Stat>
          <Stat label="Average file size">
            {adList.length > 0
              ? formatBytes(Math.round(adList.reduce((s, a) => s + (a.file_size_bytes ?? 0), 0) / adList.length))
              : '—'}
          </Stat>
        </FactGrid>

        <Section title="Files" description="Biggest first.">
          {adList.length === 0 ? (
            <Empty title="You have not uploaded any ads yet">
              Add pictures and videos on the{' '}
              <Link href="/admin/ads" className="font-bold text-ink underline decoration-2 underline-offset-4 hover:decoration-led">
                Ads page
              </Link>
              .
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className={`${tableCls} min-w-[760px]`}>
                <thead>
                  <tr className="border-b-2 border-ink/15">
                    <th className={`${thCls} text-left`}>File</th>
                    <th className={`${thCls} text-left`}>Type</th>
                    <th className={`${thCls} text-left`}>Shown at</th>
                    <th className={`${thCls} text-left`}>Status</th>
                    <th className={`${thCls} text-left`}>Size</th>
                    <th className={`${thCls} text-left`}>Share of your space</th>
                  </tr>
                </thead>
                <tbody>
                  {adList.map((ad) => {
                    const bytes = ad.file_size_bytes ?? 0
                    const pct = usedMb > 0 ? (bytes / (usedMb * 1048576)) * 100 : 0
                    return (
                      <tr key={ad.id} className={trCls}>
                        <td className={`${tdCls} max-w-[16rem] truncate text-lg font-bold`} title={ad.original_name ?? ''}>
                          {ad.original_name ?? 'Unnamed'}
                        </td>
                        <td className={tdCls}>{ad.file_type === 'video' ? 'Video' : 'Picture'}</td>
                        <td className={tdCls}>{ad.branch_id ? 'One branch' : 'Every branch'}</td>
                        <td className={tdCls}>
                          <StatusDot tone={ad.is_active ? 'ok' : 'mute'}>{ad.is_active ? 'Shown' : 'Hidden'}</StatusDot>
                        </td>
                        <td className={`${tdCls} ${monoNum}`}>{formatBytes(bytes)}</td>
                        <td className={tdCls}>
                          <div className="flex items-center gap-3">
                            <Meter used={bytes} limit={Math.max(bytes, usedMb * 1048576)} label={`Share of space used by ${ad.original_name ?? 'this file'}`} />
                            <span className={`${monoNum} text-sm`}>{pct.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title={title} description={desc} />

      <LinkTabs
        label="Reports"
        current={activeTab}
        tabs={TABS.map((t) => ({ value: t.key, label: t.label, href: `/admin/reports?tab=${t.key}` }))}
      />

      {content}
    </div>
  )
}
