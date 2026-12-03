import { NextRequest } from 'next/server'
import { isDistributorRequest } from '@/lib/distributor-auth'
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword } from '@/lib/screen-lock'
import { createAdminClient } from '@/lib/supabase/admin'

type Params = { params: Promise<{ id: string }> }

const unauthorized = () => Response.json({ error: 'Unauthorized' }, { status: 401 })
const unlinked = { device_hash: null, device_info: null, linked_at: null, failed_attempts: 0, blocked_until: null }

/** Set or change a screen's password. Any linked TV has to be unlocked again. */
export async function PUT(request: NextRequest, { params }: Params) {
  if (!(await isDistributorRequest(request))) return unauthorized()
  const { id } = await params
  const body = await request.json().catch(() => null)
  const password: unknown = body?.password
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return Response.json({ error: `Use at least ${PASSWORD_MIN} characters` }, { status: 400 })
  }

  const supabase = createAdminClient()
  const { data: screen } = await supabase.from('screens').select('id').eq('id', id).single()
  if (!screen) return Response.json({ error: 'Screen not found' }, { status: 404 })

  const { error } = await supabase
    .from('screen_locks')
    .upsert({ screen_id: id, password_hash: hashPassword(password), ...unlinked, updated_at: new Date().toISOString() }, { onConflict: 'screen_id' })
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

/** Unlink the TV and clear any pause after wrong tries. The password stays. */
export async function PATCH(request: NextRequest, { params }: Params) {
  if (!(await isDistributorRequest(request))) return unauthorized()
  const { id } = await params
  const { error } = await createAdminClient().from('screen_locks').update(unlinked).eq('screen_id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

/** Remove the password altogether. */
export async function DELETE(request: NextRequest, { params }: Params) {
  if (!(await isDistributorRequest(request))) return unauthorized()
  const { id } = await params
  const { error } = await createAdminClient().from('screen_locks').delete().eq('screen_id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
