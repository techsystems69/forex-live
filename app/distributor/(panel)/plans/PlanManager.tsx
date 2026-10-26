'use client'

import { useState } from 'react'
import {
  Empty,
  ErrorNote,
  Field,
  StatusDot,
  btnPrimary,
  btnSecondary,
  fmtMb,
  inputCls,
  linkAction,
  linkDanger,
  monoNum,
  tableCls,
  tdCls,
  thCls,
  trCls,
} from '@/components/ui'

interface Plan {
  id: string
  name: string
  max_branches: number
  max_screens: number
  storage_mb: number
  allow_live_rates: boolean
  allow_excel_import: boolean
  allow_layout_config: boolean
  allow_branch_rate_edit: boolean
  duration_days: number
  price_note: string | null
  is_active: boolean
  created_at: string
}

const EMPTY_FORM = {
  name: '',
  max_branches: '5',
  max_screens: '10',
  storage_mb: '500',
  allow_live_rates: true,
  allow_excel_import: true,
  allow_layout_config: true,
  allow_branch_rate_edit: false,
  duration_days: '365',
  price_note: '',
}

type FormKey = keyof typeof EMPTY_FORM

const NUMBER_FIELDS: [FormKey, string][] = [
  ['max_branches', 'Branches allowed'],
  ['max_screens', 'Screens allowed'],
  ['storage_mb', 'Storage (MB)'],
  ['duration_days', 'Plan length (days)'],
]

const FEATURES: [FormKey & keyof Plan, string, string][] = [
  ['allow_live_rates', 'Rates update automatically (live rates)', 'Live rates'],
  ['allow_excel_import', 'Upload rates from an Excel file', 'Excel upload'],
  ['allow_layout_config', 'Customize the TV screen layout', 'Screen layout'],
  ['allow_branch_rate_edit', 'Branch staff can change rates', 'Branch edits'],
]

export default function PlanManager({ initialPlans }: { initialPlans: Plan[] }) {
  const [plans, setPlans] = useState(initialPlans)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')

  function setF(k: FormKey, v: string | boolean) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  async function createPlan(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/distributor/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          max_branches: Number(form.max_branches),
          max_screens: Number(form.max_screens),
          storage_mb: Number(form.storage_mb),
          allow_live_rates: form.allow_live_rates,
          allow_excel_import: form.allow_excel_import,
          allow_layout_config: form.allow_layout_config,
          allow_branch_rate_edit: form.allow_branch_rate_edit,
          duration_days: Number(form.duration_days),
          price_note: form.price_note || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Failed to create plan')
      setPlans((prev) => [...prev, data])
      setForm(EMPTY_FORM)
      setShowForm(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create plan')
    }
    setSaving(false)
  }

  async function toggleActive(p: Plan) {
    setListError('')
    const res = await fetch(`/api/distributor/plans?id=${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !p.is_active }),
    })
    if (res.ok) setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)))
    else setListError(`Could not update ${p.name}.`)
  }

  async function deletePlan(p: Plan) {
    if (!confirm(`Delete the ${p.name} plan? This cannot be undone.`)) return
    setListError('')
    const res = await fetch(`/api/distributor/plans?id=${p.id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (res.ok) setPlans((prev) => prev.filter((x) => x.id !== p.id))
    else setListError(data.error ?? `Could not delete ${p.name}. It may still be used by a customer.`)
  }

  return (
    <div className="flex flex-col gap-10">
      <div>
        {listError && <div className="mb-4"><ErrorNote>{listError}</ErrorNote></div>}

        {plans.length === 0 ? (
          <Empty title="You have no plans yet">Create a plan before you add customers.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className={`${tableCls} min-w-[980px]`}>
              <thead>
                <tr className="border-b-2 border-ink/15">
                  <th className={`${thCls} text-left`}>Plan</th>
                  <th className={`${thCls} text-left`}>Branches allowed</th>
                  <th className={`${thCls} text-left`}>Screens allowed</th>
                  <th className={`${thCls} text-left`}>Storage</th>
                  <th className={`${thCls} text-left`}>Length</th>
                  <th className={`${thCls} text-left`}>Includes</th>
                  <th className={`${thCls} text-left`}>Status</th>
                  <th className={`${thCls} w-px`}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => {
                  const includes = FEATURES.filter(([k]) => p[k]).map(([, , short]) => short)
                  return (
                    <tr key={p.id} className={`${trCls} ${p.is_active ? '' : 'text-ink/70'}`}>
                      <td className={tdCls}>
                        <div className="text-lg font-bold">{p.name}</div>
                        {p.price_note && <div className="mt-0.5 text-sm text-ink/70">{p.price_note}</div>}
                      </td>
                      <td className={`${tdCls} ${monoNum}`}>{p.max_branches}</td>
                      <td className={`${tdCls} ${monoNum}`}>{p.max_screens}</td>
                      <td className={`${tdCls} ${monoNum} whitespace-nowrap`}>{fmtMb(p.storage_mb)}</td>
                      <td className={`${tdCls} ${monoNum} whitespace-nowrap`}>{p.duration_days} days</td>
                      <td className={`${tdCls} min-w-52 text-sm leading-snug text-ink/80`}>
                        {includes.length ? includes.join(' · ') : '—'}
                      </td>
                      <td className={tdCls}>
                        <StatusDot tone={p.is_active ? 'ok' : 'mute'}>{p.is_active ? 'Offered' : 'Not offered'}</StatusDot>
                      </td>
                      <td className={`${tdCls} whitespace-nowrap text-right`}>
                        <button onClick={() => toggleActive(p)} className={linkAction}>
                          {p.is_active ? 'Stop offering' : 'Offer again'}
                        </button>
                        <button onClick={() => deletePlan(p)} className={`${linkDanger} ml-4`}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm ? (
        <form onSubmit={createPlan} className="rounded-xl border-2 border-ink bg-white p-6">
          <h2 className="mb-6 text-2xl font-extrabold tracking-tight">New plan</h2>

          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Plan name" className="lg:col-span-2">
              <input
                type="text"
                value={form.name}
                onChange={(e) => setF('name', e.target.value)}
                placeholder="Business"
                required
                autoFocus
                className={inputCls}
              />
            </Field>
            <Field label="Price note" className="lg:col-span-2" hint="Just a reminder for you. Nothing is billed from here.">
              <input
                type="text"
                value={form.price_note}
                onChange={(e) => setF('price_note', e.target.value)}
                placeholder="e.g. AED 400 / month"
                className={inputCls}
              />
            </Field>
            {NUMBER_FIELDS.map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  type="number"
                  min={1}
                  value={String(form[key])}
                  onChange={(e) => setF(key, e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </Field>
            ))}
          </div>

          <fieldset className="mb-5">
            <legend className="mb-3 text-base font-bold">What is included</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {FEATURES.map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-3 text-base">
                  <input
                    type="checkbox"
                    checked={Boolean(form[key])}
                    onChange={(e) => setF(key, e.target.checked)}
                    className="size-5 accent-ink"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving || !form.name} className={btnPrimary}>
              {saving ? 'Creating…' : 'Create plan'}
            </button>
            <button type="button" onClick={() => { setShowForm(false); setError('') }} className={btnSecondary}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button onClick={() => setShowForm(true)} className={`${btnPrimary} self-start`}>
          + New plan
        </button>
      )}
    </div>
  )
}
