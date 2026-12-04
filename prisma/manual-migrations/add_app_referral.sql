-- T-033 : liens de telechargement de l'application par commercial et comptage des installations.
-- Additif uniquement (3 tables). A appliquer avant le deploiement.

CREATE TABLE IF NOT EXISTS "AppReferralCode" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppReferralCode_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AppReferralCode_userId_key" ON "AppReferralCode"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "AppReferralCode_code_key" ON "AppReferralCode"("code");

CREATE TABLE IF NOT EXISTS "AppReferralClick" (
  "id" TEXT NOT NULL,
  "referralId" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "visitorHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppReferralClick_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AppReferralClick_referralId_createdAt_idx" ON "AppReferralClick"("referralId", "createdAt");

CREATE TABLE IF NOT EXISTS "AppInstall" (
  "id" TEXT NOT NULL,
  "deviceHash" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "appVersion" TEXT,
  "referralId" TEXT,
  "source" TEXT,
  "attributedAt" TIMESTAMP(3),
  "customerUserId" TEXT,
  "signedUpAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppInstall_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AppInstall_deviceHash_key" ON "AppInstall"("deviceHash");
CREATE INDEX IF NOT EXISTS "AppInstall_referralId_createdAt_idx" ON "AppInstall"("referralId", "createdAt");
CREATE INDEX IF NOT EXISTS "AppInstall_customerUserId_idx" ON "AppInstall"("customerUserId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AppReferralCode_userId_fkey') THEN
    ALTER TABLE "AppReferralCode" ADD CONSTRAINT "AppReferralCode_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AppReferralClick_referralId_fkey') THEN
    ALTER TABLE "AppReferralClick" ADD CONSTRAINT "AppReferralClick_referralId_fkey"
      FOREIGN KEY ("referralId") REFERENCES "AppReferralCode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AppInstall_referralId_fkey') THEN
    ALTER TABLE "AppInstall" ADD CONSTRAINT "AppInstall_referralId_fkey"
      FOREIGN KEY ("referralId") REFERENCES "AppReferralCode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
