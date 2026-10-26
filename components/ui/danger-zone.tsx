'use client'

import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from './modal'
import { linkDanger } from './recipes'

/** Bottom-of-page section for deleting things. The action always goes through a confirm dialog. */
export function DangerZone({
  title,
  description,
  actionLabel,
  confirmTitle,
  confirmBody,
  confirmLabel = actionLabel,
  busyLabel,
  onConfirm,
}: {
  title: string
  description: string
  actionLabel: string
  confirmTitle: string
  /** Say what will happen, and "This cannot be undone." */
  confirmBody: ReactNode
  confirmLabel?: string
  busyLabel?: string
  onConfirm: () => void | Promise<void>
}) {
  const [open, setOpen] = useState(false)
  return (
    <section aria-label={title} className="border-t-[3px] border-bad pt-6">
      <h2 className="text-2xl font-extrabold tracking-tight text-bad">{title}</h2>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-base text-ink/80">{description}</p>
        <button type="button" onClick={() => setOpen(true)} className={`${linkDanger} h-11 px-4 text-base`}>
          {actionLabel}
        </button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={confirmTitle}
        confirmLabel={confirmLabel}
        busyLabel={busyLabel}
        destructive
        onConfirm={onConfirm}
      >
        {confirmBody}
      </ConfirmDialog>
    </section>
  )
}
