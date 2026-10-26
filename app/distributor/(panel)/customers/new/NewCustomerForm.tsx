'use client'

import { useState } from 'react'
import Link from 'next/link'
import CopyKey from '@/components/ui/copy-key'
import { ErrorNote, Field, btnPrimary, btnSecondary, inputCls } from '@/components/ui'

interface Plan {
  id: string
  name: string
  max_branches: number
  max_screens: number
  storage_mb: number
  duration_days: number
}

export default function NewCustomerForm({ plans }: { plans: Plan[] }) {
  const initialForm = {
    name: '',
    plan_id: plans[0]?.id ?? '',
    expires_days: String(plans[0]?.duration_days ?? 365),
    primary_color: '#4c195a',
    base_currency: 'AED',
    business_name: '',
    max_branches_override: '',
    max_screens_override: '',
  }
  const [form, setForm] = useState(initialForm)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null)

  function set(k: keyof typeof form, v: string) {
    setForm((prev) => ({ ...prev, [k]: v }))
  }

  const selectedPlan = plans.find((p) => p.id === form.plan_id)

  function pickPlan(id: string) {
    const plan = plans.find((p) => p.id === id)
    setForm((prev) => ({
      ...prev,
      plan_id: id,
      expires_days: plan ? String(plan.duration_days) : prev.expires_days,
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/distributor/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          plan_id: form.plan_id,
          expires_days: Number(form.expires_days) || 365,
          primary_color: form.primary_color,
          base_currency: form.base_currency.toUpperCase(),
          business_name: form.business_name || undefined,
          max_branches_override: form.max_branches_override === '' ? null : Number(form.max_branches_override),
          max_screens_override: form.max_screens_override === '' ? null : Number(form.max_screens_override),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Could not add the customer')
      setCreated({ key: data.license_key, name: form.name })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the customer')
    }
    setLoading(false)
  }

  if (created) {
    return (
      <div className="max-w-2xl">
        <p className="mb-6 text-lg">
          <strong className="font-semibold">{created.name}</strong> has been added. Send them this key so they can create
          their admin account.
        </p>
        <CopyKey value={created.key} />
        <div className="mt-8 flex gap-3">
          <Link href="/distributor/customers" className={btnPrimary}>
            Back to customers
          </Link>
          <button
            onClick={() => { setCreated(null); setForm(initialForm) }}
            className={btnSecondary}
          >
            Create another
          </button>
        </div>
      </div>
    )
  }

  if (plans.length === 0) {
    return (
      <div className="max-w-2xl rounded-xl border-2 border-dashed border-ink/30 p-10">
        <p className="text-xl font-bold">You need a plan first</p>
        <p className="mt-1.5 text-sm text-ink/75">Every customer is put on a plan, so create one before adding customers.</p>
        <Link href="/distributor/plans" className={`${btnPrimary} mt-5`}>
          Go to plans
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl">
      <fieldset className="mb-12 grid gap-6 sm:grid-cols-2">
        <legend className="mb-5 w-full border-b-[3px] border-ink pb-2 text-2xl font-extrabold tracking-tight">
          About the business
        </legend>
        <Field label="Business name" className="sm:col-span-2">
          <input
            type="text"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Nova Currency Exchange"
            required
            autoFocus
            className={inputCls}
          />
        </Field>
        <Field label="Name shown on TV screens" hint="Leave empty to use the business name.">
          <input
            type="text"
            value={form.business_name}
            onChange={(e) => set('business_name', e.target.value)}
            placeholder="Optional"
            className={inputCls}
          />
        </Field>
        <Field label="Main currency" hint="Three letters, like AED or USD. Rates are shown against this.">
          <input
            type="text"
            value={form.base_currency}
            onChange={(e) => set('base_currency', e.target.value.toUpperCase())}
            maxLength={3}
            placeholder="AED"
            className={`${inputCls} font-mono uppercase`}
          />
        </Field>
        <Field label="Brand color" hint="Used on this customer’s screens." className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.primary_color}
              onChange={(e) => set('primary_color', e.target.value)}
              aria-label="Pick brand color"
              className="h-10 w-12 cursor-pointer rounded-md border border-ink/25 bg-white/60 p-1"
            />
            <input
              type="text"
              value={form.primary_color}
              onChange={(e) => set('primary_color', e.target.value)}
              placeholder="#4c195a"
              className={`${inputCls} max-w-40 font-mono`}
            />
          </div>
        </Field>
      </fieldset>

      <fieldset className="mb-12 grid gap-6 sm:grid-cols-2">
        <legend className="mb-5 w-full border-b-[3px] border-ink pb-2 text-2xl font-extrabold tracking-tight">
          Plan
        </legend>
        <Field label="Plan" className="sm:col-span-2">
          <select value={form.plan_id} onChange={(e) => pickPlan(e.target.value)} required className={inputCls}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — up to {p.max_branches} branches, {p.max_screens} screens, {p.storage_mb} MB
              </option>
            ))}
          </select>
        </Field>
        <Field label="Plan length (days)" hint="Filled in from the plan. Change it if you need to.">
          <input
            type="number"
            value={form.expires_days}
            onChange={(e) => set('expires_days', e.target.value)}
            min={1}
            className={`${inputCls} font-mono`}
          />
        </Field>
        <Field
          label="Branches allowed"
          hint={`Leave empty to use the plan’s ${selectedPlan?.max_branches ?? ''}. Fill in to give this customer a different number.`}
        >
          <input
            type="number"
            value={form.max_branches_override}
            onChange={(e) => set('max_branches_override', e.target.value)}
            min={0}
            step={1}
            placeholder={String(selectedPlan?.max_branches ?? '')}
            className={`${inputCls} font-mono`}
          />
        </Field>
        <Field
          label="Screens allowed"
          hint={`Across all branches. Leave empty to use the plan’s ${selectedPlan?.max_screens ?? ''}.`}
        >
          <input
            type="number"
            value={form.max_screens_override}
            onChange={(e) => set('max_screens_override', e.target.value)}
            min={0}
            step={1}
            placeholder={String(selectedPlan?.max_screens ?? '')}
            className={`${inputCls} font-mono`}
          />
        </Field>
      </fieldset>

      {error && <div className="mb-5"><ErrorNote>{error}</ErrorNote></div>}

      <div className="flex gap-3">
        <button type="submit" disabled={loading || !form.name || !form.plan_id} className={btnPrimary}>
          {loading ? 'Adding…' : 'Add customer'}
        </button>
        <Link href="/distributor/customers" className={btnSecondary}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
