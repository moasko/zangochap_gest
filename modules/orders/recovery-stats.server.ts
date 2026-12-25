// T-029 : lecture des commandes récupérées pour la page « Commandes récupérées ».
// Module serveur uniquement (pas une Server Action) : la page contrôle le rôle.

import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { isRecovered, lastReturnDate, recoveredAmount } from "./recovery";

export type RecoveryDateBasis = "delivery" | "intervention";
export type RecoveryState = "recovered" | "pending" | "all";

export type RecoveryFilters = {
  from?: string;
  to?: string;
  basis?: RecoveryDateBasis;
  commercialId?: string;
  state?: RecoveryState;
  /** Recherche libre : référence, nom ou téléphone du client. */
  q?: string;
  /** Commercial qui a enregistré la commande. */
  orderCommercialId?: string;
  /** Statut de la commande lors de la saisie (RETURNED, REPROGRAMMED…). */
  fromStatus?: string;
  /** Commercial connecté : ne voit que ses récupérations et celles de ses commandes. */
  restrictToUserId?: string;
};

export type RecoveryRow = {
  orderId: string;
  ref: string | null;
  customerName: string;
  customerPhone: string | null;
  customerPhone2: string | null;
  status: string;
  orderCommercialId: string | null;
  orderCommercialName: string | null;
  recoveryCommercialId: string | null;
  recoveryCommercialName: string;
  fromStatus: string;
  returnedAt: string | null;
  interventionAt: string;
  deliveredAt: string | null;
  recovered: boolean;
  /** Encaissé si la commande est livrée, sinon 0. */
  amount: number;
  /** Montant à encaisser, même si la commande n'est pas livrée. */
  expected: number;
  note: string | null;
  updatedByName: string | null;
};

export type RecoveryTotal = { commercialName: string; orders: number; amount: number };

/** Au-delà, les récupérations les plus anciennes ne sont pas lues : l'écran le signale. */
export const RECOVERY_LIMIT = 5000;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function day(value?: string) {
  if (!value || !DAY_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function inRange(date: Date | null, start: Date | null, endExclusive: Date | null) {
  if (!start && !endExclusive) return true;
  if (!date) return false;
  return (!start || date >= start) && (!endExclusive || date < endExclusive);
}

export async function loadRecoveries(filters: RecoveryFilters) {
  const basis: RecoveryDateBasis = filters.basis === "intervention" ? "intervention" : "delivery";
  const state: RecoveryState = filters.state === "pending" || filters.state === "all" ? filters.state : "recovered";
  const start = day(filters.from);
  const endExclusive = day(filters.to);
  if (endExclusive) endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

  const search = String(filters.q || "").trim().slice(0, 80);
  const orderWhere: Prisma.OrderWhereInput = {
    deletedAt: null,
    ...(filters.orderCommercialId ? { commercialId: filters.orderCommercialId } : {}),
    ...(search
      ? {
        OR: [
          { ref: { contains: search, mode: "insensitive" } },
          { customerName: { contains: search, mode: "insensitive" } },
          { customerPhone: { contains: search.replace(/\s+/g, "") } },
        ],
      }
      : {}),
  };
  const where: Prisma.OrderRecoveryWhereInput = {
    order: orderWhere,
    ...(filters.commercialId ? { commercialId: filters.commercialId } : {}),
    ...(filters.fromStatus ? { fromStatus: filters.fromStatus } : {}),
  };
  if (filters.restrictToUserId) {
    where.OR = [{ commercialId: filters.restrictToUserId }, { order: { commercialId: filters.restrictToUserId } }];
  }
  if (basis === "intervention" && (start || endExclusive)) {
    where.interventionAt = { ...(start ? { gte: start } : {}), ...(endExclusive ? { lt: endExclusive } : {}) };
  }

  const rows = await prisma.orderRecovery.findMany({
    where,
    orderBy: { interventionAt: "desc" },
    take: RECOVERY_LIMIT,
    include: {
      order: {
        select: {
          id: true,
          ref: true,
          customerName: true,
          customerPhone: true,
          customerPhone2: true,
          status: true,
          commercialId: true,
          commercialName: true,
          deliveredAt: true,
          updatedAt: true,
          history: true,
          amountReceived: true,
          total: true,
          deliveryFee: true,
          discount: true,
        },
      },
    },
  });

  const list: RecoveryRow[] = [];
  for (const row of rows) {
    const recovered = isRecovered(row.order.status);
    if (state === "recovered" && !recovered) continue;
    if (state === "pending" && recovered) continue;
    const parsed = row.order.deliveredAt ? new Date(row.order.deliveredAt) : null;
    const deliveredAt = recovered
      ? (parsed && !Number.isNaN(parsed.getTime()) ? parsed : row.order.updatedAt)
      : null;
    if (basis === "delivery" && !inRange(deliveredAt, start, endExclusive)) continue;
    list.push({
      orderId: row.order.id,
      ref: row.order.ref,
      customerName: row.order.customerName,
      customerPhone: row.order.customerPhone,
      customerPhone2: row.order.customerPhone2,
      orderCommercialId: row.order.commercialId,
      status: row.order.status,
      orderCommercialName: row.order.commercialName,
      recoveryCommercialId: row.commercialId,
      recoveryCommercialName: row.commercialName,
      fromStatus: row.fromStatus,
      returnedAt: lastReturnDate(row.order.history),
      interventionAt: row.interventionAt.toISOString(),
      deliveredAt: deliveredAt ? deliveredAt.toISOString() : null,
      recovered,
      amount: recovered ? recoveredAmount(row.order) : 0,
      expected: recoveredAmount(row.order),
      note: row.note,
      updatedByName: row.updatedByName,
    });
  }

  const totals = new Map<string, RecoveryTotal>();
  for (const row of list) {
    if (!row.recovered) continue;
    const key = row.recoveryCommercialId || `name:${row.recoveryCommercialName}`;
    const total = totals.get(key) || { commercialName: row.recoveryCommercialName, orders: 0, amount: 0 };
    total.orders += 1;
    total.amount += row.amount;
    totals.set(key, total);
  }

  return {
    rows: list,
    totals: Array.from(totals.values()).sort((a, b) => b.orders - a.orders || b.amount - a.amount),
    basis,
    state,
    truncated: rows.length === RECOVERY_LIMIT,
  };
}
