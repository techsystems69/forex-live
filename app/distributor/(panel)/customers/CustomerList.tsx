'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Empty,
  ErrorNote,
  Meter,
  Segmented,
  StatusDot,
  TONE_TEXT,
  customerStatus,
  daysLeft,
  expiryTone,
  fmtMb,
  inputCls,
  linkAction,
  monoNum,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'

interface Customer {
  id: string
  name: string
  is_active: boolean
  plan_expires_at: string
  is_expired: boolean
  plan_name: string
  max_branches: number
  branch_count: number
  max_screens: number
  screen_count: number
  storage_used_mb: number
  storage_limit_mb: number
}

type Filter = 'all' | 'active' | 'expiring' | 'lapsed'

export default function CustomerList({ initialCustomers }: { initialCustomers: Customer[] }) {
  const [customers, setCustomers] = useState(initialCustomers)
  const [now] = useState(() => Date.now())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const matches = useMemo(() => {
    const test: Record<Filter, (c: Customer) => boolean> = {
      all: () => true,
      active: (c) => c.is_active && !c.is_expired,
      expiring: (c) => c.is_active && !c.is_expired && daysLeft(c.plan_expires_at, now) < 30,
      lapsed: (c) => !c.is_active || c.is_expired,
    }
    return test
  }, [now])

  const visible = customers.filter(
    (c) => matches[filter](c) && c.name.toLowerCase().includes(query.trim().toLowerCase()),
  )

  async function toggleActive(c: Customer) {
    if (c.is_active && !confirm(`Turn off access for ${c.name}? Nobody at this business will be able to sign in until you turn it back on.`)) return
    setBusyId(c.id)
    setError('')
    try {
      const res = await fetch(`/api/distributor/customers/${c.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !c.is_active }),
      })
      if (!res.ok) throw new Error()
      setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x)))
    } catch {
      setError(`Couldn’t update ${c.name}. Try again.`)
    }
    setBusyId(null)
  }

  if (customers.length === 0) {
    return (
      <Empty title="You have no customers yet">
        <Link href="/distributor/customers/new" className="font-bold text-ink underline decoration-2 underline-offset-4">
          Add your first customer
        </Link>{' '}
        to give them a license key.
      </Empty>
    )
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <Segmented
          label="Filter customers"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All', count: customers.length },
            { value: 'active', label: 'Active', count: customers.filter(matches.active).length },
            { value: 'expiring', label: 'Ending soon', count: customers.filter(matches.expiring).length },
            { value: 'lapsed', label: 'Switched off or expired', count: customers.filter(matches.lapsed).length },
          ]}
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by business name"
          aria-label="Search customers"
          className={`${inputCls} max-w-72`}
        />
      </div>

      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}

      {visible.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink/75">No customers match.</p>
      ) : (
        <div className="hidden overflow-x-auto md:block">
          <table className={`${tableCls} min-w-[800px]`}>
            <thead>
              <tr className="border-b-2 border-ink/15">
                <th className={`${thCls} text-left`}>Customer</th>
                <th className={`${thCls} text-left`}>Status</th>
                <th className={`${thCls} text-left`}>Time left</th>
                <th className={`${thCls} text-left`}>Branches</th>
                <th className={`${thCls} text-left`}>Screens</th>
                <th className={`${thCls} text-left`}>Storage</th>
                <th className={`${thCls} w-px`}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => {
                const status = customerStatus(c)
                const days = daysLeft(c.plan_expires_at, now)
                const atLimit = c.branch_count >= c.max_branches
                return (
                  <tr key={c.id} className={trCls}>
                    <td className={tdCls}>
                      <Link
                        href={`/distributor/customers/${c.id}`}
                        className="text-lg font-bold outline-none underline-offset-4 hover:underline focus-visible:underline"
                      >
                        {c.name}
                      </Link>
                      <div className="mt-0.5 text-sm text-ink/70">{c.plan_name}</div>
                    </td>
                    <td className={tdCls}>
                      <StatusDot tone={status.tone}>{status.label}</StatusDot>
                    </td>
                    <td className={`${tdCls} ${monoNum} text-sm ${TONE_TEXT[expiryTone(c.is_expired, days)]}`}>
                      {c.is_expired ? 'Expired' : `${days} days`}
                    </td>
                    <td className={`${tdCls} ${monoNum} ${atLimit ? 'text-warn' : ''}`}>
                      {c.branch_count} of {c.max_branches}
                    </td>
                    <td className={`${tdCls} ${monoNum} ${c.screen_count >= c.max_screens ? 'text-warn' : ''}`}>
                      {c.screen_count} of {c.max_screens}
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-3">
                        <Meter used={c.storage_used_mb} limit={c.storage_limit_mb} />
                        <span className={`${monoNum} text-sm text-ink/80`}>{fmtMb(c.storage_used_mb)} of {fmtMb(c.storage_limit_mb)}</span>
                      </div>
                    </td>
                    <td className={`${tdCls} whitespace-nowrap text-right`}>
                      <button onClick={() => toggleActive(c)} disabled={busyId === c.id} className={linkAction}>
                        {c.is_active ? 'Turn off' : 'Turn on'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {visible.length > 0 && (
        <ul className="grid gap-4 md:hidden">
          {visible.map((c) => {
            const status = customerStatus(c)
            const days = daysLeft(c.plan_expires_at, now)
            return (
              <li key={c.id} className="rounded-xl border-2 border-ink bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link href={`/distributor/customers/${c.id}`} className="text-xl font-extrabold underline-offset-4 hover:underline">
                      {c.name}
                    </Link>
                    <div className="mt-0.5 text-sm text-ink/70">{c.plan_name} plan</div>
                  </div>
                  <StatusDot tone={status.tone}>{status.label}</StatusDot>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-base">
                  <div>
                    <dt className="text-sm font-bold text-ink/70">Time left</dt>
                    <dd className={`${monoNum} ${TONE_TEXT[expiryTone(c.is_expired, days)]}`}>
                      {c.is_expired ? 'Expired' : `${days} days`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-bold text-ink/70">Branches</dt>
                    <dd className={monoNum}>{c.branch_count} of {c.max_branches}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-bold text-ink/70">Screens</dt>
                    <dd className={monoNum}>{c.screen_count} of {c.max_screens}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="mb-1.5 text-sm font-bold text-ink/70">
                      Storage: {fmtMb(c.storage_used_mb)} of {fmtMb(c.storage_limit_mb)}
                    </dt>
                    <dd><Meter used={c.storage_used_mb} limit={c.storage_limit_mb} wide /></dd>
                  </div>
                </dl>
                <div className="mt-5 flex gap-3">
                  <Link href={`/distributor/customers/${c.id}`} className={`${linkAction} h-11 flex-1 justify-center text-base`}>
                    Open
                  </Link>
                  <button onClick={() => toggleActive(c)} disabled={busyId === c.id} className={`${linkAction} h-11 flex-1 justify-center text-base`}>
                    {c.is_active ? 'Turn off' : 'Turn on'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
