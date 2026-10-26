'use client'

import { useState } from 'react'
import { btnPrimary } from './recipes'

/**
 * A secret shown in a big, selectable box with a Copy button. By default it is the "shown once"
 * kind (license keys); pass `note` for secrets that stay available, like screen links.
 */
export default function CopyKey({
  value,
  title = 'License key',
  note,
}: {
  value: string
  title?: string
  /** Replaces the default "shown once" sentence. */
  note?: string
}) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setFailed(false)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="rounded-md border-2 border-ink bg-white/60 p-4">
      <p className="text-sm font-bold text-ink/75">{title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-base">{value}</code>
        <button type="button" onClick={copy} className={`${btnPrimary} h-10 shrink-0`}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className={`mt-3 text-sm font-semibold ${failed ? 'text-bad' : 'text-warn'}`} role={failed ? 'alert' : undefined}>
        {failed
          ? 'Couldn’t copy automatically. Select the text above and copy it by hand.'
          : (note ?? 'Shown once. It can’t be retrieved later, so send it to the customer now.')}
      </p>
    </div>
  )
}
