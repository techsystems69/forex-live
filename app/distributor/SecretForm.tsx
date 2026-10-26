'use client'

import { useId, useRef, useState } from 'react'
import { ErrorNote, btnPrimary } from '@/components/ui'

export default function SecretForm() {
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`

  const [secret, setSecret] = useState('')
  const [visible, setVisible] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || !secret) return
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/distributor/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      })

      if (res.ok) {
        // Full navigation so the signed-in layout is always loaded fresh.
        window.location.assign('/distributor/customers')
        return
      }

      const body = await res.json().catch(() => ({}))
      setError(
        res.status === 401
          ? 'That secret is not right. Check it and try again.'
          : (body.error ?? 'Something went wrong. Please try again.'),
      )
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    }

    setLoading(false)
    inputRef.current?.select()
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor={id} className="block text-lg font-bold">
        Your secret
      </label>

      <div className="relative mt-2.5">
        <input
          ref={inputRef}
          id={id}
          type={visible ? 'text' : 'password'}
          value={secret}
          onChange={(e) => { setSecret(e.target.value); if (error) setError('') }}
          onKeyDown={(e) => setCapsLock(e.getModifierState('CapsLock'))}
          onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
          onBlur={() => setCapsLock(false)}
          autoFocus
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hintId}
          className={`h-14 w-full rounded-lg border-2 bg-white pl-4 pr-20 font-mono text-lg text-ink outline-none transition-colors placeholder:text-ink/45 focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-led/60 ${
            error ? 'border-bad' : 'border-ink/55'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? 'Hide secret' : 'Show secret'}
          className="absolute inset-y-0 right-0 rounded-r-lg px-4 text-base font-bold text-ink underline underline-offset-4 outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-led/60"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>

      <div className="mt-3 min-h-6 text-base">
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : (
          <p id={hintId} className={capsLock ? 'font-bold text-warn' : 'text-ink/75'}>
            {capsLock ? 'Caps Lock is on.' : 'Type it exactly as you were given it. Capital letters matter.'}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={loading || !secret}
        aria-busy={loading}
        className={`${btnPrimary} mt-6 h-14 w-full justify-between text-lg`}
      >
        <span>{loading ? 'Checking…' : 'Sign in'}</span>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" className="size-5" aria-hidden="true">
          <path d="M2 8h11M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </form>
  )
}
