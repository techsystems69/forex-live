import type { ReactNode } from 'react'

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border-2 border-bad bg-bad/10 px-4 py-3 text-base font-semibold text-bad">
      {children}
    </p>
  )
}
