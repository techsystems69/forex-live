'use client'

import type { ReactNode } from 'react'
import type { BranchData } from './rate-rows'

const chip = (on: boolean) =>
  `inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-base font-bold has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-led/60 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-45 ${
    on ? 'border-ink bg-ink text-paper' : 'border-ink/55 bg-white text-ink hover:border-ink'
  }`

/** Choose whether changes on this page go to every branch or only to some. */
export default function BranchPicker({
  branches,
  selected,
  onChange,
  locked,
  children,
}: {
  branches: BranchData[]
  /** Empty = all branches. */
  selected: string[]
  onChange: (ids: string[]) => void
  /** True while there are unsaved changes, so they cannot be lost by switching. */
  locked: boolean
  children?: ReactNode
}) {
  const all = selected.length === 0
  return (
    <fieldset className="mb-8 rounded-xl border-2 border-ink bg-white p-5">
      <legend className="sr-only">Branches these changes apply to</legend>
      <p aria-hidden="true" className="text-xl font-extrabold">Apply to</p>
      <p className="mt-1 text-base text-ink/80">
        {all
          ? 'Changes to rates and currencies go to every branch.'
          : 'Changes to rates and currencies go only to the ticked branches.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <label className={chip(all)}>
          <input type="checkbox" className="size-4 accent-led" checked={all} disabled={locked || all} onChange={() => onChange([])} />
          All branches
        </label>
        {branches.map((b) => {
          const on = selected.includes(b.id)
          const custom = !!b.list || Object.keys(b.rates).length > 0
          return (
            <label key={b.id} className={chip(on)}>
              <input
                type="checkbox"
                className="size-4 accent-led"
                checked={on}
                disabled={locked}
                onChange={() => onChange(on ? selected.filter((id) => id !== b.id) : [...selected, b.id])}
              />
              {b.name}
              {custom && <span className="text-sm font-medium opacity-80">(own settings)</span>}
            </label>
          )
        })}
      </div>
      {locked && <p className="mt-3 text-sm text-ink/75">Save or discard your changes before choosing other branches.</p>}
      <div className="mt-3 flex flex-col gap-3 empty:hidden">{children}</div>
    </fieldset>
  )
}
