'use client'

import { useId } from 'react'
import { inputCls } from '@/components/ui'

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
  return (
    <>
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
        onKeyDown={focusNextRate}
        className={`${inputCls} w-full min-w-[9ch] text-right text-lg font-semibold tabular-nums sm:w-[11ch] ${
          invalid ? 'border-bad' : ''
        } disabled:bg-ink/5 disabled:text-ink/75`}
      />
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
