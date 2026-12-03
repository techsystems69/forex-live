'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ConfirmDialog,
  Empty,
  ErrorNote,
  Field,
  Modal,
  Section,
  StatusDot,
  Switch,
  btnPrimary,
  btnSecondary,
  fmtDateTime,
  inputCls,
  linkAction,
  linkDanger,
} from '@/components/ui'

export interface LockableScreen {
  id: string
  name: string
  branch_name: string
  has_password: boolean
  linked_at: string | null
}

const PASSWORD_MIN = 6

async function call(url: string, method: string, body?: object) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? 'That did not work. Try again.')
  }
}

export default function ScreenPasswords({
  customerId,
  screens,
  requirePassword,
}: {
  customerId: string
  screens: LockableScreen[]
  requirePassword: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<LockableScreen | null>(null)
  const [removing, setRemoving] = useState<LockableScreen | null>(null)
  const [unlinking, setUnlinking] = useState<LockableScreen | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [policyError, setPolicyError] = useState('')

  const lockUrl = (s: LockableScreen) => `/api/distributor/screens/${s.id}/lock`

  async function setPolicy(require_password: boolean) {
    setPolicyError('')
    try {
      await call(`/api/distributor/customers/${customerId}/screen-policy`, 'PUT', { require_password })
      router.refresh()
    } catch (e) {
      setPolicyError(e instanceof Error ? e.message : 'That did not work. Try again.')
    }
  }

  function closeEditor() {
    setEditing(null)
    setPassword('')
    setError('')
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault()
    if (!editing || password.length < PASSWORD_MIN) return
    setBusy(true)
    setError('')
    try {
      await call(lockUrl(editing), 'PUT', { password })
      closeEditor()
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section
      title="Screen passwords"
      description="A screen with a password shows rates only on a TV where you have typed it. Each screen works on one TV at a time. The customer cannot see or change passwords."
    >
      <div className="mb-5 rounded-xl border-2 border-ink bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-lg font-bold">Require a password on every screen</p>
            <p className="text-sm text-ink/75">
              When on, a screen without a password shows nothing, including screens the customer adds later.
            </p>
          </div>
          <Switch checked={requirePassword} onChange={setPolicy} label="Require a password on every screen" />
        </div>
        {policyError && <div className="mt-3"><ErrorNote>{policyError}</ErrorNote></div>}
      </div>

      {screens.length === 0 ? (
        <Empty title="No screens yet">Screens appear here once the customer adds them.</Empty>
      ) : (
        <ul className="border-t-[3px] border-ink">
          {screens.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-2 border-ink/10 px-1 py-4">
              <div className="min-w-0">
                <p className="break-words text-lg font-bold">{s.branch_name} · {s.name}</p>
                <p className="text-sm text-ink/75">
                  {s.linked_at ? `TV unlocked on ${fmtDateTime(s.linked_at)}` : s.has_password ? 'No TV unlocked yet' : 'Anyone with the link can open it'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusDot tone={s.has_password ? 'ok' : requirePassword ? 'warn' : 'mute'}>
                  {s.has_password ? 'Password set' : requirePassword ? 'Blocked until set' : 'No password'}
                </StatusDot>
                <button type="button" onClick={() => setEditing(s)} className={linkAction}>
                  {s.has_password ? 'Change password' : 'Set password'}
                </button>
                {s.linked_at && (
                  <button type="button" onClick={() => setUnlinking(s)} className={linkAction}>Unlink TV</button>
                )}
                {s.has_password && (
                  <button type="button" onClick={() => setRemoving(s)} className={linkDanger}>Remove</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!editing} onClose={closeEditor} title={`Password for ${editing?.branch_name} · ${editing?.name}`}>
        <form onSubmit={savePassword}>
          <Field label="New password" hint={`At least ${PASSWORD_MIN} characters. Write it down: it cannot be shown again.`}>
            <input
              type="text"
              autoComplete="off"
              maxLength={100}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </Field>
          {editing?.has_password && <p className="mt-3 text-base">The TV now showing this screen will ask for the new password.</p>}
          {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={busy || password.length < PASSWORD_MIN} className={btnPrimary}>
              {busy ? 'Saving…' : 'Save password'}
            </button>
            <button type="button" onClick={closeEditor} className={btnSecondary}>Cancel</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!unlinking}
        onClose={() => setUnlinking(null)}
        title="Unlink this TV?"
        confirmLabel="Unlink TV"
        onConfirm={async () => {
          await call(lockUrl(unlinking!), 'PATCH')
          router.refresh()
        }}
      >
        <p>The TV stops showing rates within 30 seconds, until the password is typed on it or on another TV.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove this password?"
        confirmLabel="Remove password"
        destructive
        onConfirm={async () => {
          await call(lockUrl(removing!), 'DELETE')
          router.refresh()
        }}
      >
        <p>
          {requirePassword
            ? 'Passwords are required for this customer, so the screen will show nothing until you set a new one.'
            : 'Anyone with the screen link will be able to open it on any TV.'}
        </p>
      </ConfirmDialog>
    </Section>
  )
}
