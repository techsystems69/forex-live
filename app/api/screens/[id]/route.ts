import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Database } from '@/types/database.types'
import { SCROLL_SPEEDS, isAdFit, isHexColor } from '@/lib/tv-theme'

type ScreenUpdate = Database['public']['Tables']['screens']['Update']

async function getAuthedAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase
    .from('users')
    .select('id, customer_id, role')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin') return null
  return { user_id: profile.id, customer_id: profile.customer_id }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthedAdmin()
  if (!auth) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const supabase = createAdminClient()

  const { data: existing } = await supabase
    .from('screens')
    .select('id')
    .eq('id', id)
    .eq('customer_id', auth.customer_id)
    .single()

  if (!existing) return Response.json({ error: 'Screen not found' }, { status: 404 })

  const body = await request.json().catch(() => null)
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 })

  const updates: ScreenUpdate = {}
  if (body.name !== undefined) {
    if (!body.name?.trim()) return Response.json({ error: 'Name cannot be empty' }, { status: 400 })
    updates.name = body.name.trim()
  }
  if ('template_id' in body) updates.template_id = body.template_id || null
  if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active)
  if (body.orientation !== undefined) {
    if (!['landscape', 'portrait'].includes(body.orientation)) {
      return Response.json({ error: 'Invalid orientation' }, { status: 400 })
    }
    updates.orientation = body.orientation
  }
  if (body.layout !== undefined) {
    const VALID_LAYOUTS = ['split-standard', 'rates-full', 'ads-full', 'portrait', 'rates-wide']
    if (!VALID_LAYOUTS.includes(body.layout)) {
      return Response.json({ error: 'Invalid layout' }, { status: 400 })
    }
    updates.layout = body.layout
  }
  if ('rates_per_page' in body) {
    const rpp = body.rates_per_page
    if (rpp !== null && (typeof rpp !== 'number' || !Number.isInteger(rpp) || rpp < 5 || rpp > 30)) {
      return Response.json({ error: 'rates_per_page must be an integer between 5 and 30, or null' }, { status: 400 })
    }
    ;(updates as Record<string, unknown>).rates_per_page = rpp ?? null
  }

  if ('bg_color' in body) {
    if (body.bg_color !== null && !isHexColor(body.bg_color)) {
      return Response.json({ error: 'Invalid colour' }, { status: 400 })
    }
    updates.bg_color = body.bg_color
  }
  if (body.rate_motion !== undefined) {
    if (!['pages', 'scroll'].includes(body.rate_motion)) return Response.json({ error: 'Invalid rate movement' }, { status: 400 })
    updates.rate_motion = body.rate_motion
  }
  if (body.scroll_speed !== undefined) {
    if (!Object.keys(SCROLL_SPEEDS).includes(body.scroll_speed)) return Response.json({ error: 'Invalid speed' }, { status: 400 })
    updates.scroll_speed = body.scroll_speed
  }
  if (body.ad_fit !== undefined) {
    if (!isAdFit(body.ad_fit)) return Response.json({ error: 'Invalid ad fit' }, { status: 400 })
    updates.ad_fit = body.ad_fit
  }

  if (Object.keys(updates).length === 0) return Response.json({ error: 'Nothing to update' }, { status: 400 })

  const { data, error } = await supabase
    .from('screens')
    .update(updates)
    .eq('id', id)
    .select('id, name, screen_token, template_id, orientation, layout, rates_per_page, bg_color, rate_motion, scroll_speed, ad_fit, is_active, display_templates(id, name)')
    .single()

  if (error) {
    if (error.message?.includes('Screen limit reached')) {
      return Response.json({ error: error.message }, { status: 403 })
    }
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data)
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthedAdmin()
  if (!auth) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const supabase = createAdminClient()

  const { data: existing } = await supabase
    .from('screens')
    .select('id, branch_id')
    .eq('id', id)
    .eq('customer_id', auth.customer_id)
    .single()

  if (!existing) return Response.json({ error: 'Screen not found' }, { status: 404 })

  const { count } = await supabase
    .from('screens')
    .select('id', { count: 'exact', head: true })
    .eq('branch_id', existing.branch_id)

  if ((count ?? 0) <= 1) {
    return Response.json({ error: 'Cannot delete the only screen on a branch' }, { status: 400 })
  }

  const { error } = await supabase.from('screens').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })

  return Response.json({ ok: true })
}
