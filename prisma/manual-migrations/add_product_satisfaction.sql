-- T-027 : enquête de satisfaction par produit sur les commandes livrées.
-- Non destructif et rejouable : crée la table, ses index et ses clés étrangères s'ils manquent.
-- Aucune donnée existante n'est modifiée.
-- A appliquer AVANT de déployer le code qui lit "ProductSatisfaction".
-- Retour arrière : DROP TABLE "ProductSatisfaction";

CREATE TABLE IF NOT EXISTS "ProductSatisfaction" (
  "id"          TEXT         NOT NULL,
  "orderId"     TEXT         NOT NULL,
  "orderItemId" TEXT         NOT NULL,
  "productId"   TEXT,
  "satisfied"   BOOLEAN      NOT NULL,
  "comment"     TEXT,
  "authorId"    TEXT,
  "authorName"  TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductSatisfaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductSatisfaction_orderItemId_key" ON "ProductSatisfaction"("orderItemId");
CREATE INDEX IF NOT EXISTS "ProductSatisfaction_orderId_idx" ON "ProductSatisfaction"("orderId");
CREATE INDEX IF NOT EXISTS "ProductSatisfaction_productId_idx" ON "ProductSatisfaction"("productId");
CREATE INDEX IF NOT EXISTS "ProductSatisfaction_createdAt_idx" ON "ProductSatisfaction"("createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductSatisfaction_orderId_fkey') THEN
    ALTER TABLE "ProductSatisfaction" ADD CONSTRAINT "ProductSatisfaction_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductSatisfaction_orderItemId_fkey') THEN
    ALTER TABLE "ProductSatisfaction" ADD CONSTRAINT "ProductSatisfaction_orderItemId_fkey"
      FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductSatisfaction_productId_fkey') THEN
    ALTER TABLE "ProductSatisfaction" ADD CONSTRAINT "ProductSatisfaction_productId_fkey"
      FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
