// T-028 : lecture des avis de satisfaction (T-027) pour la page de statistiques.
// Module serveur uniquement (pas une Server Action) : appelé par la page admin,
// qui contrôle le rôle avant l'appel.

import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  productKeyOf,
  type SatisfactionDateBasis,
  type SatisfactionReview,
} from "./satisfaction-stats";

export type SatisfactionStatsFilters = {
  from?: string;
  to?: string;
  basis?: SatisfactionDateBasis;
  categoryId?: string;
  commercialId?: string;
};

/** Garde-fou : au-delà, la page signale que la liste est tronquée. */
export const SATISFACTION_REVIEWS_LIMIT = 10000;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function dayStart(value?: string) {
  if (!value || !DAY_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Période [début, fin exclue) ; une date absente laisse la borne ouverte. */
export function satisfactionRange(from?: string, to?: string) {
  const start = dayStart(from);
  const endExclusive = dayStart(to);
  if (endExclusive) endExclusive.setDate(endExclusive.getDate() + 1);
  return { start, endExclusive };
}

function inRange(date: Date, start: Date | null, endExclusive: Date | null) {
  return (!start || date >= start) && (!endExclusive || date < endExclusive);
}

export async function loadSatisfactionReviews(filters: SatisfactionStatsFilters) {
  const basis: SatisfactionDateBasis = filters.basis === "delivery" ? "delivery" : "call";
  const { start, endExclusive } = satisfactionRange(filters.from, filters.to);

  const where: Prisma.ProductSatisfactionWhereInput = {
    order: {
      deletedAt: null,
      ...(filters.commercialId ? { commercialId: filters.commercialId } : {}),
    },
    ...(filters.categoryId ? { product: { categoryId: filters.categoryId } } : {}),
  };
  // Date de l'appel : filtrée en base. Date de livraison : Order.deliveredAt est
  // une chaîne ISO (parfois vide), filtrée plus bas.
  if (basis === "call" && (start || endExclusive)) {
    where.createdAt = {
      ...(start ? { gte: start } : {}),
      ...(endExclusive ? { lt: endExclusive } : {}),
    };
  }

  const rows = await prisma.productSatisfaction.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: SATISFACTION_REVIEWS_LIMIT + 1,
    select: {
      id: true,
      productId: true,
      satisfied: true,
      comment: true,
      authorName: true,
      updatedByName: true,
      createdAt: true,
      updatedAt: true,
      orderItem: { select: { name: true, size: true, color: true } },
      product: { select: { name: true, category: { select: { name: true } } } },
      order: {
        select: {
          id: true,
          ref: true,
          customerName: true,
          commercialName: true,
          deliveredAt: true,
          updatedAt: true,
        },
      },
    },
  });

  const truncated = rows.length > SATISFACTION_REVIEWS_LIMIT;
  const reviews: SatisfactionReview[] = [];
  for (const row of rows.slice(0, SATISFACTION_REVIEWS_LIMIT)) {
    const deliveredAt = row.order.deliveredAt ? new Date(row.order.deliveredAt) : null;
    const validDeliveredAt = deliveredAt && !Number.isNaN(deliveredAt.getTime()) ? deliveredAt : null;
    if (basis === "delivery" && (start || endExclusive)) {
      // Commande livrée sans date enregistrée : on retient sa dernière mise à jour.
      if (!inRange(validDeliveredAt || row.order.updatedAt, start, endExclusive)) continue;
    }
    const productName = row.product?.name || row.orderItem.name;
    reviews.push({
      id: row.id,
      productKey: productKeyOf(row.productId, productName),
      productId: row.productId,
      productName,
      categoryName: row.product?.category?.name || null,
      variant: [row.orderItem.size, row.orderItem.color].filter(Boolean).join(" / "),
      orderId: row.order.id,
      orderRef: row.order.ref,
      customerName: row.order.customerName,
      commercialName: row.order.commercialName,
      authorName: row.authorName,
      updatedByName: row.updatedByName,
      updatedAt: row.updatedAt.toISOString(),
      satisfied: row.satisfied,
      comment: row.comment,
      createdAt: row.createdAt.toISOString(),
      deliveredAt: validDeliveredAt ? validDeliveredAt.toISOString() : null,
    });
  }

  return { reviews, truncated, basis };
}

export async function loadSatisfactionFilterOptions() {
  const [categories, commercials] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { role: "COMMERCIAL" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return { categories, commercials };
}
