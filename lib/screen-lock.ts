import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto'
import type { createAdminClient } from '@/lib/supabase/admin'

// Screen passwords are set by the distributor. Typing the password on a TV links that
// one TV to the screen: it gets a secret cookie, and any TV linked before stops working.

type Admin = ReturnType<typeof createAdminClient>

export const PASSWORD_MIN = 6
export const PASSWORD_MAX = 100

/** Browsers cap cookie life at 400 days. It is renewed on every TV poll. */
export const DEVICE_COOKIE_MAX_AGE = 400 * 24 * 60 * 60

export const deviceCookieName = (screenId: string) => `tv_device_${screenId}`

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const expected = Buffer.from(hash, 'hex')
  const actual = scryptSync(password, salt, 64)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

export function newDeviceSecret() {
  const secret = randomBytes(32).toString('hex')
  return { secret, hash: sha256(secret) }
}

/**
 * - `open`              no password on this screen, and none required
 * - `linked`            this is the TV that was unlocked with the password
 * - `locked`            a password must be typed on this TV
 * - `awaiting_password` the distributor requires a password but has not set one yet
 */
export type ScreenAccess = 'open' | 'linked' | 'locked' | 'awaiting_password'

/** Throws if the lock cannot be read, so an error never unlocks a screen. */
export async function checkScreenAccess(
  supabase: Admin,
  screen: { id: string; customer_id: string },
  deviceSecret: string | undefined,
): Promise<ScreenAccess> {
  const lock = await supabase.from('screen_locks').select('device_hash').eq('screen_id', screen.id).maybeSingle()
  if (lock.error) throw new Error(lock.error.message)

  if (lock.data) {
    return deviceSecret && lock.data.device_hash === sha256(deviceSecret) ? 'linked' : 'locked'
  }

  const policy = await supabase
    .from('customer_screen_policies')
    .select('require_password')
    .eq('customer_id', screen.customer_id)
    .maybeSingle()
  if (policy.error) throw new Error(policy.error.message)
  return policy.data?.require_password ? 'awaiting_password' : 'open'
}
