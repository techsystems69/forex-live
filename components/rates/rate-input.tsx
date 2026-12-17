'use client'

import { useId } from 'react'
import { inputCls } from '@/components/ui'
import { MAX_RATE_DECIMALS, rateDecimals } from '@/lib/format-rate'

/** Moves focus to the next rate box in the same form when Enter is pressed. */
export function focusNextRate(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key !== 'Enter') return
  e.preventDefault()
  const scope = e.currentTarget.closest('[data-rate-scope]') ?? document
  const all = Array.from(scope.querySelectorAll<HTMLInputElement>('input[data-rate]:not(:disabled)')).filter(
    (el) => el.offsetParent !== null,
  )
  all[all.indexOf(e.currentTarget) + 1]?.focus()
}

/** One step is the last digit the TV shows. Extra digits already typed are kept. Never goes below 0. */
function stepRate(value: string, decimals: number, direction: 1 | -1) {
  const typed = value.split('.')[1]?.length ?? 0
  const shown = rateDecimals(Number(value) || 0, decimals)
  const places = Math.min(Math.max(shown, typed), MAX_RATE_DECIMALS)
  return Math.max(0, (Number(value) || 0) + direction * 10 ** -shown).toFixed(places)
}

const stepCls =
  'grid h-6 w-8 place-items-center border-2 border-ink/55 bg-white text-[0.65rem] leading-none text-ink outline-none hover:bg-ink hover:text-paper focus-visible:ring-4 focus-visible:ring-led/60 disabled:cursor-not-allowed disabled:border-ink/25 disabled:bg-ink/5 disabled:text-ink/40'

export function RateInput({
  label,
  value,
  onChange,
  decimals,
  invalid = false,
  disabled = false,
  rateKey,
}: {
  /** "Buy price for USD", read out by screen readers. */
  label: string
  value: string
  onChange: (v: string) => void
  decimals: number
  invalid?: boolean
  disabled?: boolean
  rateKey: string
}) {
  const id = useId()
  const step = (direction: 1 | -1) => onChange(stepRate(value, decimals, direction))
  return (
    <>
      <div className="inline-flex w-full items-center justify-end gap-1 sm:w-auto">
        <input
          aria-label={label}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id : undefined}
          data-rate
          data-rate-key={rateKey}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          value={value}
          placeholder={(0).toFixed(decimals)}
          onChange={(e) => {
            if (/^\d*\.?\d*$/.test(e.target.value)) onChange(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              step(e.key === 'ArrowUp' ? 1 : -1)
              return
            }
            focusNextRate(e)
          }}
          className={`${inputCls} min-w-0 flex-1 !px-2 text-right text-lg font-semibold tabular-nums sm:w-[10ch] sm:flex-none ${
            invalid ? 'border-bad' : ''
          } disabled:bg-ink/5 disabled:text-ink/60`}
        />
        {/* Keyboard users have the arrow keys inside the box, so these stay out of the tab order. */}
        <span className="flex shrink-0 flex-col">
          <button type="button" tabIndex={-1} disabled={disabled} onClick={() => step(1)} aria-label={`Raise: ${label}`} className={`${stepCls} rounded-t-md border-b`}>
            ▲
          </button>
          <button type="button" tabIndex={-1} disabled={disabled} onClick={() => step(-1)} aria-label={`Lower: ${label}`} className={`${stepCls} rounded-b-md border-t`}>
            ▼
          </button>
        </span>
      </div>
      {invalid && (
        <span id={id} className="mt-1 block text-sm font-bold text-bad">
          Enter a number
        </span>
      )}
    </>
  )
}

/** Focus the visible box for a key (the table and the phone cards both render one). */
export function focusRate(scope: HTMLElement | null, key: string) {
  const boxes = Array.from(scope?.querySelectorAll<HTMLInputElement>(`input[data-rate-key="${key}"]`) ?? [])
  boxes.find((el) => el.offsetParent !== null)?.focus()
}
