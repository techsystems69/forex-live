/* Class recipes, formatters and status helpers. No JSX, so this file is safe to import anywhere. */

/* ── Class recipes ─────────────────────────────────────────────── */

const btn =
  'inline-flex items-center justify-center gap-2 rounded-lg border-2 text-base font-bold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-led/60 disabled:cursor-not-allowed disabled:opacity-45'

export const btnPrimary = `${btn} h-12 px-6 border-board bg-led text-board hover:bg-[#ffc43a]`
export const btnSecondary = `${btn} h-12 px-6 border-ink bg-transparent text-ink hover:bg-ink hover:text-paper`
export const btnSmall = `${btn} h-10 px-4 text-sm border-ink bg-transparent text-ink hover:bg-ink hover:text-paper`
/** Destructive confirm button (used inside `ConfirmDialog`). */
export const btnDanger = `${btn} h-12 px-6 border-bad bg-bad text-white hover:bg-[#b3241b]`
/** Row-level buttons inside tables. */
export const linkAction =
  'inline-flex h-9 items-center whitespace-nowrap rounded-lg border-2 border-ink/55 px-3 text-sm font-bold text-ink outline-none transition-colors hover:border-ink hover:bg-ink hover:text-paper focus-visible:ring-4 focus-visible:ring-led/60 disabled:opacity-45'
export const linkDanger =
  'inline-flex h-9 items-center whitespace-nowrap rounded-lg border-2 border-bad/70 px-3 text-sm font-bold text-bad outline-none transition-colors hover:border-bad hover:bg-bad hover:text-white focus-visible:ring-4 focus-visible:ring-led/60 disabled:opacity-45'

export const inputCls =
  'h-12 w-full rounded-lg border-2 border-ink/55 bg-white px-3.5 text-base text-ink outline-none transition-colors placeholder:text-ink/45 focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-led/60'

export const tableCls = 'w-full border-t-[3px] border-ink text-base'
export const thCls = 'relative px-4 py-3.5 text-sm font-bold text-ink/75'
export const tdCls = 'px-4 py-5 align-middle'
export const trCls = 'border-b-2 border-ink/10 transition-colors hover:bg-ink/[0.04]'
/** Numbers: bold, with equal-width digits so columns line up. */
export const monoNum = 'whitespace-nowrap font-semibold tabular-nums'

/* ── Formatting ────────────────────────────────────────────────── */

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
})

/** Fixed locale + zone so server and client render the same text. */
export const fmtDate = (iso: string | null | undefined) => (iso ? dateFmt.format(new Date(iso)) : '—')

/** `10 Oct 2026, 14:05 UTC`. Always says UTC so nobody reads it as local time. */
export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? `${dateTimeFmt.format(new Date(iso))} UTC` : '—'

export const daysLeft = (iso: string, now: number) => Math.ceil((new Date(iso).getTime() - now) / 86_400_000)

export const fmtMb = (mb: number) =>
  mb >= 1024 ? `${(mb / 1024).toFixed(mb >= 10240 ? 0 : 1)} GB` : `${Math.round(mb)} MB`

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/* ── Status ────────────────────────────────────────────────────── */

export type Tone = 'ok' | 'warn' | 'bad' | 'mute'

export const TONE: Record<Tone, { badge: string; dot: string }> = {
  ok: { badge: 'bg-ok/15 text-ok', dot: 'bg-ok' },
  warn: { badge: 'bg-warn/15 text-warn', dot: 'bg-warn' },
  bad: { badge: 'bg-bad/15 text-bad', dot: 'bg-bad' },
  mute: { badge: 'bg-ink/10 text-ink/75', dot: 'bg-ink/50' },
}

export function customerStatus(c: { is_active: boolean; is_expired: boolean }): { tone: Tone; label: string } {
  if (!c.is_active) return { tone: 'mute', label: 'Switched off' }
  if (c.is_expired) return { tone: 'bad', label: 'Expired' }
  return { tone: 'ok', label: 'Active' }
}

export function keyStatus(k: { is_revoked: boolean; redeemed_at: string | null }): { tone: Tone; label: string } {
  if (k.is_revoked) return { tone: 'bad', label: 'Cancelled' }
  if (k.redeemed_at) return { tone: 'mute', label: 'Used' }
  return { tone: 'ok', label: 'Not used yet' }
}

export function expiryTone(expired: boolean, days: number): Tone {
  if (expired) return 'bad'
  return days < 30 ? 'warn' : 'ok'
}

export const TONE_TEXT: Record<Tone, string> = {
  ok: 'text-ok',
  warn: 'text-warn',
  bad: 'text-bad',
  mute: 'text-ink/75',
}
