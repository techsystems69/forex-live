'use client'

/** An on/off control. The state is written next to it ("On" / "Off"), never shown by colour alone. */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  onText = 'On',
  offText = 'Off',
  compact = false,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  /** What this switch controls, read out by screen readers: "Show Dubai Marina rates". */
  label: string
  disabled?: boolean
  onText?: string
  offText?: string
  /** Hide the On/Off word. Use only under a column header that names the switch. */
  compact?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex h-11 shrink-0 items-center gap-3 rounded-lg px-1 outline-none focus-visible:ring-4 focus-visible:ring-led/60 disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        aria-hidden="true"
        className={`flex h-8 w-14 items-center rounded-full border-2 px-0.5 transition-colors ${
          checked ? 'justify-end border-ok bg-ok' : 'justify-start border-ink/55 bg-ink/10'
        }`}
      >
        <span className={`size-6 rounded-full ${checked ? 'bg-white' : 'bg-ink/70'}`} />
      </span>
      {!compact && (
        // Both words share one grid cell so the button is as wide as the longer one and never shifts or overflows.
        <span className="grid text-left text-base font-bold">
          <span className={`col-start-1 row-start-1 ${checked ? '' : 'invisible'}`} aria-hidden={!checked}>{onText}</span>
          <span className={`col-start-1 row-start-1 ${checked ? 'invisible' : ''}`} aria-hidden={checked}>{offText}</span>
        </span>
      )}
    </button>
  )
}
