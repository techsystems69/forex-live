import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LoginForm from './LoginForm'
import RateBoard from './distributor/RateBoard'
import { Wordmark } from '@/components/ui'

interface PageProps {
  searchParams: Promise<{ error?: string }>
}

export default async function Page({ searchParams }: PageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    const { data: profile } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role === 'admin') redirect('/admin/rates')
    if (profile?.role === 'branch_user') redirect('/branch/rates')
  }

  const { error } = await searchParams

  return (
    <div className="grid min-h-dvh font-sans lg:grid-cols-[1.15fr_1fr]">
      <section className="hidden flex-col justify-between bg-board p-14 text-led lg:flex">
        <Wordmark />
        <div className="mx-auto w-full max-w-xl">
          <RateBoard />
        </div>
        <p className="max-w-md text-base leading-relaxed text-white/70">
          This is a sample. It shows what the TV screens in your branches look like.
        </p>
      </section>

      <main className="flex flex-col bg-paper px-6 py-8 text-ink sm:px-12 lg:px-16">
        <Wordmark className="lg:hidden" />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <h1 className="text-5xl font-extrabold tracking-tight">Welcome back</h1>
          <p className="mb-10 mt-4 text-lg leading-relaxed text-ink/80">
            Sign in to update your rates and manage your TV screens.
          </p>
          <LoginForm errorParam={error} />
        </div>

      </main>
    </div>
  )
}
