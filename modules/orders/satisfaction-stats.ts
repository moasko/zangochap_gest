// T-028 : calculs des statistiques de satisfaction par produit.
// Fonctions pures, partagées entre la page serveur et le client (export CSV).

/** Nombre minimum d'avis pour entrer dans les classements (à confirmer avec le client). */
export const SATISFACTION_MIN_REVIEWS_DEFAULT = 5;

/** Taille des classements « plus appréciés » / « moins appréciés ». */
export const SATISFACTION_RANKING_SIZE = 10;

export type SatisfactionDateBasis = "call" | "delivery";

export type SatisfactionReview = {
  id: string;
  productKey: string;
  productId: string | null;
  productName: string;
  categoryName: string | null;
  variant: string;
  orderId: string;
  orderRef: string | null;
  customerName: string;
  commercialName: string | null;
  /** Première saisie ; updatedByName = dernière modification, s'il y en a eu. */
  authorName: string | null;
  updatedByName: string | null;
  updatedAt: string;
  satisfied: boolean;
  comment: string | null;
  createdAt: string;
  deliveredAt: string | null;
};

export type ProductSatisfactionStat = {
  key: string;
  productId: string | null;
  name: string;
  categoryName: string | null;
  total: number;
  satisfied: number;
  unsatisfied: number;
  /** Taux de satisfaction en %, à une décimale. */
  rate: number;
};

export type AuthorSatisfactionStat = {
  name: string;
  /** Commandes distinctes pour lesquelles un avis a été saisi (≈ appels réalisés). */
  orders: number;
  total: number;
  satisfied: number;
  unsatisfied: number;
  rate: number;
};

export function satisfactionRate(satisfied: number, total: number) {
  return total > 0 ? Math.round((satisfied / total) * 1000) / 10 : 0;
}

/** Clé d'un produit : son id, ou son nom si le produit a été supprimé du catalogue. */
export function productKeyOf(productId: string | null, name: string) {
  return productId ? `id:${productId}` : `name:${name.trim().toLowerCase()}`;
}

export function aggregateByProduct(reviews: SatisfactionReview[]): ProductSatisfactionStat[] {
  const byKey = new Map<string, ProductSatisfactionStat>();
  for (const review of reviews) {
    const stat = byKey.get(review.productKey) || {
      key: review.productKey,
      productId: review.productId,
      name: review.productName,
      categoryName: review.categoryName,
      total: 0,
      satisfied: 0,
      unsatisfied: 0,
      rate: 0,
    };
    stat.total += 1;
    if (review.satisfied) stat.satisfied += 1;
    else stat.unsatisfied += 1;
    byKey.set(review.productKey, stat);
  }
  return Array.from(byKey.values())
    .map((stat) => ({ ...stat, rate: satisfactionRate(stat.satisfied, stat.total) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "fr"));
}

export function rankProducts(stats: ProductSatisfactionStat[], minReviews: number, size = SATISFACTION_RANKING_SIZE) {
  const eligible = stats.filter((stat) => stat.total >= minReviews);
  const best = [...eligible]
    .sort((a, b) => b.rate - a.rate || b.total - a.total || a.name.localeCompare(b.name, "fr"))
    .slice(0, size);
  const worst = [...eligible]
    .sort((a, b) => a.rate - b.rate || b.total - a.total || a.name.localeCompare(b.name, "fr"))
    .slice(0, size);
  return { eligibleCount: eligible.length, best, worst };
}

/** Bonus T-028 : avis saisis par chaque personne (commercial qui a appelé). */
export function aggregateByAuthor(reviews: SatisfactionReview[]): AuthorSatisfactionStat[] {
  const byName = new Map<string, AuthorSatisfactionStat & { orderIds: Set<string> }>();
  for (const review of reviews) {
    const name = review.authorName?.trim() || "Inconnu";
    const stat = byName.get(name) || { name, orders: 0, orderIds: new Set<string>(), total: 0, satisfied: 0, unsatisfied: 0, rate: 0 };
    stat.orderIds.add(review.orderId);
    stat.total += 1;
    if (review.satisfied) stat.satisfied += 1;
    else stat.unsatisfied += 1;
    byName.set(name, stat);
  }
  return Array.from(byName.values())
    .map(({ orderIds, ...stat }) => ({ ...stat, orders: orderIds.size, rate: satisfactionRate(stat.satisfied, stat.total) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "fr"));
}

function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV (séparateur « ; », BOM UTF-8 pour Excel) du tableau par produit, tel qu'affiché. */
export function buildSatisfactionCsv(stats: ProductSatisfactionStat[]) {
  const header = ["Produit", "Catégorie", "Avis", "Satisfaits", "Non satisfaits", "Taux de satisfaction (%)"];
  const rows = stats.map((stat) => [
    stat.name,
    stat.categoryName || "",
    stat.total,
    stat.satisfied,
    stat.unsatisfied,
    stat.rate.toLocaleString("fr-FR"),
  ].map(csvCell).join(";"));
  return "﻿" + [header.map(csvCell).join(";"), ...rows].join("\r\n");
}
