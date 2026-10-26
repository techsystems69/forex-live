'use client'

import { useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ErrorNote, Field, Segmented, btnPrimary, inputCls } from '@/components/ui'

type Mode = 'signin' | 'license'

function friendlySignInError(message: string) {
  return /invalid login credentials/i.test(message)
    ? 'That email or password is not right. Check them and try again.'
    : 'We could not sign you in. Check your details and try again.'
}

export default function LoginForm({ errorParam }: { errorParam?: string }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [licenseKey, setLicenseKey] = useState('')
  const [error, setError] = useState(errorParam ?? '')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    setNotice('')
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) {
        setError(friendlySignInError(signInError.message))
        return
      }

      const { data: profile } = await supabase.from('users').select('role').eq('id', data.user.id).single()

      // Full page load so the right panel (and its sidebar) is always fresh.
      if (profile?.role === 'admin') window.location.assign('/admin/rates')
      else if (profile?.role === 'branch_user') window.location.assign('/branch/rates')
      else setError('Your account is not set up yet. Contact your provider.')
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLicenseKey(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/redeem-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: licenseKey, email, password, full_name: fullName }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setError(body.error ?? 'That license key could not be used. Check it and try again.')
        return
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) {
        setMode('signin')
        setNotice('Your account is ready. Sign in with the email and password you just chose.')
        return
      }

      window.location.assign('/admin/rates')
    } catch {
      setError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={mode === 'signin' ? handleSignIn : handleLicenseKey}
      className="space-y-6"
      aria-label={mode === 'signin' ? 'Sign in' : 'Use a license key'}
    >
      <Segmented
        label="How do you want to sign in?"
        value={mode}
        onChange={switchMode}
        options={[
          { value: 'signin', label: 'Sign in' },
          { value: 'license', label: 'I have a license key' },
        ]}
      />

      {notice && (
        <p role="status" className="rounded-lg border-2 border-ok bg-ok/10 px-4 py-3 text-base font-semibold text-ok">
          {notice}
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}

      {mode === 'license' && (
        <>
          <Field label="Your license key" hint="Your provider gave you this. It can only be used once.">
            <input
              type="text"
              required
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className={`${inputCls} font-mono`}
            />
          </Field>
          <Field label="Your name">
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              className={inputCls}
            />
          </Field>
        </>
      )}

      <Field label="Email">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="you@example.com"
          className={inputCls}
        />
      </Field>

      <Field
        label={mode === 'signin' ? 'Password' : 'Choose a password'}
        hint={mode === 'license' ? 'At least 8 characters.' : undefined}
      >
        <input
          type="password"
          required
          minLength={mode === 'license' ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          className={inputCls}
        />
      </Field>

      <button type="submit" disabled={loading} aria-busy={loading} className={`${btnPrimary} h-14 w-full text-lg`}>
        {mode === 'signin'
          ? loading ? 'Signing in…' : 'Sign in'
          : loading ? 'Creating your account…' : 'Create my account'}
      </button>
    </form>
  )
}
