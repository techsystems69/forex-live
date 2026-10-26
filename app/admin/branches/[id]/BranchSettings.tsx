'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { DangerZone, ErrorNote, Field, Switch, btnPrimary, inputCls, useToast } from '@/components/ui'

export interface Branch {
  id: string
  name: string
  location_note: string | null
  allow_user_rate_edit: boolean
  is_active: boolean
}

export default function BranchSettings({ branch }: { branch: Branch }) {
  const router = useRouter()
  const { toast } = useToast()
  const [form, setForm] = useState({
    name: branch.name,
    location_note: branch.location_note ?? '',
    allow_user_rate_edit: branch.allow_user_rate_edit,
    is_active: branch.is_active,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/branches/${branch.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Your changes were not saved. Try again.')
        return
      }
      toast('Branch settings saved')
      router.refresh()
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteBranch() {
    const res = await fetch(`/api/branches/${branch.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error ?? 'The branch was not deleted. Try again.')
    }
    router.push('/admin/branches')
    router.refresh()
  }

  return (
    <div className="space-y-12">
      <form onSubmit={handleSave} className="max-w-2xl rounded-xl border-2 border-ink bg-white p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Branch name">
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputCls}
            />
          </Field>
          <Field label="Where is it?" hint="Optional. Example: Ground floor, main entrance.">
            <input
              type="text"
              value={form.location_note}
              onChange={(e) => setForm((f) => ({ ...f, location_note: e.target.value }))}
              className={inputCls}
            />
          </Field>
        </div>

        <div className="mt-6 divide-y-2 divide-ink/10 border-t-2 border-ink/10">
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="max-w-md">
              <p className="text-lg font-bold">Staff can change rates</p>
              <p className="text-base text-ink/75">When on, branch staff can type this branch’s own rates.</p>
            </div>
            <Switch
              checked={form.allow_user_rate_edit}
              onChange={(v) => setForm((f) => ({ ...f, allow_user_rate_edit: v }))}
              label="Branch staff can change rates"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="max-w-md">
              <p className="text-lg font-bold">Branch is on</p>
              <p className="text-base text-ink/75">A branch that is switched off cannot be chosen when you add users.</p>
            </div>
            <Switch checked={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))} label="Branch is on" />
          </div>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="mt-6">
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <DangerZone
        title="Delete this branch"
        description="Removes the branch for good, with all its screens, links and screen history."
        actionLabel="Delete branch"
        confirmTitle={`Delete ${branch.name}?`}
        confirmLabel="Delete branch"
        busyLabel="Deleting…"
        confirmBody={
          <p>Its screens and their links will be removed, so the TVs will stop showing rates. This cannot be undone.</p>
        }
        onConfirm={deleteBranch}
      />
    </div>
  )
}
