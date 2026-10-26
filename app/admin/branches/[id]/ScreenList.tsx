'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Empty, ErrorNote, Field, btnPrimary, btnSecondary, inputCls, linkAction, useToast } from '@/components/ui'
import type { Screen } from './types'

export default function ScreenList({
  branchId,
  initialScreens,
  baseUrl,
}: {
  branchId: string
  initialScreens: Screen[]
  baseUrl: string
}) {
  const router = useRouter()
  const { toast } = useToast()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setCreating(true)
    setError('')
    try {
      const res = await fetch(`/api/branches/${branchId}/screens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'The screen was not added. Try again.')
        return
      }
      toast('Screen added')
      router.push(`/admin/branches/${branchId}/screens/${data.id}`)
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setCreating(false)
    }
  }

  async function copyLink(screen: Screen) {
    try {
      await navigator.clipboard.writeText(`${baseUrl}/live?token=${screen.screen_token}`)
      toast(`Link for ${screen.name} copied`)
    } catch {
      toast('Could not copy. Open the screen to copy the link by hand.', 'error')
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-xl text-lg text-ink/80">Each screen is one TV. Open its link on the TV to show your rates.</p>
        {!adding && (
          <button
            type="button"
            onClick={() => {
              setAdding(true)
              setName(`Screen ${initialScreens.length + 1}`)
            }}
            className={btnPrimary}
          >
            + Add screen
          </button>
        )}
      </div>

      {adding && (
        <form onSubmit={handleCreate} className="mb-8 max-w-xl rounded-xl border-2 border-ink bg-white p-6">
          <Field label="Screen name" hint="Example: Window TV">
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} autoFocus className={inputCls} />
          </Field>
          {error && (
            <div className="mt-4">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={creating || !name.trim()} className={btnPrimary}>
              {creating ? 'Adding…' : 'Add screen'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false)
                setError('')
              }}
              className={btnSecondary}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {initialScreens.length === 0 ? (
        <Empty title="This branch has no screens yet">Add a screen, then open its link on the TV.</Empty>
      ) : (
        <ul className="border-t-[3px] border-ink">
          {initialScreens.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-2 border-ink/10 px-1 py-5">
              <div className="min-w-0">
                <p className="break-words text-xl font-bold">{s.name}</p>
                <p className="text-base text-ink/75">
                  {s.display_templates?.name ?? 'Default template'} · {s.orientation === 'portrait' ? 'Upright' : 'Wide'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copyLink(s)} className={linkAction}>
                  Copy link
                </button>
                <Link href={`/admin/branches/${branchId}/screens/${s.id}`} className={linkAction}>
                  Settings
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
