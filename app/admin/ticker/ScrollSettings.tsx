'use client'

import { useState } from 'react'
import { TICKER_DIRECTIONS, TICKER_SPEEDS, type TickerScroll } from '@/lib/ticker-style'
import { Field, inputCls, useToast } from '@/components/ui'

export default function ScrollSettings({ initial }: { initial: TickerScroll }) {
  const { toast } = useToast()
  const [value, setValue] = useState<TickerScroll>(initial)
  const [saving, setSaving] = useState(false)

  async function save(next: TickerScroll) {
    const previous = value
    setValue(next)
    setSaving(true)
    try {
      const res = await fetch('/api/ticker', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      })
      if (!res.ok) throw new Error()
      toast('Scrolling updated')
    } catch {
      setValue(previous)
      toast('That change was not saved. Try again.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mb-10 rounded-xl border-2 border-ink bg-white p-6">
      <h2 className="mb-1 text-2xl font-extrabold tracking-tight">Scrolling</h2>
      <p className="mb-4 text-sm text-ink/75">Applies to all your TV screens. They update within a minute.</p>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <Field label="Speed">
          <select
            value={value.speed}
            disabled={saving}
            onChange={(e) => save({ ...value, speed: e.target.value as TickerScroll['speed'] })}
            className={`${inputCls} w-auto min-w-44`}
          >
            {TICKER_SPEEDS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Direction">
          <select
            value={value.direction}
            disabled={saving}
            onChange={(e) => save({ ...value, direction: e.target.value as TickerScroll['direction'] })}
            className={`${inputCls} w-auto min-w-52`}
          >
            {TICKER_DIRECTIONS.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </section>
  )
}
