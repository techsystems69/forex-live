'use client'

import { useState } from 'react'
import CopyKey from '@/components/ui/copy-key'
import {
  Empty,
  ErrorNote,
  FactGrid,
  Field,
  Meter,
  Section,
  Stat,
  StatusDot,
  TONE_TEXT,
  btnPrimary,
  btnSecondary,
  btnSmall,
  customerStatus,
  daysLeft,
  expiryTone,
  fmtDate,
  fmtMb,
  inputCls,
  keyStatus,
  linkDanger,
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
  max_branches_override: number | null
  max_screens_override: number | null
  plan_max_branches: number
  plan_max_screens: number
  storage_used_mb: number
  storage_limit_mb: number
}

interface Key {
  id: string
  label: string | null
  issued_at: string
  expires_at: string | null
  redeemed_at: string | null
  redeemed_by: string | null
  is_revoked: boolean
}

interface Plan { id: string; name: string; max_branches: number; max_screens: number }

interface Props {
  customer: Customer
  keys: Key[]
  plans: Plan[]
  customerId: string
}

function LimitNote({ override, planLimit }: { override: number | null; planLimit: number }) {
  return (
    <div className="mt-1 text-sm font-medium text-ink/70">
      {override === null ? 'Set by the plan' : `Custom limit (plan: ${planLimit})`}
    </div>
  )
}

