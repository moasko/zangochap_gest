import { OrderStatus, type Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getSession } from "@/modules/auth/actions";
import { currentCycleHistory, relaunchedAt } from "@/modules/orders/recovery";
import type { PackingHistoryEntry, PackingOrder } from "./types";

const PACKING_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.PARTIAL,
  OrderStatus.UNAVAILABLE,
  OrderStatus.PACKED,
  OrderStatus.REPROGRAMMED,
  OrderStatus.ALTERNATIVE,
];

const PACKING_ROLES = new Set(["ADMIN", "DEVELOPER", "PACKING", "STOCK", "COLLECTION"]);

export function isPackingRole(role: string | null | undefined) {
  return PACKING_ROLES.has(String(role || "").toUpperCase());
}

export function assertPackingAccess(user: Awaited<ReturnType<typeof getSession>>) {
  if (!user || !isPackingRole(user.role)) {
    throw new Error("Accès réservé au service logistique.");
  }
}

/** Bornes « AAAA-MM-JJ » choisies a l'ecran ; vide = sans limite. */
export type PackingRange = { from?: string; to?: string };

function dayOffset(value: string | undefined, days: number) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return undefined;
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

/** Meme date que le filtre de l'ecran (prise en charge, sinon creation), avec un jour de marge de fuseau. */
export function packingRangeWhere({ from, to }: PackingRange): Prisma.OrderWhereInput {
  const gte = dayOffset(from, -1);
  const lt = dayOffset(to, 2);
  if (!gte && !lt) return {};
  const range = { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) };
  return { OR: [{ confirmedAt: range }, { confirmedAt: null, createdAt: range }] };
}

/** Limites facultatives (application mobile) : la page web charge toute la période. */
export type PackingQuery = { statuses?: OrderStatus[]; search?: string; take?: number; ids?: string[] };

export async function getPackingOrders(range: PackingRange = {}, { statuses, search, take, ids }: PackingQuery = {}): Promise<PackingOrder[]> {
  const orders = await prisma.order.findMany({
    where: {
      deletedAt: null,
      status: { in: statuses ?? PACKING_ORDER_STATUSES },
      ...packingRangeWhere(range),
      ...(ids ? { id: { in: ids } } : {}),
      ...(search ? { AND: [{ OR: [{ ref: { contains: search, mode: "insensitive" } }, { customerName: { contains: search, mode: "insensitive" } }] }] } : {}),
    },
    include: {
      items: true,
    },
    orderBy: {
      createdAt: "desc",
    },
    take,
  });
  // Commande relancée : les alternatives du passage précédent ne comptent plus.
  return orders.map((order) => ({
    ...order,
    relaunchedAt: relaunchedAt(order.history),
    // Seules les alternatives servent a l'ecran : le reste de l'historique n'est pas envoye.
    history: (currentCycleHistory(order.history) as PackingHistoryEntry[])
      .filter((entry) => String(entry?.action || "").includes("Alternative proposée")),
  }));
}

export async function getPackingProducts(orders: PackingOrder[]) {
  const productIds = Array.from(
    new Set(orders.flatMap((order) => order.items.map((item) => item.productId)).filter(Boolean)),
  ) as string[];

  return productIds.length
    ? prisma.product.findMany({
        where: { id: { in: productIds } },
        include: {
          variants: {
            include: {
              stockLevels: {
                include: { warehouse: true },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      })
    : [];
}

export async function getPackingPageData() {
  const user = await getSession();
  assertPackingAccess(user);
  // L'ecran s'ouvre toujours sur « aujourd'hui » ; les autres periodes sont demandees a l'API.
  const today = new Date().toISOString().slice(0, 10);
  const orders = await getPackingOrders({ from: today, to: today });
  const products = await getPackingProducts(orders);

  return JSON.parse(
    JSON.stringify({
      orders,
      products,
      user,
    }),
  );
}
