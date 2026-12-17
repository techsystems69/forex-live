// TV background colours and the palette derived from them. Safe on server and client.

export const DEFAULT_BG = '#f2eee8'

/** `null` is the original cream look. Any other '#rrggbb' can also be picked by hand. */
export const BG_PRESETS: { value: string | null; label: string }[] = [
  { value: null, label: 'Cream (usual)' },
  { value: '#ffffff', label: 'White' },
  { value: '#e5e7eb', label: 'Light grey' },
  { value: '#9ca3af', label: 'Grey' },
  { value: '#374151', label: 'Dark grey' },
  { value: '#000000', label: 'Black' },
  { value: '#0b1f3a', label: 'Navy' },
  { value: '#1e3a8a', label: 'Royal blue' },
  { value: '#0f4c5c', label: 'Teal' },
  { value: '#0f3d2e', label: 'Dark green' },
  { value: '#4a0f1c', label: 'Maroon' },
  { value: '#2e1245', label: 'Purple' },
]

export const isHexColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

type RGB = [number, number, number]
const parse = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
const toHex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

export function mix(a: string, b: string, amount: number) {
  const x = parse(a)
  const y = parse(b)
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * amount) as RGB)
}

function luminance(hex: string) {
  const [r, g, b] = parse(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const INK = '#17131a'
const WHITE = '#ffffff'

export interface TvPalette {
  bg: string
  surface: string // header bar
  text: string
  muted: string
  line: string
  stripe: string
  track: string
  up: string
  down: string
  /** A brand or column colour, nudged lighter or darker until it can be read on this background. */
  on: (color: string) => string
}

export function tvPalette(background: string | null | undefined): TvPalette {
  if (!isHexColor(background)) {
    return {
      bg: DEFAULT_BG,
      surface: WHITE,
      text: INK,
      muted: '#756d78',
      line: '#c0b8b0',
      stripe: 'rgba(23,19,26,0.045)',
      track: '#b8afa8',
      up: '#16a34a',
      down: '#dc2626',
      on: (color) => color,
    }
  }

  const bg = background.toLowerCase()
  const text = contrast(bg, WHITE) > contrast(bg, INK) ? WHITE : INK
  const dark = text === WHITE
  const surface = mix(bg, WHITE, dark ? 0.07 : 0.6)

  // Readable against both the rates area and the header bar.
  const on = (color: string) => {
    if (!isHexColor(color)) return color
    const target = Math.min(3.5, contrast(text, bg), contrast(text, surface))
    for (let step = 0; step <= 10; step++) {
      const c = mix(color, text, step / 10)
      if (contrast(c, bg) >= target && contrast(c, surface) >= target) return c
    }
    return text
  }

  return {
    bg,
    surface,
    text,
    muted: on(mix(text, bg, 0.3)),
    line: mix(bg, text, 0.22),
    stripe: dark ? 'rgba(255,255,255,0.06)' : 'rgba(23,19,26,0.05)',
    track: mix(bg, text, 0.28),
    up: on('#16a34a'),
    down: on('#dc2626'),
    on,
  }
}

export const SCROLL_SPEEDS = { slow: 4, normal: 2.5, fast: 1.5 } as const // seconds per row
export type ScrollSpeed = keyof typeof SCROLL_SPEEDS

/** How an ad picture or video sits in its space. The values are CSS object-fit values. */
export const AD_FITS = ['contain', 'cover', 'fill'] as const
export type AdFit = (typeof AD_FITS)[number]

export const isAdFit = (value: unknown): value is AdFit => AD_FITS.includes(value as AdFit)
