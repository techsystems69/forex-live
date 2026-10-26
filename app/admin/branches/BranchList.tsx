'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Empty,
  ErrorNote,
  Field,
  Meter,
  PageHeader,
  StatusDot,
  btnPrimary,
  btnSecondary,
  inputCls,
  plural,
  useToast,
} from '@/components/ui'

interface Branch {
  id: string
  name: string
  location_note: string | null
  is_active: boolean
  screens_total: number
  screens_online: number
}

const SEARCH_FROM = 8

function screensText(b: Branch) {
  if (b.screens_total === 0) return 'No screens yet'
  const base = plural(b.screens_total, 'screen')
  return b.screens_online > 0 ? `${base}, ${b.screens_online} online` : base
}

export default function BranchList({ initialBranches, maxBranches }: { initialBranches: Branch[]; maxBranches: number }) {
  const router = useRouter()
  const { toast } = useToast()
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [form, setForm] = useState({ name: '', location_note: '' })
  const [search, setSearch] = useState('')

  const branches = initialBranches
  const activeCount = branches.filter((b) => b.is_active).length
  const atLimit = activeCount >= maxBranches
  const q = search.trim().toLowerCase()
  const visible = q
    ? branches.filter((b) => b.name.toLowerCase().includes(q) || (b.location_note ?? '').toLowerCase().includes(q))
    : branches

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    setCreating(true)
    setCreateError('')
    try {
      const res = await fetch('/api/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setCreateError(data.error ?? 'The branch was not added. Try again.')
        return
      }
      toast('Branch added')
      router.push(`/admin/branches/${data.id}`)
    } catch {
      setCreateError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Branches"
        description="Each branch has its own TV screens and staff."
        actions={
          !showCreate && (
            <button type="button" onClick={() => setShowCreate(true)} disabled={atLimit} className={btnPrimary}>
              + Add branch
            </button>
          )
        }
      />

      <div className="mb-8 max-w-md">
        <p className="mb-2 text-lg">
          <strong className="font-extrabold tabular-nums">{activeCount} of {maxBranches}</strong> branches in use
        </p>
        <Meter used={activeCount} limit={maxBranches} wide label="Branches in use" />
        {atLimit && (
          <p className="mt-3 text-base font-semibold text-warn">
            Your plan allows {plural(maxBranches, 'branch', 'branches')} and all are in use. Switch one off, or ask your
            provider for a bigger plan.
          </p>
        )}
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="mb-10 max-w-2xl rounded-xl border-2 border-ink bg-white p-6">
          <h2 className="mb-5 text-2xl font-extrabold tracking-tight">Add a branch</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Branch name" hint="Example: City Centre">
              <input
                type="text"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={inputCls}
              />
            </Field>
            <Field label="Where is it?" hint="Optional. Example: Ground floor, next to the bank.">
              <input
                type="text"
                value={form.location_note}
                onChange={(e) => setForm((f) => ({ ...f, location_note: e.target.value }))}
                className={inputCls}
              />
            </Field>
          </div>
          {createError && (
            <div className="mt-5">
              <ErrorNote>{createError}</ErrorNote>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={creating || !form.name.trim()} className={btnPrimary}>
              {creating ? 'Adding…' : 'Add branch'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false)
                setCreateError('')
              }}
              className={btnSecondary}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {branches.length === 0 ? (
        <Empty title="You have no branches yet">Add your first branch, then connect a TV screen to it.</Empty>
      ) : (
        <>
          {branches.length >= SEARCH_FROM && (
            <Field label="Find a branch" className="mb-5 w-full sm:w-72">
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputCls} />
            </Field>
          )}
          {visible.length === 0 ? (
            <Empty title="No branch matches">Try a different search.</Empty>
          ) : (
            <ul className="border-t-[3px] border-ink">
              {visible.map((b) => (
                <li key={b.id} className="border-b-2 border-ink/10">
                  <Link
                    href={`/admin/branches/${b.id}`}
                    className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-1 py-5 outline-none transition-colors hover:bg-ink/[0.04] focus-visible:ring-4 focus-visible:ring-led/60"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-xl font-bold">{b.name}</p>
                      <p className="text-base text-ink/70">
                        {b.location_note ? `${b.location_note} · ` : ''}
                        {screensText(b)}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <StatusDot tone={b.is_active ? 'ok' : 'mute'}>{b.is_active ? 'Active' : 'Switched off'}</StatusDot>
                      <span aria-hidden="true" className="text-xl font-bold">→</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
