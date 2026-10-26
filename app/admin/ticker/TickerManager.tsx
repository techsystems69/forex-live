'use client'

import { useState } from 'react'
import { SaveBar } from '@/components/rates/save-bar'
import {
  TICKER_DEFAULT_COLOR,
  TICKER_FONTS,
  TICKER_SIZES,
  tickerFontCss,
  type TickerStyle,
} from '@/lib/ticker-style'
import { useUnsavedGuard } from '@/components/rates/use-unsaved-guard'
import {
  ConfirmDialog,
  Empty,
  ErrorNote,
  Field,
  Switch,
  btnPrimary,
  btnSecondary,
  inputCls,
  linkAction,
  linkDanger,
  useToast,
} from '@/components/ui'

interface TickerMessage {
  id: string
  message: string
  display_order: number
  is_active: boolean
  branch_id: string | null
  text_color: string | null
  font_family: string | null
  font_size: number | null
}

interface Props {
  initialMessages: TickerMessage[]
}

const ids = (list: TickerMessage[]) => list.map((m) => m.id).join(',')

const NO_STYLE: TickerStyle = { text_color: null, font_family: null, font_size: null }

/** How a message looks on the TV: dark strip, chosen color/font/size. */
function previewStyle(style: TickerStyle): React.CSSProperties {
  return {
    color: style.text_color ?? TICKER_DEFAULT_COLOR,
    fontFamily: tickerFontCss(style.font_family),
    fontSize: `${(style.font_size ?? 100) / 100 * 1.25}rem`,
    fontWeight: 700,
    letterSpacing: '0.05em',
  }
}

