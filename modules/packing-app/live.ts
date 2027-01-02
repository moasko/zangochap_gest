// Suivi en direct entre emballeurs : l'app demande toutes les 2 à 3 secondes ce qui a changé.
// Chaque action d'emballage (app ou page web) met à jour Order.updatedAt, qui est indexé.
import { z } from "zod";

import prisma from "@/lib/prisma";

import { describePackingOrders, requirePacker } from "./api";

export const liveSchema = z.object({
  since: z.iso.datetime().optional(),
  /** Commande ouverte à l'écran : signalée aux autres emballeurs. */
  viewing: z.string().min(1).max(60).optional(),
});

// Une transaction lente peut valider après coup une date antérieure au dernier passage.
const OVERLAP_MS = 5_000;
const MAX_GAP_MS = 5 * 60_000;
const MAX_CHANGES = 150;
const PRESENCE_MS = 9_000;

// Présence en mémoire : perdue au redémarrage, rétablie au passage suivant.
const presence = new Map<string, { name: string; orderId: string; at: number }>();

export async function getLiveChanges({ since, viewing }: z.infer<typeof liveSchema>) {
  const packer = await requirePacker();
  const now = Date.now();
  if (viewing) presence.set(packer.id, { name: packer.name, orderId: viewing, at: now });
  else presence.delete(packer.id);
  for (const [id, entry] of presence) if (now - entry.at > PRESENCE_MS) presence.delete(id);
  const others = [...presence].filter(([id]) => id !== packer.id).map(([, { orderId, name }]) => ({ orderId, name }));

  const base = { at: new Date(now).toISOString(), presence: others, orders: [], gone: [] as string[], stock: [], reload: false };
  if (!since) return base;
  if (now - Date.parse(since) > MAX_GAP_MS) return { ...base, reload: true };

  const gt = new Date(Date.parse(since) - OVERLAP_MS);
  const [changed, movements] = await Promise.all([
    prisma.order.findMany({ where: { updatedAt: { gt } }, select: { id: true }, take: MAX_CHANGES + 1 }),
    prisma.stockMovement.findMany({ where: { createdAt: { gt } }, select: { variantId: true }, distinct: ["variantId"], take: MAX_CHANGES + 1 }),
  ]);
  if (changed.length > MAX_CHANGES || movements.length > MAX_CHANGES) return { ...base, reload: true };
  const [orders, variants] = await Promise.all([
    changed.length ? describePackingOrders(changed.map(({ id }) => id)) : [],
    movements.length
      ? prisma.productVariant.findMany({
          where: { id: { in: movements.map(({ variantId }) => variantId) } },
          select: { productId: true, size: true, color: true, stockLevels: { select: { id: true, position: true, quantity: true, warehouse: { select: { name: true } } } } },
        })
      : [],
  ]);
  const kept = new Set(orders.map((order) => order.id));
  return {
    ...base,
    orders,
    // Partie en livraison, annulée ou supprimée : elle quitte la liste.
    gone: changed.map(({ id }) => id).filter((id) => !kept.has(id)),
    stock: variants.map(({ productId, size, color, stockLevels }) => ({
      productId, size, color,
      levels: stockLevels.map((level) => ({ id: level.id, warehouse: level.warehouse.name, position: level.position, quantity: level.quantity })),
    })),
  };
}
