-- T-033 (suite) : attribution automatique des installations iPhone par rapprochement d'IP.
-- Additif uniquement (1 colonne + 1 index). A appliquer AVANT le deploiement.

ALTER TABLE "AppReferralClick" ADD COLUMN IF NOT EXISTS "ipHash" TEXT;
CREATE INDEX IF NOT EXISTS "AppReferralClick_ipHash_createdAt_idx" ON "AppReferralClick"("ipHash", "createdAt");
