import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Distributor · Forex Live',
  robots: { index: false },
}

// The sign-in page lives here. The signed-in panel has its own layout in (panel)/.
export default function DistributorLayout({ children }: { children: React.ReactNode }) {
  return children
}
