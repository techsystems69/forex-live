-- ================================================================
-- MIGRATION 006 — branch-wise currencies, TV themes and scrolling,
--                 rate up/down arrows, screen passwords
-- Run AFTER migration_005, and BEFORE deploying the matching app code.
-- Safe to re-run (IF NOT EXISTS / OR REPLACE).
--
-- Adds:
--   • branch_currencies             a branch's own currency list (optional)
--   • screens.bg_color              TV background colour (NULL = default cream)
--   • screens.rate_motion           'pages' | 'scroll'
--   • screens.scroll_speed          'slow' | 'normal' | 'fast'
--   • rates / branch_rate_overrides prev_buy, prev_sell, prev_transfer
--   • screen_locks                  per-screen password and linked TV
--   • customer_screen_policies      "every screen needs a password"
--   • claim_unlock_attempt()        limits password guessing
--   • get_tv_data()                 honours branch lists, returns previous rates
--
-- The new tables have row level security ON with no policies, so only the
-- server (service role) can read or write them.
-- ================================================================

-- ── branch currency lists ─────────────────────────────────────────
-- A branch with no rows here follows the customer's main list.
-- A branch with any rows here uses these rows instead.
create table if not exists public.branch_currencies (
  branch_id      uuid        not null references public.branches(id)   on delete cascade,
  currency_id    uuid        not null references public.currencies(id) on delete cascade,
  is_enabled     boolean     not null default true,
  display_order  int         not null default 0,
  decimal_places int,
  updated_at     timestamptz not null default now(),
  primary key (branch_id, currency_id)
);
alter table public.branch_currencies enable row level security;
revoke all on public.branch_currencies from anon, authenticated;

-- ── TV look ───────────────────────────────────────────────────────
alter table public.screens
  add column if not exists bg_color     text,
  add column if not exists rate_motion  text not null default 'pages',
  add column if not exists scroll_speed text not null default 'normal';

alter table public.screens
  drop constraint if exists screens_bg_color_check,
  drop constraint if exists screens_rate_motion_check,
  drop constraint if exists screens_scroll_speed_check;

alter table public.screens
  add constraint screens_bg_color_check     check (bg_color is null or bg_color ~ '^#[0-9a-fA-F]{6}$'),
  add constraint screens_rate_motion_check  check (rate_motion in ('pages', 'scroll')),
  add constraint screens_scroll_speed_check check (scroll_speed in ('slow', 'normal', 'fast'));

-- ── previous rates (for the up / down arrows on the TV) ───────────
alter table public.rates
  add column if not exists prev_buy      numeric(14,4),
  add column if not exists prev_sell     numeric(14,4),
  add column if not exists prev_transfer numeric(14,4);

alter table public.branch_rate_overrides
  add column if not exists prev_buy      numeric(14,4),
  add column if not exists prev_sell     numeric(14,4),
  add column if not exists prev_transfer numeric(14,4);

-- On update: remember the old value of each rate that actually changed.
create or replace function public.keep_previous_rates()
returns trigger language plpgsql as $$
begin
  new.prev_buy      := case when new.buy      is distinct from old.buy      then old.buy      else old.prev_buy      end;
  new.prev_sell     := case when new.sell     is distinct from old.sell     then old.sell     else old.prev_sell     end;
  new.prev_transfer := case when new.transfer is distinct from old.transfer then old.transfer else old.prev_transfer end;
  return new;
end;
$$;

-- A branch's first own rate is compared with the main rate it replaces.
create or replace function public.seed_previous_branch_rates()
returns trigger language plpgsql as $$
declare
  m public.rates%rowtype;
begin
  select r.* into m
  from   public.rates r
  join   public.branches b on b.customer_id = r.customer_id
  where  b.id = new.branch_id and r.currency_id = new.currency_id;

  if found then
    new.prev_buy      := case when new.buy      is distinct from m.buy      then m.buy      else m.prev_buy      end;
    new.prev_sell     := case when new.sell     is distinct from m.sell     then m.sell     else m.prev_sell     end;
    new.prev_transfer := case when new.transfer is distinct from m.transfer then m.transfer else m.prev_transfer end;
  end if;
  return new;
