import { redirect } from 'next/navigation'
import { requireBranchUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { AppShell, ToastProvider, type NavItem } from '@/components/ui'

const NAV: NavItem[] = [
  { href: '/branch/rates', label: 'Rates', icon: 'rates' },
  { href: '/branch/ads', label: 'Ads', icon: 'ads' },
  { href: '/branch/screen', label: 'Screen status', icon: 'screen' },
]

export default async function BranchLayout({ children }: { children: React.ReactNode }) {
  const user = await requireBranchUser()

  const supabase = createAdminClient()
  const { data: assignment } = await supabase
    .from('branch_user_assignments')
    .select('branch_id, branches(name, customer_id, customers(business_name, name, primary_color))')
    .eq('user_id', user.id)
    .single()

  if (!assignment) redirect('/')

  const branchRaw = Array.isArray(assignment.branches) ? assignment.branches[0] : assignment.branches
  const customerRaw = branchRaw
    ? (Array.isArray(branchRaw.customers) ? branchRaw.customers[0] : branchRaw.customers)
    : null

  const branchName: string = branchRaw?.name ?? 'Branch'
  const businessName: string = customerRaw?.business_name ?? customerRaw?.name ?? 'Business'
  const primaryColor: string = customerRaw?.primary_color ?? '#4c195a'

  return (
    <ToastProvider>
      <AppShell
        navLabel="Branch"
        items={NAV}
        title={branchName}
        subtitle={businessName}
        swatch={primaryColor}
        email={user.email}
        large
      >
        {children}
      </AppShell>
    </ToastProvider>
  )
}
