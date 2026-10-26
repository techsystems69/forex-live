import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireDistributor } from '@/lib/distributor-auth'
import RateBoard from './RateBoard'
import SecretForm from './SecretForm'
import { Wordmark } from '@/components/ui'

export default async function DistributorLoginPage() {
  let authed = false
  try {
    await requireDistributor()
    authed = true
  } catch {
    // Not signed in — show the form
  }
  if (authed) redirect('/distributor/customers')

  return (
    <div className="grid min-h-dvh font-sans lg:grid-cols-[1.15fr_1fr]">
      {/* Board */}
      <section className="hidden flex-col justify-between bg-board p-14 text-led lg:flex">
        <Wordmark />

        <div className="mx-auto w-full max-w-xl">
          <RateBoard />
        </div>

        <p className="max-w-md text-base leading-relaxed text-white/70">
          This is a sample. It shows what the TV screens in your customers’ branches look like.
        </p>
      </section>

      {/* Sign in */}
      <main className="flex flex-col bg-paper px-6 py-8 text-ink sm:px-12 lg:px-16">
        <Wordmark className="lg:hidden" />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <h1 className="text-5xl font-extrabold tracking-tight">Welcome back</h1>
          <p className="mb-10 mt-4 text-lg leading-relaxed text-ink/80">
            Sign in to manage your customers, plans and license keys.
          </p>

          <SecretForm />
        </div>

        <p className="mx-auto w-full max-w-md text-base text-ink/75">
          Not a distributor?{' '}
          <Link href="/" className="font-bold text-ink underline decoration-2 underline-offset-4 hover:decoration-led">
            Go to customer sign in
          </Link>
        </p>
      </main>
    </div>
  )
}
