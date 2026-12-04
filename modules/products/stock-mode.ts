// T-031 : type de gestion du stock par produit.
// Fichier partagé (serveur et client) : libellés, explications et validation.
// Le mode n'a pas encore d'effet sur les commandes : le blocage du mode
// BLOCKING est appliqué par T-032.

export const STOCK_MODES = ["MANAGED", "ALWAYS_AVAILABLE", "BLOCKING"] as const;

export type StockModeValue = (typeof STOCK_MODES)[number];

export const DEFAULT_STOCK_MODE: StockModeValue = "MANAGED";

export const STOCK_MODE_LABELS: Record<StockModeValue, string> = {
  MANAGED: "Stock géré",
  ALWAYS_AVAILABLE: "Toujours en stock",
  BLOCKING: "Stock bloquant",
};

export const STOCK_MODE_DESCRIPTIONS: Record<StockModeValue, string> = {
  MANAGED: "Le stock est suivi normalement (entrées, sorties, alerte sous le seuil), sans bloquer la vente.",
  ALWAYS_AVAILABLE: "Le produit n'est jamais en rupture : il reste commandable et affiché quel que soit le stock.",
  BLOCKING: "Quand le stock disponible atteint 0, le produit n'est plus commandable ni affiché.",
};

export const STOCK_MODE_AUDIT_ACTION = "product.stock_mode.change";

export function isStockMode(value: unknown): value is StockModeValue {
  return typeof value === "string" && (STOCK_MODES as readonly string[]).includes(value);
}

export function parseStockMode(value: unknown): StockModeValue {
  if (!isStockMode(value)) {
    throw new Error("Type de stock invalide.");
  }
  return value;
}