end;
$$;

create or replace trigger tg_rates_previous
  before update on public.rates
  for each row execute function public.keep_previous_rates();

create or replace trigger tg_bro_previous
  before update on public.branch_rate_overrides
  for each row execute function public.keep_previous_rates();

create or replace trigger tg_bro_previous_seed
  before insert on public.branch_rate_overrides
  for each row execute function public.seed_previous_branch_rates();

-- ── screen passwords (set by the distributor only) ────────────────
-- device_hash identifies the one TV that has been unlocked with the password.
create table if not exists public.screen_locks (
  screen_id       uuid        primary key references public.screens(id) on delete cascade,
  password_hash   text        not null,
  device_hash     text,
  device_info     text,
  linked_at       timestamptz,
  failed_attempts int         not null default 0,
  blocked_until   timestamptz,
  updated_at      timestamptz not null default now()
);
alter table public.screen_locks enable row level security;
revoke all on public.screen_locks from anon, authenticated;

-- require_password = true: a screen with no password yet shows nothing.
create table if not exists public.customer_screen_policies (
  customer_id      uuid        primary key references public.customers(id) on delete cascade,
  require_password boolean     not null default false,
  updated_at       timestamptz not null default now()
);
alter table public.customer_screen_policies enable row level security;
revoke all on public.customer_screen_policies from anon, authenticated;

-- Counts a password try before it is checked, so parallel requests cannot skip the limit.
-- Five tries, then a five minute pause. Returns false while paused.
create or replace function public.claim_unlock_attempt(p_screen_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.screen_locks
  set    failed_attempts = case when blocked_until is not null then 1 else failed_attempts + 1 end,
         blocked_until   = case when blocked_until is null and failed_attempts + 1 >= 5
                                then now() + interval '5 minutes' end
  where  screen_id = p_screen_id
    and (blocked_until is null or blocked_until <= now());
  return found;
end;
$$;

revoke execute on function public.claim_unlock_attempt(uuid) from public, anon, authenticated;
grant  execute on function public.claim_unlock_attempt(uuid) to service_role;

-- ── TV data ───────────────────────────────────────────────────────
create or replace function public.get_tv_data(p_branch_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_customer_id  uuid;
  v_layout       text;
  v_own_list     boolean;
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

  v_own_list := exists (select 1 from public.branch_currencies where branch_id = p_branch_id);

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
          'transfer',       coalesce(bro.transfer, r.transfer, 0),
          'prev_buy',       case when bro.branch_id is null then r.prev_buy      else bro.prev_buy      end,
          'prev_sell',      case when bro.branch_id is null then r.prev_sell     else bro.prev_sell     end,
          'prev_transfer',  case when bro.branch_id is null then r.prev_transfer else bro.prev_transfer end
        )
        order by cc.display_order, cur.sort_order
      ), '[]'::jsonb)
      from (
        select currency_id, display_order, decimal_places
        from   public.branch_currencies
        where  v_own_list and branch_id = p_branch_id and is_enabled
        union all
        select currency_id, display_order, decimal_places
        from   public.customer_currencies
        where  not v_own_list and customer_id = v_customer_id and is_enabled
      ) cc
      join       public.currencies cur on cur.id = cc.currency_id
      left join  public.rates r
                 on  r.customer_id = v_customer_id
                 and r.currency_id = cc.currency_id
      left join  public.branch_rate_overrides bro
                 on  bro.branch_id   = p_branch_id
                 and bro.currency_id = cc.currency_id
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

-- TV data must go through the app server, which checks the screen password.
revoke execute on function public.get_tv_data(uuid) from public, anon, authenticated;
grant  execute on function public.get_tv_data(uuid) to service_role;

-- Make PostgREST pick up the new tables and columns straight away.
notify pgrst, 'reload schema';
