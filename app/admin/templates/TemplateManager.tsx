'use client'

import { useRef, useState } from 'react'
import TemplateEditor, { type ColumnDef, type DisplayTemplate } from './TemplateEditor'
import {
  ConfirmDialog,
  Empty,
  ErrorNote,
  Modal,
  StatusDot,
  btnPrimary,
  btnSecondary,
  btnSmall,
  linkAction,
  linkDanger,
  monoNum,
  plural,
  tableCls,
  tdCls,
  thCls,
  trCls,
  useToast,
} from '@/components/ui'

interface ImportPreviewRow {
  row_index: number
  code: string
  currency_id: string | null
  values: Record<string, number>
  error?: string
}

interface ImportState {
  template: DisplayTemplate
  preview: ImportPreviewRow[] | null
  previewColumns: { key: string; label: string }[]
  validCount: number
  loading: boolean
  importing: boolean
  done: number | null
  error: string
}

interface Props {
  initialTemplates: DisplayTemplate[]
}

export default function TemplateManager({ initialTemplates }: Props) {
  const { toast } = useToast()
  const [templates, setTemplates] = useState<DisplayTemplate[]>(initialTemplates)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<DisplayTemplate | null>(null)
  const [editorSaving, setEditorSaving] = useState(false)
  const [importState, setImportState] = useState<ImportState | null>(null)
  const [settingDefault, setSettingDefault] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<DisplayTemplate | null>(null)
  const [actionError, setActionError] = useState<Record<string, string>>({})
  const importFileRef = useRef<HTMLInputElement>(null)

  function openEditor(template: DisplayTemplate | null) {
    setEditingTemplate(template)
    setEditorOpen(true)
  }

  function closeEditor() {
    setEditorOpen(false)
    setEditingTemplate(null)
  }

  async function handleSaveTemplate(id: string | null, name: string, columns: ColumnDef[]) {
    setEditorSaving(true)
    try {
      const res = await fetch(id ? `/api/templates/${id}` : '/api/templates', {
        method: id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, columns }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast(data.error ?? 'The template was not saved. Try again.', 'error')
        return
      }
      setTemplates((prev) => (id ? prev.map((t) => (t.id === id ? data : t)) : [...prev, data]))
      closeEditor()
      toast('Template saved')
    } catch {
      toast('Could not reach the server. Check your internet connection and try again.', 'error')
    } finally {
      setEditorSaving(false)
    }
  }

  async function handleSetDefault(templateId: string) {
    setSettingDefault(templateId)
    setActionError((prev) => ({ ...prev, [templateId]: '' }))
    try {
      const res = await fetch(`/api/templates/${templateId}/set-default`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionError((prev) => ({ ...prev, [templateId]: data.error ?? 'That did not work. Try again.' }))
        return
      }
      setTemplates((prev) => prev.map((t) => ({ ...t, is_default: t.id === templateId })))
      toast('Default template updated')
    } finally {
      setSettingDefault(null)
    }
  }

  async function handleDelete(template: DisplayTemplate) {
    const res = await fetch(`/api/templates/${template.id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error ?? 'The template was not deleted. Try again.')
    setTemplates((prev) => prev.filter((t) => t.id !== template.id))
    toast('Template deleted')
  }

  async function handleDuplicate(template: DisplayTemplate) {
    const res = await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `${template.name} (copy)`, columns: template.columns }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast(data.error ?? 'The template was not copied. Try again.', 'error')
      return
    }
    setTemplates((prev) => [...prev, data])
    toast('Template copied')
  }

  function handleDownloadExcel(template: DisplayTemplate) {
    window.location.href = `/api/templates/${template.id}/excel`
  }

  function openImport(template: DisplayTemplate) {
    setImportState({
      template,
      preview: null,
      previewColumns: [],
      validCount: 0,
      loading: false,
      importing: false,
      done: null,
      error: '',
    })
  }

  async function handleImportFile(file: File) {
    if (!importState) return
    setImportState((s) => (s ? { ...s, loading: true, error: '', preview: null, done: null } : s))
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(`/api/templates/${importState.template.id}/excel`, { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setImportState((s) => (s ? { ...s, error: data.error ?? 'We could not read that file. Download the example and try again.' } : s))
        return
      }
      setImportState((s) =>
        s ? { ...s, preview: data.preview, previewColumns: data.columns ?? [], validCount: data.valid_count } : s,
      )
    } catch {
      setImportState((s) => (s ? { ...s, error: 'Could not reach the server. Check your internet connection and try again.' } : s))
    } finally {
      setImportState((s) => (s ? { ...s, loading: false } : s))
    }
  }

  async function handleCommitImport() {
    if (!importState?.preview) return
    const validRows = importState.preview.filter((r) => !r.error)
    setImportState((s) => (s ? { ...s, importing: true, error: '' } : s))
    try {
      const res = await fetch(`/api/templates/${importState.template.id}/excel?action=commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: validRows }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setImportState((s) => (s ? { ...s, error: data.error ?? 'The rates were not imported. Try again.' } : s))
        return
      }
      setImportState((s) => (s ? { ...s, done: data.imported, preview: null } : s))
      if (importFileRef.current) importFileRef.current.value = ''
    } catch {
      setImportState((s) => (s ? { ...s, error: 'Could not reach the server. Check your internet connection and try again.' } : s))
    } finally {
      setImportState((s) => (s ? { ...s, importing: false } : s))
    }
  }

  const visibleColumns = (t: DisplayTemplate) => t.columns.filter((c) => c.visible).sort((a, b) => a.order - b.order)
  const hiddenCount = (t: DisplayTemplate) => t.columns.filter((c) => !c.visible).length

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg text-ink/80">{plural(templates.length, 'template')}</p>
        <button type="button" onClick={() => openEditor(null)} className={btnPrimary}>
          + New template
        </button>
      </div>

      {templates.length === 0 ? (
        <Empty title="You have no templates yet">Create one to choose which columns your TV screens show.</Empty>
      ) : (
        <ul className="grid gap-4">
          {templates.map((template) => (
            <li key={template.id} className="rounded-xl border-2 border-ink bg-white p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-2xl font-extrabold tracking-tight">{template.name}</h3>
                {template.is_default && <StatusDot tone="ok">Default</StatusDot>}
              </div>

              <p className="mt-4 text-base text-ink/80">
                <span className="font-bold">TV shows:</span> Currency
                {visibleColumns(template).map((col) => (
                  <span key={col.key} className="whitespace-nowrap">
                    <span aria-hidden="true">, </span>
                    <span
                      aria-hidden="true"
                      className="mx-1 inline-block size-3 rounded-sm align-baseline"
                      style={{ backgroundColor: col.color }}
                    />
                    {col.label}
                  </span>
                ))}
                {hiddenCount(template) > 0 && <span className="text-sm text-ink/75"> ({hiddenCount(template)} hidden)</span>}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t-2 border-ink/10 pt-5">
                {!template.is_default && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(template.id)}
                    disabled={settingDefault === template.id}
                    className={btnSmall}
                  >
                    {settingDefault === template.id ? 'Setting…' : 'Make default'}
                  </button>
                )}
                <button type="button" onClick={() => openEditor(template)} className={linkAction}>
                  Edit
                </button>
                <button type="button" onClick={() => handleDuplicate(template)} className={linkAction}>
                  Copy
                </button>
                <button type="button" onClick={() => handleDownloadExcel(template)} className={linkAction}>
                  Download Excel file
                </button>
                <button type="button" onClick={() => openImport(template)} className={linkAction}>
                  Import rates
                </button>
                {!template.is_default && (
                  <button type="button" onClick={() => setConfirmDelete(template)} className={`${linkDanger} sm:ml-auto`}>
                    Delete
                  </button>
                )}
              </div>
              {actionError[template.id] && (
                <div className="mt-4">
                  <ErrorNote>{actionError[template.id]}</ErrorNote>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editorOpen && (
        <TemplateEditor template={editingTemplate} saving={editorSaving} onSave={handleSaveTemplate} onClose={closeEditor} />
      )}

      <Modal
        open={importState !== null}
        onClose={() => setImportState(null)}
        title={`Import rates: ${importState?.template.name ?? ''}`}
        wide
        footer={
          importState?.preview ? (
            <>
              <button type="button" onClick={() => setImportState((s) => (s ? { ...s, preview: null } : s))} className={btnSecondary}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCommitImport}
                disabled={importState.importing || importState.validCount === 0}
                className={btnPrimary}
              >
                {importState.importing ? 'Updating…' : `Update ${plural(importState.validCount, 'rate')}`}
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setImportState(null)} className={btnSecondary}>
              Close
            </button>
          )
        }
      >
        {importState && (
          <div className="space-y-5">
            <p className="text-base text-ink/80">
              Use an Excel file in the same shape as this template’s example.{' '}
              <button
                type="button"
                onClick={() => handleDownloadExcel(importState.template)}
                className="font-bold underline decoration-2 underline-offset-4 hover:decoration-led"
              >
                Download the example
              </button>
              , fill it in, then choose it here.
            </p>

            <div>
              <input
                ref={importFileRef}
                id="template-import-file"
                type="file"
                accept=".xlsx,.xls"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleImportFile(f)
                }}
              />
              <label
                htmlFor="template-import-file"
                className={`${btnPrimary} cursor-pointer has-[:focus-visible]:ring-4 ${importState.loading ? 'pointer-events-none opacity-45' : ''}`}
              >
                {importState.loading ? 'Reading your file…' : importState.preview ? 'Choose a different file' : 'Choose file'}
              </label>
            </div>

            {importState.error && <ErrorNote>{importState.error}</ErrorNote>}

            {importState.done !== null && !importState.preview && (
              <p role="status" className="rounded-lg border-2 border-ok bg-ok/10 px-4 py-3 text-base font-semibold text-ok">
                {plural(importState.done, 'rate')} updated. TV screens update within 30 seconds.
              </p>
            )}

            {importState.preview && (
              <div aria-live="polite">
                <p className="mb-3 text-lg font-bold">
                  {plural(importState.validCount, 'rate')} will be updated
                  {importState.preview.length - importState.validCount > 0 && (
                    <span className="font-normal text-ink/80"> · {importState.preview.length - importState.validCount} skipped</span>
                  )}
                </p>
                <div className="overflow-x-auto">
                  <table className={`${tableCls} min-w-[480px]`}>
                    <thead>
                      <tr className="border-b-2 border-ink/15">
                        <th className={`${thCls} text-left`}>Row</th>
                        <th className={`${thCls} text-left`}>Currency</th>
                        {importState.previewColumns.map((col) => (
                          <th key={col.key} className={`${thCls} text-left`}>{col.label}</th>
                        ))}
                        <th className={`${thCls} text-left`}>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importState.preview.map((row) => (
                        <tr key={row.row_index} className={trCls}>
                          <td className={`${tdCls} ${monoNum}`}>{row.row_index}</td>
                          <td className={`${tdCls} font-mono text-lg font-bold`}>{row.code}</td>
                          {importState.previewColumns.map((col) => (
                            <td key={col.key} className={`${tdCls} ${monoNum}`}>{row.values[col.key] ?? 0}</td>
                          ))}
                          <td className={tdCls}>
                            {row.error ? (
                              <span className="font-bold text-bad">Skipped: {row.error}</span>
                            ) : (
                              <StatusDot tone="ok">Will update</StatusDot>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title={`Delete “${confirmDelete?.name}”?`}
        confirmLabel="Delete template"
        busyLabel="Deleting…"
        destructive
        onConfirm={async () => {
          if (confirmDelete) await handleDelete(confirmDelete)
        }}
      >
        <p>Screens that use it will no longer use this template. This cannot be undone.</p>
      </ConfirmDialog>
    </>
  )
}
