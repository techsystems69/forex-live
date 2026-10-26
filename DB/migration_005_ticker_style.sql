-- ================================================================
-- MIGRATION 005 — editable ticker style (color, font, size)
-- Safe to re-run (IF NOT EXISTS / OR REPLACE).
--
-- Adds per-message style to ticker_messages. NULL = use the TV default
-- (white text, Barlow Condensed, 100% size).
--   • text_color   '#rrggbb'
--   • font_family  barlow-condensed | barlow | roboto-mono | serif
--   • font_size    percent of the default size (50–300)
-- get_tv_data now returns ticker items as objects instead of strings.
-- ================================================================

alter table public.ticker_messages
  add column if not exists text_color  text,
  add column if not exists font_family text,
  add column if not exists font_size   int;

alter table public.ticker_messages
  drop constraint if exists ticker_messages_text_color_check,
  drop constraint if exists ticker_messages_font_family_check,
  drop constraint if exists ticker_messages_font_size_check;

alter table public.ticker_messages
  add constraint ticker_messages_text_color_check  check (text_color is null or text_color ~ '^#[0-9a-fA-F]{6}$'),
  add constraint ticker_messages_font_family_check check (font_family in ('barlow-condensed','barlow','roboto-mono','serif')),
  add constraint ticker_messages_font_size_check   check (font_size between 50 and 300);

create or replace function public.get_tv_data(p_branch_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_customer_id  uuid;
  v_layout       text;
  v_result       jsonb;
begin
  select customer_id, layout
  into   v_customer_id, v_layout
  from   public.branches
  where  id = p_branch_id and is_active = true;

  if v_customer_id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  if not exists (
    select 1 from public.customers
    where  id = v_customer_id
      and  is_active = true
      and  plan_expires_at > now()
  ) then
    return jsonb_build_object('status', 'expired');
  end if;

  select jsonb_build_object(
    'status',   'ok',
    'layout',   v_layout,
    'customer', (
      select jsonb_build_object(
        'name',           c.name,
        'business_name',  c.business_name,
        'logo_url',       c.logo_url,
        'primary_color',  c.primary_color,
        'base_currency',  c.base_currency
      )
      from public.customers c
      where c.id = v_customer_id
    ),
    'currencies', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'code',           cur.code,
          'name',           cur.name,
          'flag_path',      cur.flag_path,
          'decimal_places', coalesce(cc.decimal_places, cur.default_decimals),
          'buy',            coalesce(bro.buy,      r.buy,      0),
          'sell',           coalesce(bro.sell,     r.sell,     0),
          'transfer',       coalesce(bro.transfer, r.transfer, 0)
        )
        order by cc.display_order
      ), '[]'::jsonb)
      from       public.customer_currencies cc
      join       public.currencies cur on cur.id = cc.currency_id
      left join  public.rates r
                 on  r.customer_id = v_customer_id
                 and r.currency_id = cc.currency_id
      left join  public.branch_rate_overrides bro
                 on  bro.branch_id   = p_branch_id
                 and bro.currency_id = cc.currency_id
      where  cc.customer_id = v_customer_id
        and  cc.is_enabled  = true
    ),
    'ads', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id',               a.id,
          'file_url',         a.file_url,
          'file_type',        a.file_type,
          'duration_seconds', a.duration_seconds
        )
        order by a.display_order
      ), '[]'::jsonb)
      from public.ads a
      where  a.is_active   = true
        and  a.customer_id = v_customer_id
        and (a.branch_id is null or a.branch_id = p_branch_id)
    ),
    'ticker', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'message',     tm.message,
          'text_color',  tm.text_color,
          'font_family', tm.font_family,
          'font_size',   tm.font_size
        )
        order by tm.display_order
      ), '[]'::jsonb)
      from public.ticker_messages tm
      where  tm.is_active   = true
        and  tm.customer_id = v_customer_id
        and (tm.branch_id is null or tm.branch_id = p_branch_id)
    )
  )
  into v_result;

  return v_result;
end;
$$;

comment on function public.get_tv_data(uuid) is
  'Returns all TV dashboard data in one round-trip. Call via service role only.';
