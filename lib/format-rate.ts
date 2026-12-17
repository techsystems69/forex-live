// How rates are rounded on screen. Safe on server and client.

const SIGNIFICANT_DIGITS = 4
export const MAX_RATE_DECIMALS = 8 // what the database keeps

/**
 * Decimal places to show: the currency's setting, or more when that would round
 * a small rate away (0.01327 must not show as 0.01).
 */
export function rateDecimals(value: number, minimum: number) {
  if (!(value > 0)) return minimum
  const needed = Math.min(MAX_RATE_DECIMALS, Math.max(0, SIGNIFICANT_DIGITS - 1 - Math.floor(Math.log10(value))))
  const used = value.toFixed(needed).split('.')[1]?.replace(/0+$/, '').length ?? 0
  return Math.max(minimum, used)
}

export const formatRate = (value: number, minimum: number) => value.toFixed(rateDecimals(value, minimum))
