'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ConfirmDialog,
  CopyKey,
  DangerZone,
  Field,
  Section,
  Segmented,
  btnSecondary,
  btnSmall,
  inputCls,
  linkAction,
  useToast,
} from '@/components/ui'
import { BG_PRESETS, DEFAULT_BG, type AdFit } from '@/lib/tv-theme'
import BranchAds, { type AdItem } from '../../BranchAds'
import type { Screen, Template } from '../../types'

const LAYOUT_OPTIONS = [
  {
    value: 'split-standard',
    label: 'Standard: rates 64%, ads 36% (usual choice)',
    upright: 'Standard: rates on top 65%, ads below 35% (usual choice)',
  },
  { value: 'rates-wide', label: 'Wide rates: rates 75%, ads 25%', upright: 'Tall rates: rates on top 75%, ads below 25%' },
  { value: 'rates-full', label: 'Rates only: full screen, no ads', upright: 'Rates only: full screen, no ads' },
  { value: 'ads-full', label: 'Ads only: full screen, no rates', upright: 'Ads only: full screen, no rates' },
]

const AD_FIT_OPTIONS: { value: AdFit; label: string; hint: string }[] = [
  { value: 'contain', label: 'Show all', hint: 'The whole picture is shown. Bars appear if its shape differs from the space.' },
  { value: 'cover', label: 'Fill and crop', hint: 'No bars. The edges are cut off if its shape differs from the space.' },
  { value: 'fill', label: 'Stretch', hint: 'No bars and nothing cut off, but the picture can look squashed or stretched.' },
]

const ROW_PRESETS: (number | null)[] = [null, 5, 7, 8, 10, 12, 15, 20, 25]

