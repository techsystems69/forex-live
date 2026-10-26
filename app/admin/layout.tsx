import { redirect } from 'next/navigation'
import { requireAdmin, getCustomerWithPlan, isPlanExpired, isPlanExpiringSoon } from '@/lib/auth'
import { AppShell, Banner, ToastProvider, fmtDate, type NavItem } from '@/components/ui'

const NAV: NavItem[] = [
  { href: '/admin/rates', label: 'Rates', icon: 'rates', also: ['/admin/currencies'] },
  { href: '/admin/branches', label: 'Branches', icon: 'branches' },
  { href: '/admin/ads', label: 'Ads', icon: 'ads', group: 'What the TVs show' },
  { href: '/admin/ticker', label: 'Ticker', icon: 'ticker' },
  { href: '/admin/templates', label: 'Templates', icon: 'display' },
  { href: '/admin/users', label: 'Users', icon: 'users', group: 'Account' },
  { href: '/admin/reports', label: 'Reports', icon: 'reports' },
  { href: '/admin/plan', label: 'Your plan', icon: 'card', secondary: true },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin()
  const customer = await getCustomerWithPlan(user.customer_id)

  if (!customer) redirect('/')

  const expired = isPlanExpired(customer.plan_expires_at)
  const expiringSoon = !expired && isPlanExpiringSoon(customer.plan_expires_at)

  return (
    <ToastProvider>
      <AppShell
        navLabel="Admin"
        items={NAV}
        title={customer.business_name ?? customer.name}
        subtitle="Admin"
        swatch={customer.primary_color}
        email={user.email}
        banners={
          <>
            {expired && (
              <Banner tone="bad" title="Your plan has ended.">
                Rates can be viewed but not changed. Contact your provider to renew.
              </Banner>
            )}
            {expiringSoon && (
              <Banner tone="warn" title={`Your plan ends on ${fmtDate(customer.plan_expires_at)}.`}>
                Contact your provider to renew before then.
              </Banner>
            )}
          </>
        }
      >
        {children}
      </AppShell>
    </ToastProvider>
  )
}
