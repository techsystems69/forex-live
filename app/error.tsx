'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { Wordmark, btnPrimary, btnSecondary } from '@/components/ui'

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 font-sans text-ink">
      <div className="w-full max-w-lg">
        <Wordmark className="mb-10" />
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Something went wrong</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">
          Nothing you did caused this, and your rates are safe. Try again. If it keeps happening, contact your provider.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => unstable_retry()} className={btnPrimary}>
            Try again
          </button>
          <Link href="/" className={btnSecondary}>
            Go to the start page
          </Link>
        </div>
      </div>
    </main>
  )
}
