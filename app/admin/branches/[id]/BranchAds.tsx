'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useToast } from '@/components/ui'

export interface AdItem {
  id: string
  original_name: string | null
  file_type: 'image' | 'video'
  file_url: string
  duration_seconds: number
  is_active: boolean
}

/** Which ads play on one screen. Every tick is saved straight away. */
export default function BranchAds({
  screenId,
  allAds,
  selected,
  onChange,
}: {
  screenId: string
  allAds: AdItem[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function toggle(adId: string) {
    const added = !selected.includes(adId)
    const updated = added ? [...selected, adId] : selected.filter((id) => id !== adId)
    onChange(updated)
    setBusy(true)
    try {
      const res = await fetch(`/api/screens/${screenId}/ads`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ad_ids: updated }),
      })
      if (res.ok) toast(added ? 'Ad added to this screen' : 'Ad removed from this screen')
      else throw new Error()
    } catch {
      onChange(selected)
      toast('That change was not saved. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (allAds.length === 0) {
    return (
      <p className="text-base">
        You have no ads yet.{' '}
        <Link href="/admin/ads" className="font-bold underline decoration-2 underline-offset-4 hover:decoration-led">
          Add ads on the Ads page
        </Link>
      </p>
    )
  }

  return (
    <div>
      <p className="mb-3 text-base text-ink/80">
        Tick the ads that should play on this screen. If you tick none, it plays the ads for the whole branch.
        {selected.length > 0 && <strong className="ml-1">{selected.length} chosen.</strong>}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {allAds.map((ad) => {
          const checked = selected.includes(ad.id)
          return (
            <li key={ad.id}>
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-lg border-2 p-3 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-led/60 ${
                  checked ? 'border-ink bg-led/15' : 'border-ink/30 bg-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={busy}
                  onChange={() => toggle(ad.id)}
                  className="size-5 shrink-0 accent-ink"
                />
                <span className="grid h-10 w-16 shrink-0 place-items-center overflow-hidden rounded bg-ink/10 text-sm font-bold text-ink/75">
                  {ad.file_type === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ad.file_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    'Video'
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-bold">{ad.original_name ?? 'Untitled ad'}</span>
                  <span className="block text-sm text-ink/75">
                    {ad.file_type === 'image' ? 'Picture' : 'Video'} · {ad.duration_seconds} seconds
                  </span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
