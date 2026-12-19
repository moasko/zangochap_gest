import type { OrderStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { ensureAuth } from "@/lib/auth";
import { currentCycleHistory, relaunchedAt } from "@/modules/orders/recovery";
import { buildCollectionItems } from "./helpers";

const COLLECTION_STATUSES: OrderStatus[] = ["CONFIRMED", "PENDING", "PARTIAL"];

export async function getCollectionPageData() {
  const user = await ensureAuth(["admin", "collection", "point_relais"]);

  const [categories, warehouses, recentOrders, recoveredOrders] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.warehouse.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.order.findMany({
      where: {
        deletedAt: null,
        status: { in: COLLECTION_STATUSES },
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    // Une ancienne commande relancée après récupération peut être au-delà des 300 dernières.
    prisma.order.findMany({
      where: { deletedAt: null, status: { in: COLLECTION_STATUSES }, recovery: { isNot: null } },
      include: { items: true },
    }),
  ]);

  // Une commande relancée entre dans la file à la date de sa relance, sans les
  // collectes de son passage précédent.
  const orders = Array.from(new Map([...recentOrders, ...recoveredOrders].map((order) => [order.id, order])).values())
    .map((order) => ({ ...order, relaunchedAt: relaunchedAt(order.history), history: currentCycleHistory(order.history) }))
    .sort((a, b) => new Date(b.relaunchedAt || b.createdAt).getTime() - new Date(a.relaunchedAt || a.createdAt).getTime());

  const productIds = Array.from(
    new Set(orders.flatMap((order) => order.items.map((item) => item.productId)).filter(Boolean)),
  ) as string[];

  const products = productIds.length
    ? await prisma.product.findMany({
        where: { id: { in: productIds } },
        include: {
          variants: {
            include: {
              stockLevels: {
                include: { warehouse: true },
              },
            },
          },
          category: true,
          images: { orderBy: { position: "asc" } },
        },
      })
    : [];

  return JSON.parse(
    JSON.stringify({
      toCollect: buildCollectionItems(orders, products),
      user,
      categories,
      warehouses,
    }),
  );
}
