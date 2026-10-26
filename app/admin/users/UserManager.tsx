'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ConfirmDialog,
  Empty,
  ErrorNote,
  Field,
  PageHeader,
  StatusDot,
  Switch,
  btnPrimary,
  btnSecondary,
  inputCls,
  linkDanger,
  tableCls,
  tdCls,
  thCls,
  trCls,
  useToast,
} from '@/components/ui'

interface BranchSummary {
  id: string
  name: string
}

interface User {
  id: string
  full_name: string
  email: string
  role: 'admin' | 'branch_user'
  is_active: boolean
  created_at: string
  branch_user_assignments: {
    branch_id: string
    branches: { id: string; name: string } | { id: string; name: string }[] | null
  } | null
}

interface Props {
  initialUsers: User[]
  branches: BranchSummary[]
  currentUserId: string
}

const EMPTY_FORM = { email: '', password: '', full_name: '', branch_id: '' }

export default function UserManager({ initialUsers, branches, currentUserId }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [source, setSource] = useState(initialUsers)
  const [users, setUsers] = useState<User[]>(initialUsers)
  const [assigned, setAssigned] = useState<Record<string, string>>({})
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [turningOff, setTurningOff] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)

  // Server data changed (after router.refresh()): adopt it.
  if (source !== initialUsers) {
    setSource(initialUsers)
    setUsers(initialUsers)
    setAssigned({})
  }

  const branchOf = (u: User) => assigned[u.id] ?? u.branch_user_assignments?.branch_id ?? ''
  const branchName = (id: string) => branches.find((b) => b.id === id)?.name

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    setCreateError('')
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, branch_id: form.branch_id || null }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setCreateError(data.error ?? 'The user was not added. Check the details and try again.')
        return
      }
      setForm(EMPTY_FORM)
      setShowCreate(false)
      router.refresh()
      toast('User added')
    } catch {
      setCreateError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setCreating(false)
    }
  }

  async function setActive(user: User, next: boolean) {
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    })
    if (!res.ok) throw new Error('That change was not saved. Try again.')
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, is_active: next } : u)))
    toast(next ? `${user.full_name || user.email} can sign in again` : `${user.full_name || user.email} is switched off`)
  }

  async function deleteUser(user: User) {
    const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('The user was not deleted. Try again.')
    setUsers((prev) => prev.filter((u) => u.id !== user.id))
    router.refresh()
    toast('User deleted')
  }

  async function changeBranch(user: User, branchId: string) {
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ branch_id: branchId || null }),
    })
    if (res.ok) {
      setAssigned((prev) => ({ ...prev, [user.id]: branchId }))
      router.refresh()
      toast('Branch updated')
    } else {
      toast('The branch was not changed. Try again.', 'error')
    }
  }

  const roleLabel = (u: User) => {
    if (u.role === 'admin') return 'Admin'
    const name = branchName(branchOf(u))
    return name ? `Branch staff · ${name}` : 'Branch staff'
  }

  const branchSelect = (u: User) =>
    u.role === 'branch_user' ? (
      <select
        aria-label={`Branch for ${u.full_name || u.email}`}
        value={branchOf(u)}
        onChange={(e) => changeBranch(u, e.target.value)}
        className={`${inputCls} h-10 w-full min-w-40 text-base`}
      >
        <option value="">Not assigned</option>
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    ) : (
      <span className="text-base text-ink/75">All branches</span>
    )

  const access = (u: User) =>
    u.id === currentUserId ? (
      <StatusDot tone="ok">Active (you)</StatusDot>
    ) : (
      <Switch
        checked={u.is_active}
        onChange={(next) => (next ? setActive(u, true).catch(() => toast('That change was not saved. Try again.', 'error')) : setTurningOff(u))}
        label={`Access for ${u.full_name || u.email}`}
        onText="Allowed"
        offText="Off"
      />
    )

  return (
    <div>
      <PageHeader
        title="Users"
        description="People who can sign in for your business. Branch staff only see their own branch."
        actions={
          !showCreate && (
            <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
              + Add user
            </button>
          )
        }
      />

      {showCreate && (
        <form onSubmit={handleCreate} className="mb-10 max-w-2xl rounded-xl border-2 border-ink bg-white p-6">
          <h2 className="mb-5 text-2xl font-extrabold tracking-tight">Add a branch user</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Full name">
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                placeholder="Example: Ahmed Al-Rashid"
                autoComplete="off"
                className={inputCls}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="branch@example.com"
                autoComplete="off"
                className={inputCls}
              />
            </Field>
            <Field label="Password" hint="At least 8 characters. Tell the person so they can sign in.">
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                autoComplete="new-password"
                className={inputCls}
              />
            </Field>
            <Field label="Branch" hint="The branch this person works at.">
              <select
                value={form.branch_id}
                onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value }))}
                className={inputCls}
              >
                <option value="">Not assigned yet</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {createError && (
            <div className="mt-5">
              <ErrorNote>{createError}</ErrorNote>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={creating} className={btnPrimary}>
              {creating ? 'Adding…' : 'Add user'}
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

      {users.length === 0 ? (
        <Empty title="No users yet">Add a branch user so your staff can update rates.</Empty>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className={`${tableCls} min-w-[760px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Person</th>
                  <th className={`${thCls} text-left`}>Role</th>
                  <th className={`${thCls} text-left`}>Branch</th>
                  <th className={`${thCls} text-left`}>Can sign in</th>
                  <th className={`${thCls} text-right`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={trCls}>
                    <td className={tdCls}>
                      <p className="text-lg font-bold">
                        {u.full_name || 'No name'}
                        {u.id === currentUserId && <span className="ml-2 text-base font-semibold text-ink/75">(you)</span>}
                      </p>
                      <p className="break-all text-sm text-ink/70">{u.email}</p>
                    </td>
                    <td className={tdCls}>
                      <StatusDot tone={u.role === 'admin' ? 'ok' : 'mute'}>{u.role === 'admin' ? 'Admin' : 'Branch staff'}</StatusDot>
                    </td>
                    <td className={tdCls}>{branchSelect(u)}</td>
                    <td className={tdCls}>{access(u)}</td>
                    <td className={`${tdCls} text-right`}>
                      {u.id !== currentUserId && (
                        <button type="button" onClick={() => setDeleting(u)} className={linkDanger}>
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-4 md:hidden">
            {users.map((u) => (
              <li key={u.id} className="rounded-xl border-2 border-ink bg-white p-5">
                <p className="text-xl font-bold">
                  {u.full_name || 'No name'}
                  {u.id === currentUserId && <span className="ml-2 text-base font-semibold text-ink/75">(you)</span>}
                </p>
                <p className="break-all text-base text-ink/70">{u.email}</p>
                <p className="mt-3 text-base font-semibold">{roleLabel(u)}</p>
                <div className="mt-4 space-y-4">
                  {u.role === 'branch_user' && (
                    <div>
                      <p className="mb-1 text-base font-bold">Branch</p>
                      {branchSelect(u)}
                    </div>
                  )}
                  <div>
                    <p className="mb-1 text-base font-bold">Can sign in</p>
                    {access(u)}
                  </div>
                </div>
                {u.id !== currentUserId && (
                  <button type="button" onClick={() => setDeleting(u)} className={`${linkDanger} mt-5 h-11 w-full justify-center`}>
                    Delete user
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={turningOff !== null}
        onClose={() => setTurningOff(null)}
        title={`Turn off access for ${turningOff?.full_name || turningOff?.email}?`}
        confirmLabel="Turn off"
        cancelLabel="Keep on"
        busyLabel="Turning off…"
        onConfirm={async () => {
          if (turningOff) await setActive(turningOff, false)
        }}
      >
        <p>This person will not be able to sign in until you turn it back on. Nothing else is deleted.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.full_name || deleting?.email}?`}
        confirmLabel="Delete user"
        busyLabel="Deleting…"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteUser(deleting)
        }}
      >
        <p>They will lose access for good. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  )
}
