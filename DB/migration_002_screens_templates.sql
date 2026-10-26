-- ================================================================
-- MIGRATION 002 — objects added to the app after schema.sql was written
-- Run AFTER schema.sql. Safe to re-run (IF NOT EXISTS / OR REPLACE).
--
-- Adds:
--   • display_templates, screens, screen_ads tables
--   • screen_sessions.screen_id
--   • rates.extra_values (custom template columns)
--   • currencies.is_active / created_at / updated_at
--   • customer_currencies.created_at / updated_at
--   • set_template_as_default() RPC
--   • public "ads-media" storage bucket
-- ================================================================

-- ── display_templates ─────────────────────────────────────────────
-- Per-customer column layouts for the TV rates table.
-- columns = [{ key, label, color, visible, order, is_builtin }, ...]
create table if not exists public.display_templates (
  id          uuid        primary key default gen_random_uuid(),
  customer_id uuid        not null references public.customers(id) on delete cascade,
  name        text        not null,
  columns     jsonb       not null default '[]'::jsonb,
  is_default  boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_templates_customer on public.display_templates(customer_id);
-- at most one default template per customer
create unique index if not exists uq_templates_one_default
  on public.display_templates(customer_id) where is_default;

-- ── screens ───────────────────────────────────────────────────────
-- A physical TV under a branch. screen_token is the TV's credential.
create table if not exists public.screens (
  id             uuid        primary key default gen_random_uuid(),
  branch_id      uuid        not null references public.branches(id) on delete cascade,
  customer_id    uuid        not null references public.customers(id) on delete cascade,
  name           text        not null default 'Screen 1',
  screen_token   text        not null unique default encode(gen_random_bytes(32), 'hex'),
  template_id    uuid        references public.display_templates(id) on delete set null,
  orientation    text        not null default 'landscape'
                 check (orientation in ('landscape', 'portrait')),
  layout         text        not null default 'split-standard'
                 check (layout in ('split-standard', 'rates-full', 'ads-full', 'portrait', 'rates-wide')),
  rates_per_page int         check (rates_per_page is null or rates_per_page between 3 and 30),
  is_active      boolean     not null default true,
  created_at     timestamptz not null default now()
);
create index if not exists idx_screens_branch   on public.screens(branch_id);
create index if not exists idx_screens_customer on public.screens(customer_id);
create index if not exists idx_screens_token    on public.screens(screen_token);  -- hot path: TV auth

-- ── screen_ads ────────────────────────────────────────────────────
-- Per-screen ad assignment. If a screen has rows here they replace branch-level ads.
create table if not exists public.screen_ads (
  screen_id     uuid not null references public.screens(id) on delete cascade,
  ad_id         uuid not null references public.ads(id)     on delete cascade,
  display_order int  not null default 0,
  primary key (screen_id, ad_id)
);
create index if not exists idx_screen_ads_ad on public.screen_ads(ad_id);

-- ── column additions on existing tables ──────────────────────────
alter table public.screen_sessions
  add column if not exists screen_id uuid references public.screens(id) on delete cascade;
create index if not exists idx_sessions_screen on public.screen_sessions(screen_id);

alter table public.rates
  add column if not exists extra_values jsonb not null default '{}'::jsonb;

alter table public.currencies
  add column if not exists is_active  boolean     not null default true,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.customer_currencies
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- ── triggers ──────────────────────────────────────────────────────
create or replace trigger tg_display_templates_updated_at
  before update on public.display_templates
  for each row execute function public.set_updated_at();

create or replace trigger tg_currencies_updated_at
  before update on public.currencies
  for each row execute function public.set_updated_at();

create or replace trigger tg_customer_currencies_updated_at
  before update on public.customer_currencies
  for each row execute function public.set_updated_at();

-- ── set_template_as_default ──────────────────────────────────────
-- Atomically moves the customer's default flag to one template.
create or replace function public.set_template_as_default(p_template_id uuid, p_customer_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  if not exists (
    select 1 from public.display_templates
    where id = p_template_id and customer_id = p_customer_id
  ) then
    raise exception 'Template not found for this customer';
  end if;

  update public.display_templates set is_default = false
  where  customer_id = p_customer_id and is_default and id <> p_template_id;

  update public.display_templates set is_default = true
  where  id = p_template_id;
end;
$$;

-- ── RLS: same dev posture as schema.sql (access goes via service role) ──
alter table public.display_templates disable row level security;
alter table public.screens           disable row level security;
alter table public.screen_ads        disable row level security;

-- ── storage bucket for ad media (public read; writes via signed URLs) ──
insert into storage.buckets (id, name, public)
values ('ads-media', 'ads-media', true)
on conflict (id) do update set public = true;
