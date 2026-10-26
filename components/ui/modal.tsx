'use client'

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ErrorNote } from './error-note'
import { btnDanger, btnPrimary, btnSecondary, btnSmall } from './recipes'

/**
 * Dialog built on the native <dialog> element. `showModal()` gives us the focus trap, the inert
 * background, Esc handling and focus restore for free; we add the scroll lock, backdrop click and
 * the phone full-screen layout. It renders nothing while closed, so form state inside resets.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
  initialFocusRef,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Buttons row pinned to the bottom. */
  footer?: ReactNode
  /** Wider panel for editors and previews. */
  wide?: boolean
  /** Element to focus on open. Defaults to the first focusable thing (the Close button). */
  initialFocusRef?: RefObject<HTMLElement | null>
}) {
  if (!open) return null
  return (
    <OpenModal onClose={onClose} title={title} footer={footer} wide={wide} initialFocusRef={initialFocusRef}>
      {children}
    </OpenModal>
  )
}

function OpenModal({
  onClose,
  title,
  children,
  footer,
  wide,
  initialFocusRef,
}: {
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  wide: boolean
  initialFocusRef?: RefObject<HTMLElement | null>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    initialFocusRef?.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      if (dialog.open) dialog.close()
      // React has already removed the dialog, so hand focus back to whatever opened it.
      if (opener?.isConnected) opener.focus()
    }
  }, [initialFocusRef])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={`m-auto flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col overflow-hidden rounded-xl border-2 border-ink bg-paper p-0 text-ink backdrop:bg-board/70 max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 ${
        wide ? 'max-w-4xl' : 'max-w-xl'
      }`}
    >
      <div className="flex items-start justify-between gap-4 border-b-2 border-ink/15 px-6 py-5">
        <h2 id={titleId} className="text-2xl font-extrabold tracking-tight">
          {title}
        </h2>
        <button type="button" onClick={onClose} className={`${btnSmall} shrink-0`}>
          Close
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-3 border-t-2 border-ink/15 px-6 py-4">{footer}</div>}
    </dialog>
  )
}

/**
 * Asks before anything that blocks people or can't be undone.
 * Title states the consequence, the body explains it, and buttons are verbs.
 * `onConfirm` may be async; the dialog closes when it resolves and shows the message if it throws.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  busyLabel = 'Working…',
  destructive = false,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  busyLabel?: string
  /** Red confirm button. Use for anything irreversible, and say "This cannot be undone." in the body. */
  destructive?: boolean
  onConfirm: () => void | Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cancelRef = useRef<HTMLButtonElement>(null)

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function close() {
    if (busy) return
    setError('')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      initialFocusRef={cancelRef}
      footer={
        <>
          <button ref={cancelRef} type="button" onClick={close} disabled={busy} className={btnSecondary}>
            {cancelLabel}
          </button>
          <button type="button" onClick={confirm} disabled={busy} className={destructive ? btnDanger : btnPrimary}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-lg leading-relaxed">
        {children}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  )
}
