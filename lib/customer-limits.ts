// Columns of v_distributor_overview used by the distributor screens.
export const OVERVIEW_COLUMNS =
  'id, name, is_active, plan_expires_at, is_expired, plan_name, max_branches, branch_count, max_screens, screen_count, max_branches_override, max_screens_override, plan_max_branches, plan_max_screens, storage_used_mb, storage_limit_mb'

/**
 * Parses a per-customer limit from a request body.
 * `undefined` → leave unchanged, `null`/'' → clear (use the plan's number),
 * a whole number ≥ 0 → set. Anything else is invalid.
 */
export function parseLimit(value: unknown): { ok: true; value: number | null | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, value: undefined }
  if (value === null || value === '') return { ok: true, value: null }
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(n) || n < 0) return { ok: false }
  return { ok: true, value: n }
}
