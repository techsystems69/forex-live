'use client'

import { useEffect } from 'react'
import { btnPrimary } from './recipes'

/** For a segment's `error.tsx`, rendered inside the shell so the sidebar stays. */
export function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="max-w-xl py-10">
      <h1 className="text-4xl font-extrabold tracking-tight">Something went wrong</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        Nothing you did caused this. Try again. If it keeps happening, contact your provider.
      </p>
      <button type="button" onClick={retry} className={`${btnPrimary} mt-8`}>
        Try again
      </button>
    </div>
  )
}
