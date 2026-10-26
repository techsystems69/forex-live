import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import * as XLSX from 'xlsx'

// Example workbook in the exact format the importer expects. Pre-filled with the
// customer's own enabled currencies (and their current rates) so it can be edited and re-uploaded as-is.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('users')
    .select('customer_id, role')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin') {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()
  const { data: ccRows } = await admin
    .from('customer_currencies')
    .select('currency_id, is_live, currencies(code)')
    .eq('customer_id', profile.customer_id)
    .eq('is_enabled', true)
    .order('display_order', { ascending: true })

  const ids = (ccRows ?? []).map((r) => r.currency_id)
  const { data: rateRows } = ids.length
    ? await admin
        .from('rates')
        .select('currency_id, buy, sell, transfer')
        .eq('customer_id', profile.customer_id)
        .in('currency_id', ids)
    : { data: [] }
  const rateMap = Object.fromEntries((rateRows ?? []).map((r) => [r.currency_id, r]))

  const header = ['Code', 'Buy', 'Sell', 'Transfer']
  const rows: (string | number)[][] = []
  for (const cc of ccRows ?? []) {
    if (cc.is_live) continue // live currencies are fed automatically; the importer rejects them
    const cur = cc.currencies as unknown as { code: string } | { code: string }[] | null
    const code = Array.isArray(cur) ? cur[0]?.code : cur?.code
    if (!code) continue
    const r = rateMap[cc.currency_id]
    rows.push([code, Number(r?.buy ?? 0), Number(r?.sell ?? 0), Number(r?.transfer ?? 0)])
  }
  if (rows.length === 0) {
    rows.push(['USD', 3.65, 3.68, 3.673], ['EUR', 4.01, 4.06, 4.048], ['GBP', 4.62, 4.68, 4.661])
  }

  const ratesSheet = XLSX.utils.aoa_to_sheet([header, ...rows])
  ratesSheet['!cols'] = [{ wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }]

  const help = XLSX.utils.aoa_to_sheet([
    ['How to use this file'],
    ['1. Keep the header row (Code, Buy, Sell, Transfer) on the first sheet, "Rates".'],
    ['2. Code is the 3-letter ISO currency code (e.g. USD). It must be enabled under Currencies on the Rates page.'],
    ['3. Buy, Sell and Transfer are plain numbers — no currency symbols or thousand separators.'],
    ['4. Currencies with Live rates turned on are skipped; turn Live off first to import them.'],
    ['5. Upload the file with "Import Rates from Excel" and review the preview before importing.'],
  ])
  help['!cols'] = [{ wch: 100 }]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ratesSheet, 'Rates')
  XLSX.utils.book_append_sheet(wb, help, 'Instructions')
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer

  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="rates-import-template.xlsx"',
    },
  })
}
