-- ================================================================
-- MIGRATION 010 — how ads fit on a screen
-- Run AFTER migration_009, and BEFORE deploying the matching app code.
-- Safe to re-run.
--
-- One setting per screen:
--   • ad_fit  contain (whole picture, may leave bars)
--             cover   (fills the space, edges may be cut off)
--             fill    (stretched to the space)
-- ================================================================

alter table public.screens
  add column if not exists ad_fit text not null default 'contain';

alter table public.screens
  drop constraint if exists screens_ad_fit_check;

alter table public.screens
  add constraint screens_ad_fit_check check (ad_fit in ('contain', 'cover', 'fill'));

notify pgrst, 'reload schema';
