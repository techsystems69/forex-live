export interface TickerStyle {
  text_color: string | null
  font_family: string | null
  font_size: number | null
}

export const TICKER_DEFAULT_COLOR = '#ffffff'
export const TICKER_DEFAULT_FONT = 'barlow-condensed'
export const TICKER_DEFAULT_SIZE = 100

export const TICKER_FONTS = [
  { key: 'barlow-condensed', label: 'Condensed (default)', css: "'Barlow Condensed', sans-serif" },
  { key: 'barlow', label: 'Standard', css: "'Barlow', sans-serif" },
  { key: 'roboto-mono', label: 'Monospace', css: "'Roboto Mono', monospace" },
  { key: 'serif', label: 'Serif', css: "Georgia, 'Times New Roman', serif" },
] as const

export const TICKER_SIZES = [
  { value: 75, label: 'Small' },
  { value: 100, label: 'Normal (default)' },
  { value: 130, label: 'Large' },
  { value: 170, label: 'Extra large' },
] as const

/** Scrolling settings, shared by all of a customer's screens. */
export const TICKER_SPEEDS = [
  { key: 'slow', label: 'Slow', secondsPerScreen: 30 },
  { key: 'normal', label: 'Normal (default)', secondsPerScreen: 20 },
  { key: 'fast', label: 'Fast', secondsPerScreen: 13 },
  { key: 'very-fast', label: 'Very fast', secondsPerScreen: 8 },
] as const

export const TICKER_DIRECTIONS = [
  { key: 'left', label: 'Right to left (default)' },
  { key: 'right', label: 'Left to right' },
] as const

export type TickerSpeed = (typeof TICKER_SPEEDS)[number]['key']
export type TickerDirection = (typeof TICKER_DIRECTIONS)[number]['key']

export interface TickerScroll {
  speed: TickerSpeed
  direction: TickerDirection
}

export const isTickerSpeed = (v: unknown): v is TickerSpeed => TICKER_SPEEDS.some((s) => s.key === v)
export const isTickerDirection = (v: unknown): v is TickerDirection => TICKER_DIRECTIONS.some((d) => d.key === v)

/** How long a word takes to cross the screen. */
export function tickerSecondsPerScreen(speed: string | null | undefined): number {
  return (TICKER_SPEEDS.find((s) => s.key === speed) ?? TICKER_SPEEDS[1]).secondsPerScreen
}

const HEX = /^#[0-9a-fA-F]{6}$/

export const isTickerColor = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)
export const isTickerFont = (v: unknown): v is string => TICKER_FONTS.some((f) => f.key === v)
export const isTickerSize = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 50 && v <= 300

export function tickerFontCss(key: string | null | undefined): string {
  return (TICKER_FONTS.find((f) => f.key === key) ?? TICKER_FONTS[0]).css
}
