import Link from 'next/link'
import type { ReactNode } from 'react'
import { TONE, type Tone } from './recipes'
import { Icon } from './icon'

export * from './recipes'
export { Icon, type IconName } from './icon'
export { default as CopyKey } from './copy-key'
export { Modal, ConfirmDialog } from './modal'
export { ToastProvider, useToast } from './toast'
export { DangerZone } from './danger-zone'
export { Switch } from './switch'
export { NavLinks, type NavItem } from './nav-links'
export { SignOutButton } from './sign-out'
export { AppShell } from './app-shell'
export { ErrorNote } from './error-note'
export { Wordmark } from './wordmark'
export { RouteError } from './route-error'

/* ── Status ────────────────────────────────────────────────────── */

export function StatusDot({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold ${TONE[tone].badge}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${TONE[tone].dot}`} />
      {children}
    </span>
  )
}

export function Meter({
  used,
  limit,
  wide = false,
  label = 'Storage used',
}: {
  used: number
  limit: number
  wide?: boolean
  /** Read out by screen readers, e.g. "Branches used". */
  label?: string
}) {
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0
  const fill = pct > 90 ? 'bg-bad' : pct > 70 ? 'bg-warn' : 'bg-ink'
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={Math.round(used)}
      aria-label={label}
      className={`h-2.5 overflow-hidden rounded-full bg-ink/15 ${wide ? 'w-full' : 'w-28'}`}
    >
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${Math.max(pct, used > 0 ? 3 : 0)}%` }} />
    </div>
  )
}

/* ── Layout pieces ─────────────────────────────────────────────── */

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string
  description?: string
  actions?: ReactNode
  back?: { href: string; label: string }
}) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        {back && (
          <Link
            href={back.href}
            className="mb-5 inline-flex items-center gap-1.5 rounded-md text-base font-bold text-ink underline decoration-2 underline-offset-4 outline-none hover:decoration-led focus-visible:ring-4 focus-visible:ring-led/60"
          >
            ← Back to {back.label.toLowerCase()}
          </Link>
        )}
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink/80">{description}</p>}
      </div>
      {actions}
    </header>
  )
}

export function Section({
  title,
  description,
  actions,
  children,
}: {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
          {description && <p className="mt-1 text-base text-ink/75">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function Field({
  label,
  hint,
  className = '',
  children,
}: {
  label: string
  hint?: string
  className?: string
  children: ReactNode
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-base font-bold">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-sm text-ink/75">{hint}</span>}
    </label>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-ink/30 px-6 py-14 text-center">
      <p className="text-xl font-bold">{title}</p>
      {children && <div className="mt-2 text-base text-ink/75">{children}</div>}
    </div>
  )
}

/**
 * Page-level notice with a plain next step ("Your plan has ended. Contact your provider.").
 * Sits full-width above the page header.
 */
export function Banner({
  tone,
  title,
  children,
}: {
  tone: 'warn' | 'bad'
  title: string
  children?: ReactNode
}) {
  const cls = tone === 'bad' ? 'border-bad bg-bad/10' : 'border-warn bg-warn/10'
  const lead = tone === 'bad' ? 'text-bad' : 'text-warn'
  return (
    <div role="status" className={`flex items-start gap-3 border-b-2 px-5 py-4 text-base sm:px-8 lg:px-14 ${cls}`}>
      <Icon name="alert" className={`mt-0.5 size-5 ${lead}`} />
      <p className="min-w-0">
        <strong className={`font-extrabold ${lead}`}>{title}</strong>
        {children && <span className="text-ink"> {children}</span>}
      </p>
    </div>
  )
}

/* ── Facts and stats ───────────────────────────────────────────── */

/** One label/value cell. Put it inside a `FactGrid`. `big` is for headline numbers. */
export function Stat({ label, big = false, children }: { label: string; big?: boolean; children: ReactNode }) {
  return (
    <div className="border-b border-ink/10 py-5 pr-4 sm:pr-6 lg:border-b-0 lg:border-l lg:px-6 lg:first:border-l-0 lg:first:pl-0">
      <dt className="text-base font-bold text-ink/75">{label}</dt>
      <dd className={`mt-2 font-extrabold ${big ? 'text-5xl tabular-nums tracking-tight' : 'text-2xl'}`}>{children}</dd>
    </div>
  )
}

/** Ruled grid of `Stat`s. Two columns on a phone when `phoneCols` is 2, otherwise stacked until `sm`. */
export function FactGrid({
  children,
  phoneCols = 1,
  className = '',
}: {
  children: ReactNode
  phoneCols?: 1 | 2
  className?: string
}) {
  const cols = phoneCols === 2 ? 'grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-4'
  return <dl className={`grid border-t-2 border-ink ${cols} ${className}`}>{children}</dl>
}

/** "✓ Included" / "— Not included". Words carry the meaning, never colour alone. */
export function FeatureList({ items }: { items: { label: string; included: boolean; note?: string }[] }) {
  return (
    <ul className="border-t-[3px] border-ink">
      {items.map((f) => (
        <li key={f.label} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b-2 border-ink/10 px-1 py-4">
          <div>
            <p className="text-lg font-bold">{f.label}</p>
            {f.note && <p className="text-sm text-ink/75">{f.note}</p>}
          </div>
          {f.included ? (
            <span className="inline-flex items-center gap-2 text-base font-bold text-ok">
              <Icon name="check" /> Included
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 text-base font-bold text-ink/75">
              <span aria-hidden="true" className="w-5 text-center">—</span> Not included
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/* ── Filters and tabs ──────────────────────────────────────────── */

const chip = (on: boolean) =>
  `inline-flex h-10 items-center gap-2 rounded-full border-2 px-4 text-base font-bold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-led/60 ${
    on ? 'border-ink bg-ink text-paper' : 'border-ink/55 text-ink hover:border-ink'
  }`

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string; count?: number }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={chip(value === o.value)}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={`rounded-full px-2 text-sm tabular-nums ${value === o.value ? 'bg-paper/20' : 'bg-ink/10'}`}>
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/** Same look as `Segmented`, but each tab is a real link, so it works from a server page (`?tab=ads`). */
export function LinkTabs({
  label,
  tabs,
  current,
}: {
  label: string
  tabs: { value: string; label: string; href: string }[]
  current: string
}) {
  return (
    <nav aria-label={label} className="mb-10 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Link key={t.value} href={t.href} aria-current={t.value === current ? 'page' : undefined} className={chip(t.value === current)}>
          {t.label}
        </Link>
      ))}
    </nav>
  )
}

/* ── Loading ───────────────────────────────────────────────────── */

/** For `loading.tsx`: a header block and ruled grey rows. Announces itself once to screen readers. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="mb-10">
          <div className="h-11 w-64 max-w-full rounded-lg bg-ink/10" />
          <div className="mt-4 h-5 w-96 max-w-full rounded bg-ink/10" />
        </div>
        <div className="border-t-[3px] border-ink">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="border-b-2 border-ink/10 py-6">
              <div className="h-6 w-1/3 rounded bg-ink/10" />
              <div className="mt-3 h-4 w-1/2 rounded bg-ink/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
