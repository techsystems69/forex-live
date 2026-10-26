-- ================================================================
-- MIGRATION 004 — per-customer branch and screen limits
-- Run AFTER migration_002. Safe to re-run (IF NOT EXISTS / OR REPLACE).
--
-- Adds:
--   • plans.max_screens                   (default screen cap for a plan)
--   • customers.max_branches_override     (distributor-set cap; NULL = use plan)
--   • customers.max_screens_override      (distributor-set cap; NULL = use plan)
--   • customer_branch_limit() / customer_screen_limit()
--   • screen limit trigger; branch limit trigger now honours the override
--   • v_distributor_overview: effective limits + screen usage
--
-- "Screens" are counted across the whole customer (all branches), active only.
-- ================================================================

alter table public.plans
  add column if not exists max_screens int not null default 10 check (max_screens >= 0);

alter table public.customers
  add column if not exists max_branches_override int check (max_branches_override is null or max_branches_override >= 0),
  add column if not exists max_screens_override  int check (max_screens_override  is null or max_screens_override  >= 0);

comment on column public.customers.max_branches_override is
  'Distributor-set branch cap for this customer. NULL = use the plan''s max_branches.';
comment on column public.customers.max_screens_override is
  'Distributor-set screen cap (all branches) for this customer. NULL = use the plan''s max_screens.';

-- ── effective limits ──────────────────────────────────────────────
create or replace function public.customer_branch_limit(p_customer_id uuid)
returns int
language sql
security definer
stable
as $$
  select coalesce(c.max_branches_override, p.max_branches)
  from   public.customers c
  join   public.plans p on p.id = c.plan_id
  where  c.id = p_customer_id
$$;

create or replace function public.customer_screen_limit(p_customer_id uuid)
returns int
language sql
security definer
stable
as $$
  select coalesce(c.max_screens_override, p.max_screens)
  from   public.customers c
  join   public.plans p on p.id = c.plan_id
  where  c.id = p_customer_id
$$;

-- ── can_add_branch now uses the effective limit ───────────────────
create or replace function public.can_add_branch(p_customer_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select (
    select count(*)
    from   public.branches
    where  customer_id = p_customer_id and is_active = true
  ) < public.customer_branch_limit(p_customer_id)
$$;

-- ── branch limit trigger ──────────────────────────────────────────
create or replace function public.enforce_branch_limit()
returns trigger language plpgsql as $$
declare
  v_max   int;
  v_count int;
begin
  v_max := public.customer_branch_limit(new.customer_id);

  select count(*) into v_count
  from   public.branches
  where  customer_id = new.customer_id and is_active = true;

  if v_count >= v_max then
    raise exception
      'Branch limit reached. Your plan allows a maximum of % active branches.', v_max;
  end if;

  return new;
end;
$$;

-- ── screen limit trigger ──────────────────────────────────────────
-- Fires on insert and when a screen is switched back on, so turning an
-- old screen on again cannot get around the cap.
create or replace function public.enforce_screen_limit()
returns trigger language plpgsql as $$
declare
  v_max   int;
  v_count int;
begin
  if not new.is_active then
    return new;
  end if;

  v_max := public.customer_screen_limit(new.customer_id);

  select count(*) into v_count
  from   public.screens
  where  customer_id = new.customer_id
    and  is_active = true
    and  id <> new.id;

  if v_count >= v_max then
    raise exception
      'Screen limit reached. Your plan allows a maximum of % active screens.', v_max;
  end if;

  return new;
end;
$$;

drop trigger if exists tg_screens_limit on public.screens;
create trigger tg_screens_limit
  before insert or update of is_active on public.screens
  for each row execute function public.enforce_screen_limit();

-- ── distributor overview ──────────────────────────────────────────
-- max_branches is now the EFFECTIVE limit (override, else plan), so existing
-- readers keep working. New columns are appended (required by OR REPLACE).
create or replace view public.v_distributor_overview as
select
  c.id,
  c.name,
  c.is_active,
  c.plan_expires_at,
  c.plan_expires_at < now()                                       as is_expired,
  p.name                                                          as plan_name,
  coalesce(c.max_branches_override, p.max_branches)               as max_branches,
  count(distinct b.id) filter (where b.is_active = true)         as branch_count,
  coalesce(s.used_mb, 0)                                          as storage_used_mb,
  p.storage_mb                                                    as storage_limit_mb,
  coalesce(c.max_screens_override, p.max_screens)                 as max_screens,
  count(distinct sc.id) filter (where sc.is_active = true)       as screen_count,
  c.max_branches_override,
  c.max_screens_override,
  p.max_branches                                                  as plan_max_branches,
  p.max_screens                                                   as plan_max_screens
from      public.customers c
join      public.plans p    on p.id = c.plan_id
left join public.branches b on b.customer_id = c.id
left join public.screens sc on sc.customer_id = c.id
left join public.v_customer_storage s on s.customer_id = c.id
group by  c.id, c.name, c.is_active, c.plan_expires_at,
          p.name, p.max_branches, p.max_screens, s.used_mb, p.storage_mb,
          c.max_branches_override, c.max_screens_override;
