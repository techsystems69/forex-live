import { redirect } from 'next/navigation'
import { requireDistributor } from '@/lib/distributor-auth'
import LogoutButton from '../LogoutButton'
import NavLinks from '../NavLinks'
import { Wordmark } from '@/components/ui'

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  let authed = false
  try {
    await requireDistributor()
    authed = true
  } catch {
    // fall through to redirect
  }
  if (!authed) redirect('/distributor')

  return (
    <div className="min-h-dvh bg-paper font-sans text-ink lg:grid lg:grid-cols-[17rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="hidden bg-board text-led lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="px-6 pb-8 pt-7">
          <Wordmark />
          <p className="mt-3 text-sm font-semibold text-white/60">Distributor panel</p>
        </div>
        <NavLinks variant="side" />
        <div className="mt-auto border-t border-white/15 p-4">
          <LogoutButton className="w-full" />
        </div>
      </aside>

      {/* Mobile header */}
      <header className="bg-board text-led lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Wordmark />
          <LogoutButton className="px-3 py-1.5 text-sm" />
        </div>
        <NavLinks variant="top" />
      </header>

      <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-14 lg:py-12">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  )
}
