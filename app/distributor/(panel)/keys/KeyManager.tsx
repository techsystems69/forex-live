'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Empty,
  ErrorNote,
  Segmented,
  StatusDot,
  fmtDate,
  keyStatus,
  linkDanger,
  monoNum,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'

interface Key {
  id: string
  customer_id: string
  customer_name: string
  label: string | null
  issued_at: string
  expires_at: string | null
  redeemed_at: string | null
  redeemed_by: string | null
  is_revoked: boolean
}

type Filter = 'all' | 'Not used yet' | 'Used' | 'Cancelled'

export default function KeyManager({ initialKeys }: { initialKeys: Key[] }) {
  const [keys, setKeys] = useState(initialKeys)
  const [filter, setFilter] = useState<Filter>('all')
  const [error, setError] = useState('')

  async function revokeKey(id: string) {
    if (!confirm('Cancel this key? The customer will no longer be able to use it.')) return
    setError('')
    const res = await fetch(`/api/distributor/keys?id=${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_revoked: true }),
    })
    if (res.ok) setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, is_revoked: true } : k)))
    else setError('Could not cancel that key. Please try again.')
  }

  if (keys.length === 0) {
    return (
      <Empty title="No keys yet">
        Open a customer and choose <strong>+ Create new key</strong>.
      </Empty>
    )
  }

  const count = (f: Filter) => (f === 'all' ? keys.length : keys.filter((k) => keyStatus(k).label === f).length)
  const visible = filter === 'all' ? keys : keys.filter((k) => keyStatus(k).label === filter)

  return (
    <div>
      <div className="mb-6">
        <Segmented
          label="Filter keys"
          value={filter}
          onChange={setFilter}
          options={(['all', 'Not used yet', 'Used', 'Cancelled'] as const).map((f) => ({
            value: f,
            label: f === 'all' ? 'All' : f,
            count: count(f),
          }))}
        />
      </div>

      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}

      {visible.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink/75">No {filter.toLowerCase()} keys.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[640px]`}>
            <thead>
              <tr className="border-b-2 border-ink/15">
                <th className={`${thCls} text-left`}>Customer</th>
                <th className={`${thCls} text-left`}>Note</th>
                <th className={`${thCls} text-left`}>Created</th>
                <th className={`${thCls} text-left`}>Valid until</th>
                <th className={`${thCls} text-left`}>Used on</th>
                <th className={`${thCls} text-left`}>Status</th>
                <th className={`${thCls} w-px`}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((k) => {
                const ks = keyStatus(k)
                return (
                  <tr key={k.id} className={trCls}>
                    <td className={tdCls}>
                      <Link
                        href={`/distributor/customers/${k.customer_id}`}
                        className="text-lg font-bold outline-none underline-offset-4 hover:underline focus-visible:underline"
                      >
                        {k.customer_name}
                      </Link>
                    </td>
                    <td className={`${tdCls} text-ink/70`}>{k.label ?? '—'}</td>
                    <td className={`${tdCls} ${monoNum} text-sm`}>{fmtDate(k.issued_at)}</td>
                    <td className={`${tdCls} ${monoNum} text-sm`}>{k.expires_at ? fmtDate(k.expires_at) : 'No limit'}</td>
                    <td className={`${tdCls} ${monoNum} text-sm`}>{fmtDate(k.redeemed_at)}</td>
                    <td className={tdCls}><StatusDot tone={ks.tone}>{ks.label}</StatusDot></td>
                    <td className={`${tdCls} text-right`}>
                      {!k.is_revoked && !k.redeemed_at && (
                        <button onClick={() => revokeKey(k.id)} className={linkDanger}>Cancel key</button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
