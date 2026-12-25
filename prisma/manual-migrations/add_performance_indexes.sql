-- Index de vitesse : missions livreurs, reglements, comptabilite, emballage, rappels, collecte.
-- Non destructif et rejouable : aucune donnee n'est modifiee. Le code fonctionne aussi sans ces index.
-- Les ecritures sur "Order" attendent pendant la creation (environ 40 000 lignes : quelques secondes).
-- A lancer de preference hors des heures de pointe.
-- Retour arriere :
--   DROP INDEX IF EXISTS "Order_deliverymanId_idx", "Order_settlementId_idx", "Order_deliveryDate_idx",
--     "Order_confirmedAt_idx", "Order_updatedAt_idx", "CollectionRecord_orderId_idx";

CREATE INDEX IF NOT EXISTS "Order_deliverymanId_idx" ON "Order" ("deliverymanId");
CREATE INDEX IF NOT EXISTS "Order_settlementId_idx" ON "Order" ("settlementId");
CREATE INDEX IF NOT EXISTS "Order_deliveryDate_idx" ON "Order" ("deliveryDate");
CREATE INDEX IF NOT EXISTS "Order_confirmedAt_idx" ON "Order" ("confirmedAt");
CREATE INDEX IF NOT EXISTS "Order_updatedAt_idx" ON "Order" ("updatedAt");
CREATE INDEX IF NOT EXISTS "CollectionRecord_orderId_idx" ON "CollectionRecord" ("orderId");
