'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon, type IconName } from '@/components/ui'

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/distributor/customers', label: 'Customers', icon: 'customers' },
  { href: '/distributor/plans', label: 'Plans', icon: 'plans' },
  { href: '/distributor/keys', label: 'License keys', icon: 'keys' },
  { href: '/distributor/usage', label: 'Usage', icon: 'usage' },
]

export default function NavLinks({ variant }: { variant: 'side' | 'top' }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Distributor"
      className={variant === 'side' ? 'flex flex-col gap-1.5 px-3' : 'flex gap-2 overflow-x-auto px-4 pb-3'}
    >
      {NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-4 py-3 text-base font-bold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-led/60 ${
              active ? 'bg-led text-board' : 'text-white/85 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
