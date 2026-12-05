"use server";

// T-027 : satisfaction du client par produit, saisie après la livraison.
// Les erreurs attendues sont renvoyées comme données : en production, Next.js
// masque le message des erreurs jetées par une Server Action.

import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getSession } from "@/modules/auth/actions";
import { revalidatePath } from "next/cache";
import {
  SATISFACTION_COMMENT_MAX,
  SATISFACTION_ROLES,
  SATISFACTION_STATUSES,
} from "../satisfaction";

export type SatisfactionLine = {
  orderItemId: string;
  productId: string | null;
  name: string;
  size: string;
  color: string;
  qty: number;
  image: string | null;
  isGift: boolean;
  isDelivered: boolean;
  satisfaction: {
    satisfied: boolean;
    comment: string | null;
    authorName: string | null;
    createdAt: string;
    updatedByName: string | null;
    updatedAt: string;
  } | null;
};

export type SatisfactionInput = {
  orderItemId: string;
  satisfied: boolean;
  comment?: string | null;
};

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;
type Failure = { success: false; error: string };

async function loadOrderForSatisfaction(orderId: string): Promise<
  | { success: true; session: Session; order: NonNullable<Awaited<ReturnType<typeof findOrder>>> }
  | Failure
> {
  const session = await getSession();
  if (!session) return { success: false, error: "Session expirée. Veuillez vous reconnecter." };
  if (!SATISFACTION_ROLES.includes(String(session.role).toLowerCase())) {
    return { success: false, error: "Seuls les commerciaux et les administrateurs peuvent saisir la satisfaction client." };
  }
  const order = await findOrder(orderId);
  if (!order || order.deletedAt) return { success: false, error: "Commande introuvable." };
  // Tout le call center peut saisir l'avis sur n'importe quelle commande livrée,
  // pas seulement le commercial qui l'a enregistrée.
  if (!SATISFACTION_STATUSES.includes(order.status)) {
    return { success: false, error: "La satisfaction ne peut être saisie que sur une commande livrée." };
  }
  return { success: true, session, order };
}

function findOrder(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { satisfaction: true } } },
  });
}

export async function getOrderSatisfaction(orderId: string): Promise<{ success: true; lines: SatisfactionLine[] } | Failure> {
  const loaded = await loadOrderForSatisfaction(orderId);
  if (!loaded.success) return loaded;

  const lines = loaded.order.items.map((item) => ({
    orderItemId: item.id,
    productId: item.productId,
    name: item.name,
    size: item.size,
    color: item.color,
    qty: item.qty,
    image: item.image,
    isGift: item.isGift,
    isDelivered: item.isDelivered,
    satisfaction: item.satisfaction
      ? {
        satisfied: item.satisfaction.satisfied,
        comment: item.satisfaction.comment,
        authorName: item.satisfaction.authorName,
        createdAt: item.satisfaction.createdAt.toISOString(),
        updatedByName: item.satisfaction.updatedByName,
        updatedAt: item.satisfaction.updatedAt.toISOString(),
      }
      : null,
  }));
  return { success: true, lines };
}

function answerLabel(satisfied: boolean) {
  return satisfied ? "satisfait" : "non satisfait";
}

export async function saveOrderSatisfaction(
  orderId: string,
  entries: SatisfactionInput[],
): Promise<{ success: true; saved: number; unchanged: number } | Failure> {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { success: false, error: "Cochez au moins un produit." };
  }
  const loaded = await loadOrderForSatisfaction(orderId);
  if (!loaded.success) return loaded;
  const { session, order } = loaded;

  const itemsById = new Map(order.items.map((item) => [item.id, item]));
  const seen = new Set<string>();
  for (const entry of entries) {
    const item = itemsById.get(entry?.orderItemId);
    if (!item) return { success: false, error: "Un produit ne fait pas partie de cette commande." };
    if (!item.isDelivered) return { success: false, error: `« ${item.name} » n'a pas été livré : pas d'avis possible.` };
    if (seen.has(item.id)) return { success: false, error: `« ${item.name} » est en double.` };
    if (typeof entry.satisfied !== "boolean") return { success: false, error: `Indiquez si le client est satisfait de « ${item.name} ».` };
    seen.add(item.id);
  }

  const authorName = session.name || session.email || "Utilisateur";
  const now = new Date().toISOString();
  const historyEntries: Array<Record<string, string>> = [];
  let saved = 0;
  let unchanged = 0;

  await prisma.$transaction(async (tx) => {
    for (const entry of entries) {
      const item = itemsById.get(entry.orderItemId)!;
      const comment = String(entry.comment || "").trim().slice(0, SATISFACTION_COMMENT_MAX) || null;
      const previous = item.satisfaction;
      if (previous && previous.satisfied === entry.satisfied && (previous.comment || null) === comment) {
        unchanged += 1;
        continue;
      }

      await tx.productSatisfaction.upsert({
        where: { orderItemId: item.id },
        create: {
          orderId: order.id,
          orderItemId: item.id,
          productId: item.productId,
          satisfied: entry.satisfied,
          comment,
          authorId: session.id,
          authorName,
        },
        // L'auteur de la première saisie est conservé ; on note qui a modifié.
        update: { satisfied: entry.satisfied, comment, updatedById: session.id, updatedByName: authorName },
      });
      saved += 1;

      const label = `${item.name}${item.size ? ` (${item.size}${item.color ? `/${item.color}` : ""})` : ""}`;
      const action = previous
        ? `Satisfaction client modifiée — ${label} : ${answerLabel(previous.satisfied)}${previous.comment ? ` (« ${previous.comment} »)` : ""} → ${answerLabel(entry.satisfied)}${comment ? ` (« ${comment} »)` : ""}`
        : `Satisfaction client — ${label} : ${answerLabel(entry.satisfied)}${comment ? ` (« ${comment} »)` : ""}`;
      historyEntries.push({ at: now, action, by: session.email, byName: authorName });
    }

    if (historyEntries.length > 0) {
      // Relu dans la transaction pour ne pas écraser une entrée ajoutée entre-temps.
      const fresh = await tx.order.findUnique({ where: { id: order.id }, select: { history: true } });
      const history = Array.isArray(fresh?.history) ? [...(fresh.history as Prisma.JsonArray)] : [];
      await tx.order.update({ where: { id: order.id }, data: { history: [...history, ...historyEntries] } });
    }
  });

  try {
    revalidatePath("/zangochap-manager/orders");
  } catch {
    // Hors contexte de requête (scripts).
  }
  return { success: true, saved, unchanged };
}
