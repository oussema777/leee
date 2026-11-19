-- Additive migration: historic order and payment amounts remain untouched.
BEGIN;
ALTER TABLE "BookOrder" ADD COLUMN IF NOT EXISTS "contributionCents" INTEGER NOT NULL DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BookOrder_contribution_bounds') THEN
    ALTER TABLE "BookOrder" ADD CONSTRAINT "BookOrder_contribution_bounds"
      CHECK ("contributionCents" >= 0 AND "contributionCents" <= 100000
        AND "contributionCents" + "deliveryFeeCents" <= "priceCents");
  END IF;
END $$;
COMMIT;
