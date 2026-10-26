'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon, type IconName } from './icon'

export interface NavItem {
  href: string
  label: string
  icon: IconName
  /** Other paths that should light this item up (old URLs that redirect here). */
  also?: string[]
  /** Shown after a divider in the sidebar. */
  secondary?: boolean
  /** Small heading shown above this item in the sidebar, starting a new group. */
  group?: string
}

export function NavLinks({
  items,
  label,
  variant,
  large = false,
}: {
  items: NavItem[]
  label: string
  variant: 'side' | 'top'
  /** Bigger type, for the least technical users. */
  large?: boolean
}) {
  const pathname = usePathname()
  const isActive = (item: NavItem) =>
    [item.href, ...(item.also ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`))

  return (
    <nav
      aria-label={label}
      className={variant === 'side' ? 'flex flex-col gap-1.5 px-3' : 'flex gap-2 overflow-x-auto px-4 pb-3'}
    >
      {items.map((item, i) => {
        const active = isActive(item)
        const startsSecondary = variant === 'side' && item.secondary && !items[i - 1]?.secondary
        const heading = variant === 'side' ? item.group : undefined
        return (
          <div key={item.href} className={startsSecondary ? 'mt-3 border-t border-white/15 pt-4' : undefined}>
            {heading && (
              <p className="mb-1.5 mt-4 px-4 text-xs font-bold uppercase tracking-wider text-white/55">{heading}</p>
            )}
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-4 font-bold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-led/60 ${
                large ? 'py-3.5 text-lg' : 'py-3 text-base'
              } ${active ? 'bg-led text-board' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}
            >
              <Icon name={item.icon} />
              {item.label}
            </Link>
          </div>
        )
      })}
    </nav>
  )
}
