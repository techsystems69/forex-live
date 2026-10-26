'use client'

import { useState } from 'react'

export default function LogoutButton({ className = '' }: { className?: string }) {
  const [pending, setPending] = useState(false)

  async function handleLogout() {
    setPending(true)
    try {
      await fetch('/api/distributor/logout', { method: 'POST' })
    } finally {
      window.location.assign('/distributor')
    }
  }

  return (
    <button
      onClick={handleLogout}
      disabled={pending}
      className={`rounded-lg border-2 border-white/30 px-4 py-2.5 text-base font-bold text-white outline-none transition-colors hover:border-white hover:bg-white hover:text-board focus-visible:ring-4 focus-visible:ring-led/60 disabled:opacity-50 ${className}`}
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  )
}
