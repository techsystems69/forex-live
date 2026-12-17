export interface Template {
  id: string
  name: string
  is_default: boolean
}

export interface Screen {
  id: string
  name: string
  screen_token: string
  template_id: string | null
  orientation: string
  layout: string
  rates_per_page: number | null
  bg_color: string | null
  rate_motion: string
  scroll_speed: string
  ad_fit: string
  is_active: boolean
  created_at: string
  display_templates: { id: string; name: string } | null
}
