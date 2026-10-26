import Link from 'next/link'
import { requireDistributor } from '@/lib/distributor-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  Empty,
  FactGrid,
  Meter,
  PageHeader,
  Section,
  Stat,
  StatusDot,
  customerStatus,
  fmtMb,
  monoNum,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'

export default async function UsagePage() {
  await requireDistributor()
  const supabase = createAdminClient()

  const { data } = await supabase
    .from('v_distributor_overview')
    .select('id, name, is_active, plan_name, branch_count, max_branches, screen_count, max_screens, storage_used_mb, storage_limit_mb, is_expired')
    .order('storage_used_mb', { ascending: false })

  const customers = data ?? []
  const totalStorage = customers.reduce((s, c) => s + c.storage_used_mb, 0)
  const activeBranches = customers.reduce((s, c) => s + c.branch_count, 0)
  const activeCustomers = customers.filter((c) => c.is_active && !c.is_expired).length

  const stats = [
    { label: 'Customers', value: String(customers.length) },
    { label: 'Active customers', value: String(activeCustomers) },
    { label: 'Branches in use', value: String(activeBranches) },
    { label: 'Storage used', value: fmtMb(totalStorage) },
  ]

  return (
    <div>
      <PageHeader
        title="Usage"
        description="A summary of everything your customers are using."
      />

      <FactGrid phoneCols={2} className="mb-14">
        {stats.map((s) => (
          <Stat key={s.label} label={s.label} big>
            {s.value}
          </Stat>
        ))}
      </FactGrid>

      <Section title="Each customer" description="Highest storage use first.">
        {customers.length === 0 ? (
          <Empty title="No customers yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${tableCls} min-w-[720px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Customer</th>
                  <th className={`${thCls} text-left`}>Plan</th>
                  <th className={`${thCls} text-left`}>Branches used</th>
                  <th className={`${thCls} text-left`}>Screens used</th>
                  <th className={`${thCls} text-left`}>Storage</th>
                  <th className={`${thCls} text-left`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const status = customerStatus(c)
                  const pct = c.storage_limit_mb > 0 ? (c.storage_used_mb / c.storage_limit_mb) * 100 : 0
                  return (
                    <tr key={c.id} className={trCls}>
                      <td className={tdCls}>
                        <Link
                          href={`/distributor/customers/${c.id}`}
                          className="text-lg font-bold outline-none underline-offset-4 hover:underline focus-visible:underline"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td className={`${tdCls} text-ink/70`}>{c.plan_name}</td>
                      <td className={`${tdCls} ${monoNum}`}>
                        {c.branch_count} of {c.max_branches}
                      </td>
                      <td className={`${tdCls} ${monoNum}`}>
                        {c.screen_count} of {c.max_screens}
                      </td>
                      <td className={tdCls}>
                        <div className="flex items-center gap-3">
                          <Meter used={c.storage_used_mb} limit={c.storage_limit_mb} />
                          <span className={`${monoNum} text-sm ${pct > 90 ? 'font-bold text-bad' : 'text-ink/80'}`}>
                            {fmtMb(c.storage_used_mb)} of {fmtMb(c.storage_limit_mb)}
                          </span>
                        </div>
                      </td>
                      <td className={tdCls}><StatusDot tone={status.tone}>{status.label}</StatusDot></td>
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
