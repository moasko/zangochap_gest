// Chargement des missions d'un livreur : partage par l'espace web /zangochap-rider
// et par l'application livreur (/api/rider/v1). Lecture seule.
import type { Prisma } from "@prisma/client";

import type { RiderOrder } from "@/app/zangochap-rider/types";
import prisma from "@/lib/prisma";

export async function loadRiderOrders(user: { id: string }): Promise<RiderOrder[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setHours(23, 59, 59, 999);
  const historyStart = new Date(startOfDay);
  historyStart.setDate(historyStart.getDate() - 60);

  const completedStatuses = ["DELIVERED", "PARTIALLY_DELIVERED", "RETURNED", "CANCELLED", "REPRO_DISPO"] as const;
  const readyMissionStatuses = ["PACKED", "ON_DELIVERY"] as const;

  // Uniquement ce que l'ecran affiche : l'historique, volumineux, n'est pas lu.
  const orderSelect = {
    id: true, ref: true, customerName: true, customerPhone: true, customerPhone2: true, customerLocation: true,
    commune: true, total: true, deliveryFee: true, amountReceived: true, deliveredAt: true, discount: true,
    deliveryNote: true, notes: true, deliveryDate: true, lastDeliveryAttemptAt: true, lastDeliveryAttemptRiderId: true,
    lastDeliveryAttemptRiderName: true, lastDeliveryAttemptStatus: true, lastDeliveryAttemptReason: true, status: true,
    isCommercialContacted: true, returnReason: true, updatedAt: true, createdAt: true, settlementId: true,
    packedBy: true, packedByName: true,
    items: {
      select: {
        id: true, name: true, size: true, color: true, qty: true, price: true, emoji: true, image: true,
        isCustom: true, isGift: true, isDelivered: true, verifiedAt: true,
      },
    },
    commercial: { select: { name: true, phone: true } },
  } satisfies Prisma.OrderSelect;

  const [activeOrdersRaw, historyOrdersRaw, unsettledOrdersRaw] = await Promise.all([
    prisma.order.findMany({
      where: {
        deletedAt: null,
        deliverymanId: user.id,
        status: { in: [...readyMissionStatuses] },
        OR: [
          // Les missions en retard restent visibles jusqu'a leur cloture.
          { deliveryDate: { lte: endOfDay } },
          { deliveryDate: null },
        ],
      },
      orderBy: [
        { deliveryDate: "asc" },
        { updatedAt: "desc" },
      ],
      select: orderSelect,
    }),
    prisma.order.findMany({
      where: {
        deletedAt: null,
        OR: [
          {
            deliverymanId: user.id,
            status: { in: [...completedStatuses] },
            updatedAt: { gte: historyStart },
          },
          {
            lastDeliveryAttemptRiderId: user.id,
            status: { in: ["RETURNED", "CANCELLED", "REPRO_DISPO"] },
            updatedAt: { gte: historyStart },
          },
        ],
      },
      orderBy: [
        { updatedAt: "desc" },
        { status: "asc" },
      ],
      select: orderSelect,
      take: 300,
    }),
    prisma.order.findMany({
      where: { deletedAt: null, deliverymanId: user.id, status: { in: ["DELIVERED", "PARTIALLY_DELIVERED"] }, settlementId: null },
      select: orderSelect,
    }),
  ]);

  const ordersById = new Map(
    [...activeOrdersRaw, ...historyOrdersRaw, ...unsettledOrdersRaw].map((order) => [order.id, order]),
  );
  const ordersRaw = Array.from(ordersById.values());

  // Get all order IDs to fetch collection records
  const orderIds = ordersRaw.map(o => o.id);
  const collectionRecords = await prisma.collectionRecord.findMany({
    where: { orderId: { in: orderIds } },
    select: { orderId: true, by: true },
  });
  const collectorsByOrder = new Map<string, Set<string>>();
  for (const record of collectionRecords) {
    const ids = collectorsByOrder.get(record.orderId) ?? new Set<string>();
    ids.add(record.by);
    collectorsByOrder.set(record.orderId, ids);
  }

  // Get unique user IDs for packers and collectors to fetch their phones
  const packerIds = ordersRaw.map(o => o.packedBy).filter(Boolean) as string[];
  const collectorIds = collectionRecords.map(r => r.by);
  const allStaffIds = Array.from(new Set([...packerIds, ...collectorIds]));
  
  const staffUsers = await prisma.user.findMany({
    where: { OR: [{ id: { in: allStaffIds } }, { email: { in: allStaffIds } }] },
    select: { id: true, email: true, name: true, phone: true }
  });

  const staffMap = new Map(staffUsers.flatMap(u => [[u.id, u], [u.email, u]] as const));

  // Safe serialization for Client Components
  const orders: RiderOrder[] = ordersRaw.map(o => {
    const packerUser = o.packedBy ? staffMap.get(o.packedBy) : null;
    const collectors = Array.from(collectorsByOrder.get(o.id) ?? [])
      .map(id => staffMap.get(id))
      .filter(Boolean) as { name: string; phone: string | null }[];

    return {
      id: o.id,
      ref: o.ref || o.id,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerPhone2: o.customerPhone2,
      customerLocation: o.customerLocation,
      commune: o.commune,
      total: Number(o.total),
      deliveryFee: Number(o.deliveryFee),
      amountReceived: o.amountReceived ?? null,
      deliveredAt: o.deliveredAt,
      discount: Number(o.discount || 0),
      deliveryNote: o.deliveryNote,
      notes: o.notes,
      deliveryDate: o.deliveryDate?.toISOString() || null,
      lastDeliveryAttemptAt: o.lastDeliveryAttemptAt?.toISOString() || null,
      lastDeliveryAttemptRiderId: o.lastDeliveryAttemptRiderId,
      lastDeliveryAttemptRiderName: o.lastDeliveryAttemptRiderName,
      lastDeliveryAttemptStatus: o.lastDeliveryAttemptStatus,
      lastDeliveryAttemptReason: o.lastDeliveryAttemptReason,
      status: o.status,
      isCommercialContacted: o.isCommercialContacted,
      returnReason: o.returnReason,
      updatedAt: o.updatedAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
      settlementId: o.settlementId,
      items: o.items.map(i => ({
        id: i.id,
        name: i.name,
        size: i.size,
        color: i.color,
        qty: i.qty,
        price: Number(i.price),
        emoji: i.emoji,
        image: i.image,
        isCustom: i.isCustom,
        isGift: i.isGift,
        isDelivered: i.isDelivered,
        verifiedAt: i.verifiedAt?.toISOString() || null,
      })),
      commercial: o.commercial ? {
        name: o.commercial.name,
        phone: o.commercial.phone,
      } : null,
      packer: packerUser ? {
        name: packerUser.name,
        phone: packerUser.phone,
      } : (o.packedByName ? { name: o.packedByName, phone: null } : null),
      collectors: collectors,
    };
  });
  return orders;
}

/** Empreinte des missions : change des qu'une commande du livreur est ajoutee, retiree ou modifiee. */
export async function riderOrdersVersion(user: { id: string }) {
  const state = await prisma.order.aggregate({
    where: { deletedAt: null, OR: [{ deliverymanId: user.id }, { lastDeliveryAttemptRiderId: user.id }] },
    _count: { _all: true },
    _max: { updatedAt: true },
  });
  // Le jour fait partie de l'empreinte : les missions du lendemain apparaissent a minuit.
  return `${new Date().toDateString()}-${state._count._all}-${state._max.updatedAt?.getTime() ?? 0}`;
}
