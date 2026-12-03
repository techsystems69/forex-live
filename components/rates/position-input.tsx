'use client'

import { useState } from 'react'
import { inputCls } from '@/components/ui'

/** The currency's number in the TV order. Type a new number and press Enter (or click away) to move it there. */
export function PositionInput({
  code,
  position,
  total,
  onMove,
}: {
  code: string
  position: number
  total: number
  onMove: (to: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft === null) return
    const to = Number(draft)
    setDraft(null)
    if (Number.isInteger(to) && to >= 1 && to !== position) onMove(Math.min(to, total))
  }

  return (
    <input
      aria-label={`Number of ${code} in the TV order, 1 to ${total}`}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={draft ?? String(position)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        if (/^\d{0,3}$/.test(e.target.value)) setDraft(e.target.value)
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          commit()
        }
        if (e.key === 'Escape') setDraft(null)
      }}
      className={`${inputCls} !h-10 !w-14 !px-1 text-center font-mono font-bold tabular-nums`}
    />
  )
}
