import { requireAdmin, getCustomerWithPlan, isPlanExpired } from '@/lib/auth'
import {
  FactGrid,
  FeatureList,
  PageHeader,
  Section,
  Stat,
  StatusDot,
  TONE_TEXT,
  daysLeft,
  expiryTone,
  fmtDate,
  fmtMb,
  monoNum,
} from '@/components/ui'

export default async function PlanPage() {
  const user = await requireAdmin()
  const customer = await getCustomerWithPlan(user.customer_id)

  if (!customer) return null

  const expired = isPlanExpired(customer.plan_expires_at)
  const days = daysLeft(customer.plan_expires_at, new Date().getTime())
  const { plan } = customer

  return (
    <div className="space-y-12">
      <PageHeader
        title="Your plan"
        description="What your plan includes and when it ends."
        actions={<StatusDot tone={expired ? 'bad' : 'ok'}>{expired ? 'Ended' : 'Active'}</StatusDot>}
      />

      <FactGrid>
        <Stat label="Plan ends on">
          <span className={monoNum}>{fmtDate(customer.plan_expires_at)}</span>
          <div className={`mt-1 text-base font-bold ${TONE_TEXT[expiryTone(expired, days)]}`}>
            {expired ? 'This plan has ended' : `${days} days left`}
          </div>
        </Stat>
        <Stat label="Branches allowed">
          <span className={monoNum}>{plan.max_branches}</span>
        </Stat>
        <Stat label="Screens allowed">
          <span className={monoNum}>{plan.max_screens}</span>
        </Stat>
        <Stat label="Space for ads">
          <span className={monoNum}>{fmtMb(plan.storage_mb)}</span>
        </Stat>
      </FactGrid>

      <Section title="What is included">
        <FeatureList
          items={[
            { label: 'Live rate feeds', included: plan.allow_live_rates, note: 'Rates that update by themselves.' },
            { label: 'Excel import', included: plan.allow_excel_import, note: 'Update many rates at once from a spreadsheet.' },
            { label: 'Rate changes by branch staff', included: plan.allow_branch_rate_edit, note: 'Let a branch set its own rates.' },
            { label: 'Screen layout settings', included: plan.allow_layout_config, note: 'Choose which columns the TV shows.' },
          ]}
        />
      </Section>

      <section className="rounded-xl border-2 border-ink bg-white p-6">
        <h2 className="text-2xl font-extrabold tracking-tight">To renew or change your plan</h2>
        <p className="mt-2 text-lg leading-relaxed text-ink/80">
          Contact your provider and tell them your account email:{' '}
          <strong className="break-all font-bold text-ink">{user.email}</strong>
        </p>
      </section>
    </div>
  )
}
