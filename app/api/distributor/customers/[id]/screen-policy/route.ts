import { NextRequest } from 'next/server'
import { isDistributorRequest } from '@/lib/distributor-auth'
import { createAdminClient } from '@/lib/supabase/admin'

/** Whether every screen of this customer needs a password before it shows anything. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isDistributorRequest(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = await request.json().catch(() => null)
  if (typeof body?.require_password !== 'boolean') return Response.json({ error: 'Invalid body' }, { status: 400 })

  const { error } = await createAdminClient()
    .from('customer_screen_policies')
    .upsert(
      { customer_id: id, require_password: body.require_password, updated_at: new Date().toISOString() },
      { onConflict: 'customer_id' },
    )
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
