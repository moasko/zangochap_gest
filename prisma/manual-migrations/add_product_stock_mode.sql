-- T-031 : type de gestion du stock par produit.
-- Non destructif et rejouable : crée le type s'il manque, ajoute la colonne si elle manque.
-- Tous les produits existants reçoivent 'MANAGED', c'est-à-dire le comportement actuel.
-- A appliquer AVANT de déployer le code qui lit "stockMode".
-- Retour arrière : ALTER TABLE "Product" DROP COLUMN "stockMode"; DROP TYPE "StockMode";

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StockMode') THEN
    CREATE TYPE "StockMode" AS ENUM ('MANAGED', 'ALWAYS_AVAILABLE', 'BLOCKING');
  END IF;
END
$$;

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "stockMode" "StockMode" NOT NULL DEFAULT 'MANAGED';

CREATE INDEX IF NOT EXISTS "Product_stockMode_idx" ON "Product"("stockMode");