const patchScreen = (id: string, body: object) =>
  fetch(`/api/screens/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

/** Everything about one TV screen. Each change is saved as soon as it is made. */
export default function ScreenSettings({
  branchId,
  screen: initial,
  baseUrl,
  passwordProtected,
  templates,
  allAds,
  initialAdIds,
}: {
  branchId: string
  screen: Screen
  baseUrl: string
  passwordProtected: boolean
  templates: Template[]
  allAds: AdItem[]
  initialAdIds: string[]
}) {
  const router = useRouter()
  const { toast } = useToast()
  const [screen, setScreen] = useState(initial)
  const [adIds, setAdIds] = useState(initialAdIds)
  const [nameDraft, setNameDraft] = useState(initial.name)
  const [rowsDraft, setRowsDraft] = useState('')
  const [rowsError, setRowsError] = useState('')
  const [newLinkOpen, setNewLinkOpen] = useState(false)

  const liveUrl = `${baseUrl}/live?token=${screen.screen_token}`
  const portrait = screen.orientation === 'portrait'

  /** PATCH one field, update the page on success, say so on failure. */
  async function save(body: object, next: Partial<Screen>, done: string, failed: string) {
    const res = await patchScreen(screen.id, body)
    if (!res.ok) {
      toast(failed, 'error')
      return
    }
    setScreen((s) => ({ ...s, ...next }))
    toast(done)
  }

  async function saveTemplate(templateId: string) {
    const res = await patchScreen(screen.id, { template_id: templateId || null })
    if (!res.ok) {
      toast('The template was not changed. Try again.', 'error')
      return
    }
    const data = await res.json()
    setScreen((s) => ({ ...s, template_id: data.template_id, display_templates: data.display_templates }))
    toast('Template updated')
  }

  async function saveName() {
    const trimmed = nameDraft.trim()
    if (!trimmed || trimmed === screen.name) return
    await save({ name: trimmed }, { name: trimmed }, 'Screen renamed', 'The name was not changed. Try again.')
    router.refresh()
  }

  const changeColor = (bg_color: string | null) =>
    save({ bg_color }, { bg_color }, 'Background colour updated', 'The colour was not changed. Try again.')

  const changeRows = (value: number | null) =>
    save(
      { rates_per_page: value },
      { rates_per_page: value },
      value === null ? 'Rows are now chosen automatically' : `Showing ${value} rows at a time`,
      'The number of rows was not changed. Try again.',
    )

  function applyCustomRows() {
    const n = parseInt(rowsDraft, 10)
    if (Number.isNaN(n) || n < 5 || n > 30) {
      setRowsError('Type a number from 5 to 30.')
      return
    }
    setRowsError('')
    setRowsDraft('')
    changeRows(n)
  }

  async function regenerateToken() {
    const res = await fetch(`/api/screens/${screen.id}/token`, { method: 'POST' })
    if (!res.ok) throw new Error('A new link could not be made. Try again.')
    const data = await res.json()
    setScreen((s) => ({ ...s, screen_token: data.screen_token }))
    toast('New link ready. The old link no longer works.')
  }

  async function deleteScreen() {
    const res = await fetch(`/api/screens/${screen.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error ?? 'The screen was not deleted. Try again.')
    }
    toast('Screen deleted')
    router.push(`/admin/branches/${branchId}`)
    router.refresh()
  }

  return (
    <div className="space-y-12">
      <Section title="Link">
        <CopyKey
          title="Screen link"
          value={liveUrl}
          note={
            passwordProtected
              ? 'Open this link on the TV. It asks for a password that only your provider has, and works on one TV at a time.'
              : 'Open this link on the TV. Anyone who has it can show your rates, so don’t share it.'
          }
        />
        {passwordProtected && (
          <p className="mt-3 rounded-lg border-2 border-ink bg-white px-4 py-3 text-base">
            <strong className="font-extrabold">Password protected.</strong> Ask your provider to unlock a TV, move this screen to
            another TV, or change the password.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={liveUrl} target="_blank" rel="noopener noreferrer" className={linkAction}>
            Open screen
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <button type="button" onClick={() => setNewLinkOpen(true)} className={linkAction}>
            Make a new link
          </button>
        </div>
      </Section>

      <Section title="Look" description="Name, shape, columns and how many rows fit at once.">
        <div className="max-w-2xl space-y-8 rounded-xl border-2 border-ink bg-white p-6">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Screen name" className="min-w-0 flex-1 basis-56">
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    saveName()
                  }
                }}
                className={inputCls}
              />
            </Field>
            <button
              type="button"
              onClick={saveName}
              disabled={!nameDraft.trim() || nameDraft.trim() === screen.name}
              className={`${btnSecondary} mb-0`}
            >
              Save name
            </button>
          </div>

          <div>
            <p className="mb-2 text-base font-bold">Shape of the screen</p>
            <Segmented
              label="Shape of the screen"
              value={portrait ? 'portrait' : 'landscape'}
              onChange={(orientation) =>
                save(
                  { orientation },
                  { orientation },
                  orientation === 'portrait' ? 'Screen set to upright' : 'Screen set to wide',
                  'The shape was not changed. Try again.',
                )
              }
              options={[
                { value: 'landscape', label: 'Wide (landscape)' },
                { value: 'portrait', label: 'Upright (portrait)' },
              ]}
            />
            <p className="mt-2 text-sm text-ink/75">
              {portrait ? 'For a TV turned on its side.' : 'The usual way to hang a TV.'}
            </p>
          </div>

          <Field
            label="How rates and ads are arranged"
            hint={portrait ? 'Controls how an upright screen is divided up.' : 'Controls how a wide screen is divided up.'}
          >
            <select
              value={LAYOUT_OPTIONS.some((o) => o.value === screen.layout) ? screen.layout : 'split-standard'}
              onChange={(e) =>
                save({ layout: e.target.value }, { layout: e.target.value }, 'Layout updated', 'The layout was not changed. Try again.')
              }
              className={inputCls}
            >
              {LAYOUT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {portrait ? o.upright : o.label}
                </option>
              ))}
            </select>
          </Field>

          {screen.layout !== 'rates-full' && (
            <div>
              <p className="mb-2 text-base font-bold">How ad pictures and videos fit</p>
              <Segmented
                label="How ads fit"
                value={AD_FIT_OPTIONS.find((o) => o.value === screen.ad_fit)?.value ?? 'contain'}
                onChange={(ad_fit) =>
                  save({ ad_fit }, { ad_fit }, 'Ad fit updated', 'The ad fit was not changed. Try again.')
                }
                options={AD_FIT_OPTIONS}
              />
              <p className="mt-2 text-sm text-ink/75">{AD_FIT_OPTIONS.find((o) => o.value === screen.ad_fit)?.hint ?? AD_FIT_OPTIONS[0].hint}</p>
            </div>
          )}

          <Field label="Template" hint="Which columns this screen shows.">
            <select value={screen.template_id ?? ''} onChange={(e) => saveTemplate(e.target.value)} className={inputCls}>
              <option value="">Default template</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.is_default ? ' (default)' : ''}
                </option>
              ))}
            </select>
          </Field>

          <div>
            <p className="mb-2 text-base font-bold">Background colour</p>
            <div className="flex flex-wrap gap-2">
              {BG_PRESETS.map((preset) => {
                const active = (screen.bg_color?.toLowerCase() ?? null) === preset.value
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeColor(preset.value)}
                    className={`inline-flex h-11 items-center gap-2 rounded-full border-2 pl-2 pr-4 text-base font-bold outline-none focus-visible:ring-4 focus-visible:ring-led/60 ${
                      active ? 'border-ink bg-ink text-paper' : 'border-ink/55 text-ink hover:border-ink'
                    }`}
                  >
                    <span aria-hidden="true" className="size-6 rounded-full border-2 border-ink/30" style={{ backgroundColor: preset.value ?? DEFAULT_BG }} />
                    {preset.label}
                  </button>
                )
              })}
            </div>
            <label className="mt-4 flex items-center gap-3 text-base font-bold">
              Or pick any colour
              <input
                key={screen.bg_color ?? 'default'}
                type="color"
                defaultValue={screen.bg_color ?? DEFAULT_BG}
                onBlur={(e) => {
                  if (e.target.value !== (screen.bg_color ?? DEFAULT_BG).toLowerCase()) changeColor(e.target.value)
                }}
                className="h-11 w-16 cursor-pointer rounded-lg border-2 border-ink/55 bg-white p-1"
              />
            </label>
            <p className="mt-1 text-sm text-ink/75">Text colours adjust by themselves so rates stay readable.</p>
          </div>

          <div>
            <p className="mb-2 text-base font-bold">When there are more rates than rows</p>
            <Segmented
              label="How rates move"
              value={screen.rate_motion === 'scroll' ? 'scroll' : 'pages'}
              onChange={(rate_motion) =>
                save(
                  { rate_motion },
                  { rate_motion },
                  rate_motion === 'scroll' ? 'Rates now scroll' : 'Rates now change page by page',
                  'The setting was not changed. Try again.',
                )
              }
              options={[
                { value: 'pages', label: 'Change page by page' },
                { value: 'scroll', label: 'Scroll continuously' },
              ]}
            />
            {screen.rate_motion === 'scroll' && (
              <div className="mt-4">
                <p className="mb-2 text-base font-bold">Scrolling speed</p>
                <Segmented
                  label="Scrolling speed"
                  value={screen.scroll_speed}
                  onChange={(scroll_speed) =>
                    save({ scroll_speed }, { scroll_speed }, 'Scrolling speed updated', 'The speed was not changed. Try again.')
                  }
                  options={[
                    { value: 'slow', label: 'Slow' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'fast', label: 'Fast' },
                  ]}
                />
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-base font-bold">Rows shown at a time</p>
            <div className="flex flex-wrap gap-2">
              {ROW_PRESETS.map((preset) => {
                const active = (screen.rates_per_page ?? null) === preset
                return (
                  <button
                    key={preset ?? 'auto'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeRows(preset)}
                    className={`inline-flex h-10 min-w-12 items-center justify-center rounded-full border-2 px-4 text-base font-bold outline-none focus-visible:ring-4 focus-visible:ring-led/60 ${
                      active ? 'border-ink bg-ink text-paper' : 'border-ink/55 text-ink hover:border-ink'
                    }`}
                  >
                    {preset === null ? 'Automatic' : preset}
                  </button>
                )
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-start gap-3">
              <Field label="Or type your own number" hint={rowsError || 'From 5 to 30.'} className="w-48">
                <input
                  type="number"
                  min={5}
                  max={30}
                  value={rowsDraft}
                  onChange={(e) => setRowsDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      applyCustomRows()
                    }
                  }}
                  aria-invalid={rowsError ? true : undefined}
                  className={inputCls}
                />
              </Field>
              <button type="button" onClick={applyCustomRows} disabled={!rowsDraft} className={`${btnSmall} mt-9 h-12`}>
                Use this number
              </button>
            </div>
            <p className="mt-1 text-sm text-ink/75">
              {screen.rates_per_page
                ? `Showing ${screen.rates_per_page} rows at a time. The text resizes to fit.`
                : 'Automatic picks the number of rows to suit the height of the screen.'}
            </p>
          </div>
        </div>
      </Section>

      <Section title="Ads on this screen">
        <BranchAds screenId={screen.id} allAds={allAds} selected={adIds} onChange={setAdIds} />
      </Section>

      <DangerZone
        title="Delete this screen"
        description="The TV that uses this screen’s link will stop showing rates."
        actionLabel="Delete screen"
        confirmTitle={`Delete ${screen.name}?`}
        confirmLabel="Delete screen"
        busyLabel="Deleting…"
        confirmBody={<p>The TV that uses this screen’s link will stop showing rates. This cannot be undone.</p>}
        onConfirm={deleteScreen}
      />

      <ConfirmDialog
        open={newLinkOpen}
        onClose={() => setNewLinkOpen(false)}
        title={`Make a new link for ${screen.name}?`}
        confirmLabel="Make new link"
        cancelLabel="Keep the old link"
        busyLabel="Making…"
        destructive
        onConfirm={regenerateToken}
      >
        <p>The current link stops working straight away. You will need to open the new link on the TV.</p>
      </ConfirmDialog>
    </div>
  )
}
