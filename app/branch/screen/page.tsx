import { requireBranchUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  Empty,
  PageHeader,
  StatusDot,
  fmtDateTime,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'

const ONLINE_THRESHOLD_MS = 90 * 1000

function lastSeenText(lastSeen: string, online: boolean, now: number) {
  if (online) return 'Just now'
  const minutes = Math.floor((now - new Date(lastSeen).getTime()) / 60000)
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  return fmtDateTime(lastSeen)
}

export default async function BranchScreenPage() {
  const user = await requireBranchUser()
  const supabase = createAdminClient()

  const { data: assignment } = await supabase
    .from('branch_user_assignments')
    .select('branch_id')
    .eq('user_id', user.id)
    .single()

  if (!assignment) return null

  const { data: sessions } = await supabase
    .from('screen_sessions')
    .select('id, session_key, last_seen_at, user_agent, ip_address')
    .eq('branch_id', assignment.branch_id)
    .order('last_seen_at', { ascending: false })

  const now = new Date().getTime()
  const rows = (sessions ?? []).map((s) => {
    const online = now - new Date(s.last_seen_at).getTime() < ONLINE_THRESHOLD_MS
    return { ...s, online, seen: lastSeenText(s.last_seen_at, online, now) }
  })

  return (
    <div>
      <PageHeader
        title="Screen status"
        description="The TV screens at your branch. A screen is online if it checked in within the last 90 seconds."
      />

      {rows.length === 0 ? (
        <Empty title="No TV screens have connected yet">
          Open the TV link on a screen and it will appear here.
        </Empty>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className={`${tableCls} min-w-[560px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Screen</th>
                  <th className={`${thCls} text-left`}>Status</th>
                  <th className={`${thCls} text-left`}>Last seen</th>
                  <th className={`${thCls} text-left`}>Network address</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className={trCls}>
                    <td className={`${tdCls} font-mono text-base`}>{s.session_key.slice(0, 12)}…</td>
                    <td className={tdCls}>
                      <StatusDot tone={s.online ? 'ok' : 'mute'}>{s.online ? 'Online' : 'Offline'}</StatusDot>
                    </td>
                    <td className={`${tdCls} text-lg font-semibold`}>{s.seen}</td>
                    <td className={`${tdCls} font-mono text-base text-ink/80`}>{s.ip_address ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-4 md:hidden">
            {rows.map((s) => (
              <li key={s.id} className="rounded-xl border-2 border-ink bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-lg font-bold">{s.session_key.slice(0, 12)}…</p>
                  <StatusDot tone={s.online ? 'ok' : 'mute'}>{s.online ? 'Online' : 'Offline'}</StatusDot>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-sm font-bold text-ink/75">Last seen</dt>
                    <dd className="mt-1 text-lg font-semibold">{s.seen}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-bold text-ink/75">Network address</dt>
                    <dd className="mt-1 break-all font-mono text-base">{s.ip_address ?? '—'}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
