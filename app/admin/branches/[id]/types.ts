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
  is_active: boolean
  created_at: string
  display_templates: { id: string; name: string } | null
}
