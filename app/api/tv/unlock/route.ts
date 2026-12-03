import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { PASSWORD_MAX, newDeviceSecret, verifyPassword } from '@/lib/screen-lock'
import { setDeviceCookie } from '@/lib/tv-cookie'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

// Links this TV to a screen. Only one TV can be linked: the newest one wins.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const token: unknown = body?.token
  const password: unknown = body?.password
  if (typeof token !== 'string' || typeof password !== 'string' || !password || password.length > PASSWORD_MAX) {
    return fail('Type the screen password.', 400)
  }

  const supabase = createAdminClient()
  const { data: screen } = await supabase
    .from('screens')
    .select('id')
    .eq('screen_token', token)
    .eq('is_active', true)
    .single()
  if (!screen) return fail('This screen link is not valid.', 404)

  const claim = await supabase.rpc('claim_unlock_attempt', { p_screen_id: screen.id })
  if (claim.error) return fail('Could not check the password. Try again.', 500)

  const { data: lock } = await supabase.from('screen_locks').select('password_hash').eq('screen_id', screen.id).maybeSingle()
  if (!lock) return fail('This screen has no password yet. Contact your provider.', 400)
  if (!claim.data) return fail('Too many wrong tries. Wait 5 minutes, then try again.', 429)
  if (!verifyPassword(password, lock.password_hash)) return fail('That password is not right.', 401)

  const device = newDeviceSecret()
  const { data: linked, error } = await supabase
    .from('screen_locks')
    .update({
      device_hash: device.hash,
      device_info: request.headers.get('user-agent')?.slice(0, 300) ?? null,
      linked_at: new Date().toISOString(),
      failed_attempts: 0,
      blocked_until: null,
    })
    .eq('screen_id', screen.id)
    .eq('password_hash', lock.password_hash) // not if the password changed in the meantime
    .select('screen_id')
  if (error || !linked?.length) return fail('Could not unlock this TV. Try again.', 500)

  const response = NextResponse.json({ ok: true })
  setDeviceCookie(request, response, screen.id, device.secret)
  return response
}