function StyleFields({
  value,
  onChange,
  text,
}: {
  value: TickerStyle
  onChange: (next: TickerStyle) => void
  text: string
}) {
  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <Field label="Text color">
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={value.text_color ?? TICKER_DEFAULT_COLOR}
              onChange={(e) => onChange({ ...value, text_color: e.target.value })}
              className="h-12 w-16 cursor-pointer rounded-lg border-2 border-ink/55 bg-white p-1"
            />
            {value.text_color && (
              <button type="button" onClick={() => onChange({ ...value, text_color: null })} className={linkAction}>
                Reset
              </button>
            )}
          </span>
        </Field>
        <Field label="Font">
          <select
            value={value.font_family ?? ''}
            onChange={(e) => onChange({ ...value, font_family: e.target.value || null })}
            className={`${inputCls} w-auto min-w-44`}
          >
            <option value="">Condensed (default)</option>
            {TICKER_FONTS.filter((f) => f.key !== 'barlow-condensed').map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Text size">
          <select
            value={value.font_size ?? ''}
            onChange={(e) => onChange({ ...value, font_size: e.target.value ? Number(e.target.value) : null })}
            className={`${inputCls} w-auto min-w-44`}
          >
            <option value="">Normal (default)</option>
            {TICKER_SIZES.filter((z) => z.value !== 100).map((z) => (
              <option key={z.value} value={z.value}>
                {z.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="overflow-hidden whitespace-nowrap rounded-lg bg-ink px-4 py-3" aria-label="Preview of how this looks on the TV">
        <span style={previewStyle(value)}>{text.trim() || 'Preview of your message'}</span>
      </div>
    </div>
  )
}

export default function TickerManager({ initialMessages }: Props) {
  const { toast } = useToast()
  const [messages, setMessages] = useState<TickerMessage[]>(initialMessages)
  const [savedOrder, setSavedOrder] = useState(() => ids(initialMessages))
  const [newText, setNewText] = useState('')
  const [newStyle, setNewStyle] = useState<TickerStyle>(NO_STYLE)
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [editStyle, setEditStyle] = useState<TickerStyle>(NO_STYLE)
  const [deleting, setDeleting] = useState<TickerMessage | null>(null)

  const orderChanged = ids(messages) !== savedOrder
  const guard = useUnsavedGuard(orderChanged)

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!newText.trim()) return
    setAdding(true)
    setError('')
    try {
      const res = await fetch('/api/ticker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: newText, ...newStyle }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'The message was not added. Try again.')
        return
      }
      setMessages((prev) => [...prev, data])
      setSavedOrder((prev) => (prev ? `${prev},${data.id}` : data.id))
      setNewText('')
      setNewStyle(NO_STYLE)
      toast('Message added')
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setAdding(false)
    }
  }

  async function deleteMessage(msg: TickerMessage) {
    const res = await fetch(`/api/ticker?id=${msg.id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('The message was not deleted. Try again.')
    setMessages((prev) => prev.filter((m) => m.id !== msg.id))
    setSavedOrder((prev) => prev.split(',').filter((i) => i && i !== msg.id).join(','))
    toast('Message deleted')
  }

  async function toggleActive(id: string, current: boolean) {
    const res = await fetch('/api/ticker', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ id, is_active: !current }]),
    })
    if (res.ok) {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, is_active: !current } : m)))
    } else {
      toast('That change was not saved. Try again.', 'error')
    }
  }

  function move(index: number, dir: -1 | 1) {
    const to = index + dir
    if (to < 0 || to >= messages.length) return
    const next = [...messages]
    ;[next[index], next[to]] = [next[to], next[index]]
    setMessages(next.map((m, i) => ({ ...m, display_order: i + 1 })))
  }

  async function saveOrder() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/ticker', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages.map((m) => ({ id: m.id, display_order: m.display_order }))),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error ?? 'The order was not saved. Try again.')
        return
      }
      setSavedOrder(ids(messages))
      toast('Order saved')
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  function discardOrder() {
    const byId = new Map(messages.map((m) => [m.id, m]))
    const original = savedOrder.split(',').map((id) => byId.get(id)).filter((m): m is TickerMessage => !!m)
    setMessages(original.map((m, i) => ({ ...m, display_order: i + 1 })))
    setError('')
  }

  async function saveEdit(id: string) {
    if (!editText.trim()) return
    const res = await fetch('/api/ticker', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ id, message: editText, ...editStyle }]),
    })
    if (res.ok) {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, message: editText, ...editStyle } : m)))
      setEditingId(null)
      toast('Message updated')
    } else {
      toast('The message was not changed. Try again.', 'error')
    }
  }

  return (
    <div>
      <form onSubmit={handleAdd} className="mb-10 rounded-xl border-2 border-ink bg-white p-6">
        <h2 className="mb-4 text-2xl font-extrabold tracking-tight">Add a message</h2>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Message" hint="Up to 200 characters. It scrolls along the bottom of your TV screens." className="min-w-0 flex-1 basis-72">
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Example: Rates are updated every 15 minutes"
              maxLength={200}
              className={inputCls}
            />
          </Field>
          <button type="submit" disabled={adding || !newText.trim()} className={`${btnPrimary} mb-9`}>
            {adding ? 'Adding…' : 'Add message'}
          </button>
        </div>
        <StyleFields value={newStyle} onChange={setNewStyle} text={newText} />
        {!orderChanged && error && (
          <div className="mt-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </form>

      {messages.length === 0 ? (
        <Empty title="You have no scrolling messages yet">Add one above and it will show at the bottom of your TV screens.</Empty>
      ) : (
        <ol className="border-t-[3px] border-ink">
          {messages.map((msg, index) => (
            <li
              key={msg.id}
              className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b-2 border-ink/10 py-5"
            >
              <span className="w-8 text-2xl font-extrabold tabular-nums text-ink/75" aria-label={`Message ${index + 1}`}>
                {index + 1}
              </span>

              <div className="min-w-0 flex-1 basis-64">
                {editingId === msg.id ? (
                  <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label="Message text"
                      value={editText}
                      maxLength={200}
                      onChange={(e) => setEditText(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit(msg.id)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      className={`${inputCls} min-w-0 flex-1 basis-56`}
                    />
                    <button type="button" onClick={() => saveEdit(msg.id)} disabled={!editText.trim()} className={btnPrimary}>
                      Save
                    </button>
                    <button type="button" onClick={() => setEditingId(null)} className={btnSecondary}>
                      Cancel
                    </button>
                  </div>
                  <StyleFields value={editStyle} onChange={setEditStyle} text={editText} />
                  </div>
                ) : (
                  <p
                    className={`break-words rounded-lg bg-ink px-3 py-2 ${msg.is_active ? '' : 'opacity-50'}`}
                    style={previewStyle(msg)}
                  >
                    {msg.message}
                  </p>
                )}
              </div>

              {editingId !== msg.id && (
                <div className="flex flex-wrap items-center gap-2">
                  <Switch
                    checked={msg.is_active}
                    onChange={() => toggleActive(msg.id, msg.is_active)}
                    label={`Show “${msg.message}” on TV`}
                    onText="Shown"
                    offText="Hidden"
                  />
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move message ${index + 1} up`} className={linkAction}>
                    Move up
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === messages.length - 1}
                    aria-label={`Move message ${index + 1} down`}
                    className={linkAction}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(msg.id)
                      setEditText(msg.message)
                      setEditStyle({ text_color: msg.text_color, font_family: msg.font_family, font_size: msg.font_size })
                    }}
                    className={linkAction}
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => setDeleting(msg)} className={linkDanger}>
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <SaveBar
        count={orderChanged ? 1 : 0}
        saving={saving}
        onSave={saveOrder}
        onDiscard={discardOrder}
        saveLabel="Save order"
        summary="The order of your messages has changed and is not saved"
        error={orderChanged ? error : ''}
      />

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this message?"
        confirmLabel="Delete message"
        busyLabel="Deleting…"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteMessage(deleting)
        }}
      >
        <p className="break-words font-bold">“{deleting?.message}”</p>
        <p>It will stop showing on your TV screens. This cannot be undone.</p>
      </ConfirmDialog>
      {guard}
    </div>
  )
}
