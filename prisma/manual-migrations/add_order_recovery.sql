-- T-029 : commandes retournées ou reprogrammées puis récupérées grâce à un commercial.
-- Non destructif et rejouable : crée la table, ses index et sa clé étrangère s'ils manquent.
-- Aucune donnée existante n'est modifiée.
-- A appliquer AVANT de déployer le code qui lit "OrderRecovery".
-- Retour arrière : DROP TABLE "OrderRecovery";

CREATE TABLE IF NOT EXISTS "OrderRecovery" (
  "id"             TEXT         NOT NULL,
  "orderId"        TEXT         NOT NULL,
  "commercialId"   TEXT,
  "commercialName" TEXT         NOT NULL,
  "interventionAt" TIMESTAMP(3) NOT NULL,
  "note"           TEXT,
  "fromStatus"     TEXT         NOT NULL,
  "createdById"    TEXT,
  "createdByName"  TEXT,
  "updatedById"    TEXT,
  "updatedByName"  TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrderRecovery_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OrderRecovery_orderId_key" ON "OrderRecovery"("orderId");
CREATE INDEX IF NOT EXISTS "OrderRecovery_commercialId_idx" ON "OrderRecovery"("commercialId");
CREATE INDEX IF NOT EXISTS "OrderRecovery_interventionAt_idx" ON "OrderRecovery"("interventionAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OrderRecovery_orderId_fkey') THEN
    ALTER TABLE "OrderRecovery"
      ADD CONSTRAINT "OrderRecovery_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
