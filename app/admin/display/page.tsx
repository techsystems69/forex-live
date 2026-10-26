import { redirect } from 'next/navigation'

/** Old hub. Ads, Ticker and Templates now have their own pages. */
export default async function DisplayPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams
  redirect(tab === 'ticker' ? '/admin/ticker' : tab === 'templates' ? '/admin/templates' : '/admin/ads')
}
