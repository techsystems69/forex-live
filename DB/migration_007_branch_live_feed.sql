-- ================================================================
-- MIGRATION 007 — live feed per branch
-- Run AFTER migration_006, and BEFORE deploying the matching app code.
-- Safe to re-run.
--
-- Adds branch_rate_overrides.is_live: this branch's rate for this currency
-- follows the market. The app writes the market rate into the row, so
-- get_tv_data() needs no change.
-- ================================================================

alter table public.branch_rate_overrides
  add column if not exists is_live boolean not null default false;

notify pgrst, 'reload schema';