export default function CustomerDetail({ customer: initial, keys: initialKeys, plans, customerId }: Props) {
  const [customer, setCustomer] = useState(initial)
  const [keys, setKeys] = useState(initialKeys)
  const [now] = useState(() => Date.now())
  const [newKey, setNewKey] = useState<string | null>(null)
  const [generatingKey, setGeneratingKey] = useState(false)
  const [keyError, setKeyError] = useState('')

  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({
    plan_id: '',
    plan_expires_at: customer.plan_expires_at.slice(0, 10),
    is_active: customer.is_active,
    max_branches_override: customer.max_branches_override?.toString() ?? '',
    max_screens_override: customer.max_screens_override?.toString() ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  async function saveEdits() {
    setSaving(true)
    setEditError('')
    const body: Record<string, unknown> = {
      is_active: form.is_active,
      max_branches_override: form.max_branches_override === '' ? null : Number(form.max_branches_override),
      max_screens_override: form.max_screens_override === '' ? null : Number(form.max_screens_override),
    }
    if (form.plan_expires_at) body.plan_expires_at = new Date(form.plan_expires_at).toISOString()
    if (form.plan_id) body.plan_id = form.plan_id

    try {
      const res = await fetch(`/api/distributor/customers/${customerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Could not save your changes')
      }
      const expiresAt = form.plan_expires_at ? new Date(form.plan_expires_at).toISOString() : customer.plan_expires_at
      const newPlan = plans.find((p) => p.id === form.plan_id)
      setCustomer((prev) => {
        const branchOverride = body.max_branches_override as number | null
        const screenOverride = body.max_screens_override as number | null
        const planBranches = newPlan?.max_branches ?? prev.plan_max_branches
        const planScreens = newPlan?.max_screens ?? prev.plan_max_screens
        return {
          ...prev,
          is_active: form.is_active,
          plan_expires_at: expiresAt,
          is_expired: new Date(expiresAt).getTime() < Date.now(),
          plan_name: newPlan?.name ?? prev.plan_name,
          plan_max_branches: planBranches,
          plan_max_screens: planScreens,
          max_branches_override: branchOverride,
          max_screens_override: screenOverride,
          max_branches: branchOverride ?? planBranches,
          max_screens: screenOverride ?? planScreens,
        }
      })
      setEditing(false)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save changes')
    }
    setSaving(false)
  }

  async function revokeKey(keyId: string) {
    if (!confirm('Cancel this key? The customer will no longer be able to use it.')) return
    const res = await fetch(`/api/distributor/keys?id=${keyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_revoked: true }),
    })
    if (res.ok) {
      setKeys((prev) => prev.map((k) => (k.id === keyId ? { ...k, is_revoked: true } : k)))
    } else {
      setKeyError('Could not cancel that key. Please try again.')
    }
  }

  async function generateKey() {
    setGeneratingKey(true)
    setKeyError('')
    try {
      const res = await fetch('/api/distributor/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_id: customerId }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setNewKey(data.license_key)
      setKeys((prev) => [data.key, ...prev])
    } catch {
      setKeyError('Could not create a key. Please try again.')
    }
    setGeneratingKey(false)
  }

  // What "leave empty" falls back to, following the plan picked in the form.
  const pickedPlan = plans.find((p) => p.id === form.plan_id)
  const planBranchDefault = pickedPlan?.max_branches ?? customer.plan_max_branches
  const planScreenDefault = pickedPlan?.max_screens ?? customer.plan_max_screens

  const status = customerStatus(customer)
  const days = daysLeft(customer.plan_expires_at, now)

  return (
    <div className="flex flex-col gap-12">
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <StatusDot tone={status.tone}>{status.label}</StatusDot>
          {!editing && (
            <button onClick={() => setEditing(true)} className={btnSmall}>
              Change plan or access
            </button>
          )}
        </div>

        <FactGrid>
          <Stat label="Plan">{customer.plan_name}</Stat>
          <Stat label="Branches used">
            <span className={monoNum}>
              {customer.branch_count} <span className="font-medium text-ink/70">of {customer.max_branches}</span>
            </span>
            <LimitNote override={customer.max_branches_override} planLimit={customer.plan_max_branches} />
          </Stat>
          <Stat label="Screens used">
            <span className={monoNum}>
              {customer.screen_count} <span className="font-medium text-ink/70">of {customer.max_screens}</span>
            </span>
            <LimitNote override={customer.max_screens_override} planLimit={customer.plan_max_screens} />
          </Stat>
          <Stat label="Plan ends on">
            <span className={monoNum}>{fmtDate(customer.plan_expires_at)}</span>
            <div className={`mt-1 text-base font-bold ${TONE_TEXT[expiryTone(customer.is_expired, days)]}`}>
              {customer.is_expired ? 'This plan has expired' : `${days} days left`}
            </div>
          </Stat>
        </FactGrid>
        <FactGrid className="!border-t">
          <Stat label="Storage used">
            <span className={monoNum}>
              {fmtMb(customer.storage_used_mb)} <span className="font-medium text-ink/70">of {fmtMb(customer.storage_limit_mb)}</span>
            </span>
            <div className="mt-2.5">
              <Meter used={customer.storage_used_mb} limit={customer.storage_limit_mb} wide />
            </div>
          </Stat>
        </FactGrid>
      </section>

      {editing && (
        <section aria-label="Edit customer" className="rounded-xl border-2 border-ink bg-white p-6">
          <h2 className="mb-5 text-2xl font-extrabold tracking-tight">Change plan or access</h2>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <Field label="Plan">
              <select
                value={form.plan_id}
                onChange={(e) => setForm((f) => ({ ...f, plan_id: e.target.value }))}
                className={inputCls}
              >
                <option value="">Keep current ({customer.plan_name})</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Plan ends on">
              <input
                type="date"
                value={form.plan_expires_at}
                onChange={(e) => setForm((f) => ({ ...f, plan_expires_at: e.target.value }))}
                className={inputCls}
              />
            </Field>
            <Field label="Access" hint="Off blocks everyone at this business from signing in.">
              <select
                value={form.is_active ? '1' : '0'}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.value === '1' }))}
                className={inputCls}
              >
                <option value="1">On — can sign in</option>
                <option value="0">Off — blocked</option>
              </select>
            </Field>
          </div>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <Field
              label="Branches allowed"
              hint={`Empty uses the plan’s ${planBranchDefault}. Currently using ${customer.branch_count}.`}
            >
              <input
                type="number"
                min={0}
                step={1}
                value={form.max_branches_override}
                onChange={(e) => setForm((f) => ({ ...f, max_branches_override: e.target.value }))}
                placeholder="Same as plan"
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field
              label="Screens allowed"
              hint={`Across all branches. Empty uses the plan’s ${planScreenDefault}. Currently using ${customer.screen_count}.`}
            >
              <input
                type="number"
                min={0}
                step={1}
                value={form.max_screens_override}
                onChange={(e) => setForm((f) => ({ ...f, max_screens_override: e.target.value }))}
                placeholder="Same as plan"
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>
          <p className="mb-5 text-sm text-ink/75">
            Lowering a limit below what the customer already uses does not remove anything. They just cannot add more until they are under it.
          </p>
          {editError && <div className="mb-4"><ErrorNote>{editError}</ErrorNote></div>}
          <div className="flex gap-2">
            <button onClick={saveEdits} disabled={saving} className={btnPrimary}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button onClick={() => { setEditing(false); setEditError('') }} className={btnSecondary}>
              Cancel
            </button>
          </div>
        </section>
      )}

      <Section
        title="License keys"
        description="A key lets a customer set up their first admin account. Each key works once."
        actions={
          <button onClick={generateKey} disabled={generatingKey} className={btnSmall}>
            {generatingKey ? 'Creating…' : '+ Create new key'}
          </button>
        }
      >
        {keyError && <div className="mb-4"><ErrorNote>{keyError}</ErrorNote></div>}
        {newKey && (
          <div className="mb-6">
            <CopyKey value={newKey} title="New license key" />
          </div>
        )}

        {keys.length === 0 ? (
          <Empty title="No keys yet">Create a key so this customer can set up their admin account.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className={`${tableCls} min-w-[520px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Label</th>
                  <th className={`${thCls} text-left`}>Created</th>
                  <th className={`${thCls} text-left`}>Used on</th>
                  <th className={`${thCls} text-left`}>Status</th>
                  <th className={`${thCls} w-px`}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => {
                  const ks = keyStatus(k)
                  return (
                    <tr key={k.id} className={trCls}>
                      <td className={`${tdCls} text-ink/80`}>{k.label ?? '—'}</td>
                      <td className={`${tdCls} ${monoNum} text-sm`}>{fmtDate(k.issued_at)}</td>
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
      </Section>
    </div>
  )
}
