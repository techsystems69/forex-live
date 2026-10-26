import Link from 'next/link'
import { Wordmark, btnPrimary } from '@/components/ui'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 font-sans text-ink">
      <div className="w-full max-w-lg">
        <Wordmark className="mb-10" />
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">We can’t find that page</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">
          The address may be wrong, or the page may have been moved.
        </p>
        <Link href="/" className={`${btnPrimary} mt-8`}>
          Go to the start page
        </Link>
      </div>
    </main>
  )
}
