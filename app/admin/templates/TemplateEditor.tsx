'use client'

import { useState } from 'react'
import {
  ErrorNote,
  Field,
  Modal,
  Switch,
  btnPrimary,
  btnSecondary,
  btnSmall,
  inputCls,
  linkAction,
  linkDanger,
} from '@/components/ui'

export interface ColumnDef {
  key: string
  label: string
  color: string
  visible: boolean
  order: number
  is_builtin: boolean
}

export interface DisplayTemplate {
  id: string
  name: string
  is_default: boolean
  columns: ColumnDef[]
  created_at: string
}

interface Props {
  template: DisplayTemplate | null
  saving: boolean
  onSave: (id: string | null, name: string, columns: ColumnDef[]) => Promise<void>
  onClose: () => void
}

// Colours the TV can use for a column. Stored with the template, not part of the app's own palette.
const PRESET_COLORS = [
  '#16a34a', '#dc2626', '#7c3aed', '#ef6c21',
  '#2563eb', '#0891b2', '#ca8a04', '#db2777',
  '#0d9488', '#6366f1',
]

const DEFAULT_COLUMNS: ColumnDef[] = [
  { key: 'buy',      label: 'Buy',      color: '#16a34a', visible: true, order: 0, is_builtin: true },
  { key: 'sell',     label: 'Sell',     color: '#dc2626', visible: true, order: 1, is_builtin: true },
  { key: 'transfer', label: 'Transfer', color: '#7c3aed', visible: true, order: 2, is_builtin: true },
]

export default function TemplateEditor({ template, saving, onSave, onClose }: Props) {
  const [name, setName] = useState(template?.name ?? '')
  const [columns, setColumns] = useState<ColumnDef[]>(
    template ? [...template.columns].sort((a, b) => a.order - b.order) : [...DEFAULT_COLUMNS],
  )
  const [colorPickerFor, setColorPickerFor] = useState<string | null>(null)
  const [error, setError] = useState('')

  const patch = (key: string, change: Partial<ColumnDef>) =>
    setColumns((prev) => prev.map((c) => (c.key === key ? { ...c, ...change } : c)))

  function removeColumn(key: string) {
    setColumns((prev) => prev.filter((c) => c.key !== key).map((c, i) => ({ ...c, order: i })))
  }

  function addColumn() {
    const usedColors = columns.map((c) => c.color)
    const nextColor = PRESET_COLORS.find((c) => !usedColors.includes(c)) ?? PRESET_COLORS[0]
    const key = `custom_${Math.random().toString(36).slice(2, 10)}`
    setColumns((prev) => [
      ...prev,
      { key, label: 'Custom', color: nextColor, visible: true, order: prev.length, is_builtin: false },
    ])
  }

  function move(index: number, dir: -1 | 1) {
    const to = index + dir
    if (to < 0 || to >= columns.length) return
    const next = [...columns]
    ;[next[index], next[to]] = [next[to], next[index]]
    setColumns(next.map((c, i) => ({ ...c, order: i })))
  }

  async function handleSubmit() {
    if (!name.trim()) { setError('Give this layout a name.'); return }
    if (columns.filter((c) => c.visible).length === 0) { setError('Show at least one column.'); return }
    if (columns.some((c) => !c.label.trim())) { setError('Every column needs a name.'); return }
    setError('')
    await onSave(template?.id ?? null, name.trim(), columns)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={template ? 'Edit template' : 'New template'}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button type="button" onClick={handleSubmit} disabled={saving} className={btnPrimary}>
            {saving ? 'Saving…' : 'Save template'}
          </button>
        </>
      }
    >
      <div className="space-y-8">
        <Field label="Template name" hint="Example: Standard, Cash board, Full board.">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            className={inputCls}
          />
        </Field>

        <fieldset>
          <legend className="mb-1 w-full border-b-[3px] border-ink pb-2 text-2xl font-extrabold tracking-tight">Columns</legend>
          <p className="mb-4 mt-3 text-base text-ink/80">
            Choose which columns the TV shows, what they are called, and their order. The currency is always first.
          </p>

          <ol className="space-y-3">
            <li className="rounded-lg border-2 border-ink/15 bg-ink/5 px-4 py-3 text-base font-bold text-ink/75">
              Currency <span className="font-normal">(always shown)</span>
            </li>

            {columns.map((col, index) => (
              <li key={col.key} className="rounded-lg border-2 border-ink/30 bg-white p-4">
                <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                  <Field label="Column name" className="min-w-0 flex-1 basis-40">
                    <input
                      type="text"
                      value={col.label}
                      onChange={(e) => patch(col.key, { label: e.target.value })}
                      maxLength={30}
                      className={`${inputCls} h-11`}
                    />
                  </Field>
                  <Switch
                    checked={col.visible}
                    onChange={(v) => patch(col.key, { visible: v })}
                    label={`Show the ${col.label} column`}
                    onText="Shown"
                    offText="Hidden"
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setColorPickerFor(colorPickerFor === col.key ? null : col.key)}
                    aria-expanded={colorPickerFor === col.key}
                    className={`${linkAction} gap-2`}
                  >
                    <span aria-hidden="true" className="size-4 rounded-sm border border-ink/40" style={{ backgroundColor: col.color }} />
                    Colour
                  </button>
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${col.label} up`} className={linkAction}>
                    Move up
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === columns.length - 1}
                    aria-label={`Move ${col.label} down`}
                    className={linkAction}
                  >
                    Move down
                  </button>
                  {!col.is_builtin && (
                    <button type="button" onClick={() => removeColumn(col.key)} className={linkDanger}>
                      Remove column
                    </button>
                  )}
                </div>

                {colorPickerFor === col.key && (
                  <div role="group" aria-label={`Colour for ${col.label}`} className="mt-3 flex flex-wrap gap-2">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={c}
                        aria-pressed={col.color === c}
                        onClick={() => {
                          patch(col.key, { color: c })
                          setColorPickerFor(null)
                        }}
                        className={`size-10 rounded-lg border-2 outline-none focus-visible:ring-4 focus-visible:ring-led/60 ${
                          col.color === c ? 'border-ink ring-2 ring-ink ring-offset-2' : 'border-ink/30'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>

          <button type="button" onClick={addColumn} className={`${btnSmall} mt-4`}>
            + Add a column
          </button>
        </fieldset>

        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  )
}
