import { ErrorNote, btnPrimary, btnSecondary } from '@/components/ui'

/** Sticks to the bottom of the screen while there are unsaved edits. */
export function SaveBar({
  count,
  saving,
  onSave,
  onDiscard,
  saveLabel,
  error,
  summary,
}: {
  count: number
  saving: boolean
  onSave: () => void
  onDiscard: () => void
  saveLabel?: string
  error?: string
  /** Overrides the default "N currencies have changes" sentence. */
  summary?: string
}) {
  if (count === 0) return null
  const label = saveLabel ?? `Save ${count} ${count === 1 ? 'change' : 'changes'}`
  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      className="sticky bottom-0 z-10 -mx-5 mt-8 flex flex-wrap items-center justify-between gap-3 border-t-[3px] border-ink bg-paper px-5 py-4 sm:-mx-8 sm:px-8 lg:-mx-14 lg:px-14"
    >
      {error && (
        <div className="w-full">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <p className="text-lg font-bold">
        {summary ?? `${count} ${count === 1 ? 'currency has' : 'currencies have'} changes that are not saved`}
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={onDiscard} disabled={saving} className={btnSecondary}>
          Discard
        </button>
        <button type="button" onClick={onSave} disabled={saving} className={btnPrimary}>
          {saving ? 'Saving…' : label}
        </button>
      </div>
    </div>
  )
}
