-- ================================================================
-- MIGRATION 008 — more decimal places for rates
-- Run AFTER migration_007, and BEFORE deploying the matching app code.
-- Safe to re-run.
--
-- Rates were kept to 4 decimals, so small ones lost accuracy (VND was 29%
-- low, LBP and IRR were saved as 0). They are now kept to 8.
-- Live rates pick up the extra digits the next time they are updated.
-- ================================================================

alter table public.rates
  alter column buy           type numeric(18,8),
  alter column sell          type numeric(18,8),
  alter column transfer      type numeric(18,8),
  alter column prev_buy      type numeric(18,8),
  alter column prev_sell     type numeric(18,8),
  alter column prev_transfer type numeric(18,8);

alter table public.branch_rate_overrides
  alter column buy           type numeric(18,8),
  alter column sell          type numeric(18,8),
  alter column transfer      type numeric(18,8),
  alter column prev_buy      type numeric(18,8),
  alter column prev_sell     type numeric(18,8),
  alter column prev_transfer type numeric(18,8);

alter table public.rate_history
  alter column buy      type numeric(18,8),
  alter column sell     type numeric(18,8),
  alter column transfer type numeric(18,8);

notify pgrst, 'reload schema';
