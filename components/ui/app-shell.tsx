import type { ReactNode } from 'react'
import { Wordmark } from './wordmark'
import { NavLinks, type NavItem } from './nav-links'
import { SignOutButton } from './sign-out'

/**
 * The signed-in frame for the admin and branch areas: dark sidebar on desktop, dark top bar with
 * scrolling nav chips on phones. The business colour appears as a swatch only, never as a theme.
 */
export function AppShell({
  navLabel,
  items,
  title,
  subtitle,
  swatch,
  email,
  large = false,
  banners,
  children,
}: {
  navLabel: string
  items: NavItem[]
  /** Who you are signed in for: business name (admin) or branch name (branch staff). */
  title: string
  subtitle: string
  swatch: string
  email: string
  large?: boolean
  banners?: ReactNode
  children: ReactNode
}) {
  const identity = (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className="size-9 shrink-0 rounded-md ring-2 ring-white/30"
        style={{ backgroundColor: swatch }}
      />
      <div className="min-w-0">
        <p className={`truncate font-bold text-white ${large ? 'text-xl' : 'text-lg'}`}>{title}</p>
        <p className="truncate text-sm font-semibold text-white/65">{subtitle}</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh bg-paper font-sans text-ink lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="hidden bg-board text-led lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="px-6 pb-6 pt-7">
          <Wordmark />
          <div className="mt-7">{identity}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <NavLinks items={items} label={navLabel} variant="side" large={large} />
        </div>
        <div className="border-t border-white/15 p-4">
          <p className="mb-3 truncate text-sm font-semibold text-white/65">{email}</p>
          <SignOutButton className="w-full" />
          <p className="mt-4 text-center text-sm text-white/65">Powered by TechBiz Systems</p>
        </div>
      </aside>

      <header className="bg-board text-led lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          {identity}
          <SignOutButton className="shrink-0 px-3 py-1.5 text-sm" />
        </div>
        <NavLinks items={items} label={navLabel} variant="top" large={large} />
      </header>

      <div className="min-w-0">
        {banners}
        <main className="px-5 py-8 sm:px-8 lg:px-14 lg:py-12">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
