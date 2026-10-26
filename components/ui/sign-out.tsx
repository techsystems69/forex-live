'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function SignOutButton({ className = '' }: { className?: string }) {
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    try {
      await createClient().auth.signOut()
    } finally {
      // Full page load so the next screen never reuses the signed-in layout.
      window.location.assign('/')
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={`rounded-lg border-2 border-white/30 px-4 py-2.5 text-base font-bold text-white outline-none transition-colors hover:border-white hover:bg-white hover:text-board focus-visible:ring-4 focus-visible:ring-led/60 disabled:opacity-50 ${className}`}
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  )
}
