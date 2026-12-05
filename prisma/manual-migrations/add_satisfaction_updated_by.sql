-- Satisfaction client : garder qui a saisi l'avis ET qui l'a modifié en dernier.
-- Non destructif et rejouable : ajoute deux colonnes facultatives si elles manquent.
-- Aucune donnée existante n'est modifiée.
-- A appliquer AVANT de déployer le code qui lit "updatedById" / "updatedByName".
-- Retour arrière :
--   ALTER TABLE "ProductSatisfaction" DROP COLUMN "updatedById", DROP COLUMN "updatedByName";

ALTER TABLE "ProductSatisfaction" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;
ALTER TABLE "ProductSatisfaction" ADD COLUMN IF NOT EXISTS "updatedByName" TEXT;
