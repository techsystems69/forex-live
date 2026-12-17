-- ================================================================
-- MIGRATION 009 — ticker scrolling speed and direction
-- Run AFTER migration_008, and BEFORE deploying the matching app code.
-- Safe to re-run.
--
-- One setting per customer, used by all of their TV screens.
--   • ticker_speed      slow | normal | fast | very-fast
--   • ticker_direction  left (right to left) | right (left to right)
-- The TV data route reads these itself, so get_tv_data() needs no change.
-- ================================================================

alter table public.customers
  add column if not exists ticker_speed     text not null default 'normal',
  add column if not exists ticker_direction text not null default 'left';

alter table public.customers
  drop constraint if exists customers_ticker_speed_check,
  drop constraint if exists customers_ticker_direction_check;

alter table public.customers
  add constraint customers_ticker_speed_check     check (ticker_speed in ('slow', 'normal', 'fast', 'very-fast')),
  add constraint customers_ticker_direction_check check (ticker_direction in ('left', 'right'));

notify pgrst, 'reload schema';
