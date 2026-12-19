"use server";

// T-029 : déclarer qu'une commande retournée ou reprogrammée a été récupérée
// grâce à un commercial. Tout le call center peut la déclarer ; seuls un
// administrateur ou un développeur peuvent ensuite la corriger ou la retirer.
// Une commande retournée, reprogrammée, en repro-dispo ou indisponible est en plus
// relancée avec la même référence (Confirmée, puis collecte, emballage, livraison).
// Chaque changement est tracé dans l'historique de la commande.
// Les erreurs attendues sont renvoyées comme données (Next.js masque en
// production le message des erreurs jetées par une Server Action).

import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getSession } from "@/modules/auth/actions";
import { revalidatePath } from "next/cache";
import { triggerAutomations } from "@/modules/automations/engine";
import { STATUS_LABELS } from "@/lib/constants";
import {
  canManageRecovery,
  isRecoveryEligible,
  RECOVERY_NOTE_MAX,
  RECOVERY_ROLES,
  RELAUNCH_ENTRY,
  relaunchPlan,
  relaunchType,
  reprogrammedRefs,
  type RelaunchPlan,
} from "../recovery";
import { parseReprogrammingDate } from "../types/reprogramming";
import { autoAssignAtConfirmation } from "./auto-assign-on-confirm";
import { restoreStockForOrder } from "./stock";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;
type Failure = { success: false; error: string };

export type RecoveryInfo = {
  commercialId: string | null;
  commercialName: string;
  interventionAt: string;
  note: string | null;
  fromStatus: string;
  createdByName: string | null;
  updatedByName: string | null;
  updatedAt: string;
};

export type RecoveryCommercial = { id: string; name: string };

export type RecoveryInput = {
  commercialId: string;
  /** Date d'intervention, AAAA-MM-JJ. */
  interventionDate: string;
  note?: string | null;
  /** Nouvelle date de livraison, AAAA-MM-JJ : obligatoire quand la commande est relancée. */
  deliveryDate?: string | null;
};

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function findOrder(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      ref: true,
      status: true,
      type: true,
      history: true,
      deletedAt: true,
      commercialId: true,
      createdAt: true,
      updatedAt: true,
      settlementId: true,
      stockDecremented: true,
      recovery: true,
      items: {
        select: {
          id: true, name: true, productId: true, variantId: true, size: true, color: true, qty: true,
          isCustom: true, isGift: true, isDelivered: true,
        },
      },
    },
  });
}

type LoadedOrder = NonNullable<Awaited<ReturnType<typeof findOrder>>>;

async function loadOrder(orderId: string): Promise<{ success: true; session: Session; order: LoadedOrder } | Failure> {
  const session = await getSession();
  if (!session) return { success: false, error: "Session expirée. Veuillez vous reconnecter." };
  if (!RECOVERY_ROLES.includes(String(session.role).toLowerCase())) {
    return { success: false, error: "Seuls les commerciaux et les administrateurs peuvent déclarer une récupération." };
  }
  const order = await findOrder(orderId);
  if (!order || order.deletedAt) return { success: false, error: "Commande introuvable." };
  // Tout le call center peut déclarer la récupération de n'importe quelle commande,
  // pas seulement celle qu'il a enregistrée.
  if (!isRecoveryEligible({ status: order.status, type: order.type, history: order.history, hasRecovery: Boolean(order.recovery) })) {
    return { success: false, error: "Une commande annulée ne peut pas être déclarée récupérée." };
  }
  return { success: true, session, order };
}

/** Effet de « Récupérer » : relance, simple note, ou refus. */
async function planFor(order: LoadedOrder): Promise<RelaunchPlan> {
  const refs = reprogrammedRefs(order.history);
  const active = refs.length
    ? await prisma.order.findFirst({
      where: { ref: { in: refs }, deletedAt: null, status: { notIn: ["CANCELLED", "RETURNED"] } },
      select: { ref: true },
    })
    : null;
  return relaunchPlan(order, active?.ref);
}

function toInfo(recovery: NonNullable<LoadedOrder["recovery"]>): RecoveryInfo {
  return {
    commercialId: recovery.commercialId,
    commercialName: recovery.commercialName,
    interventionAt: recovery.interventionAt.toISOString(),
    note: recovery.note,
    fromStatus: recovery.fromStatus,
    createdByName: recovery.createdByName,
    updatedByName: recovery.updatedByName,
    updatedAt: recovery.updatedAt.toISOString(),
  };
}

async function listCommercials(): Promise<RecoveryCommercial[]> {
  const users = await prisma.user.findMany({
    where: { role: { in: ["COMMERCIAL", "ADMIN"] } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return users.map((user) => ({ id: user.id, name: user.name.trim() }));
}

export async function getOrderRecovery(orderId: string): Promise<
  | { success: true; recovery: RecoveryInfo | null; commercials: RecoveryCommercial[]; orderCommercialId: string | null; canManage: boolean; plan: RelaunchPlan }
  | Failure
> {
  const loaded = await loadOrder(orderId);
  if (!loaded.success) return loaded;
  return {
    success: true,
    recovery: loaded.order.recovery ? toInfo(loaded.order.recovery) : null,
    commercials: await listCommercials(),
    orderCommercialId: loaded.order.commercialId,
    canManage: canManageRecovery(loaded.session.role),
    plan: await planFor(loaded.order),
  };
}

function formatDay(date: Date) {
  return date.toLocaleDateString("fr-FR", { timeZone: "UTC" });
}

function describe(recovery: { commercialName: string; interventionAt: Date; note: string | null }) {
  return `${recovery.commercialName.trim()}, intervention le ${formatDay(recovery.interventionAt)}${recovery.note ? ` (« ${recovery.note} »)` : ""}`;
}

async function appendHistory(tx: Prisma.TransactionClient, orderId: string, entry: Record<string, string>) {
  // Relu dans la transaction pour ne pas écraser une entrée ajoutée entre-temps.
  const fresh = await tx.order.findUnique({ where: { id: orderId }, select: { history: true } });
  const history = Array.isArray(fresh?.history) ? [...(fresh.history as Prisma.JsonArray)] : [];
  await tx.order.update({ where: { id: orderId }, data: { history: [...history, entry] } });
}

class OrderChangedError extends Error {}

/**
 * Remet la commande au début du circuit, avec la même référence : Confirmée, articles
 * à emballer et à vérifier, étiquette à refaire, livreur retiré, nouvelle date.
 * Client, articles, prix, dépôt, notes et historique ne changent pas.
 */
async function relaunchOrder(
  tx: Prisma.TransactionClient,
  order: LoadedOrder,
  session: Session,
  deliveryDate: Date,
  recoveryEntry: Record<string, string>,
) {
  const day = `${String(deliveryDate.getDate()).padStart(2, "0")}/${String(deliveryDate.getMonth() + 1).padStart(2, "0")}/${deliveryDate.getFullYear()}`;
  const history = Array.isArray(order.history) ? [...(order.history as Prisma.JsonArray)] : [];
  history.push(recoveryEntry, {
    ...recoveryEntry,
    action: `${RELAUNCH_ENTRY} — statut avant : ${STATUS_LABELS[order.status] || order.status} ; nouvelle livraison le ${day}. Collecte et emballage à refaire.`,
  });

  // Verrou optimiste : rien n'est écrit si la commande a changé depuis sa lecture.
  const claimed = await tx.order.updateMany({
    where: { id: order.id, deletedAt: null, status: order.status, updatedAt: order.updatedAt, settlementId: null },
    data: {
      status: "CONFIRMED",
      type: relaunchType(order.type, order.ref),
      confirmedAt: new Date(),
      confirmedByName: session.name,
      deliveryDate,
      deliverymanId: null,
      deliverymanName: null,
      deliveredAt: null,
      amountReceived: null,
      returnReason: null,
      isCommercialContacted: false,
      packedBy: null,
      packedByName: null,
      packedAt: null,
      isLabeled: false,
      labeledAt: null,
      labeledByName: null,
      stockDecremented: false,
      history: history as Prisma.InputJsonArray,
    },
  });
  if (claimed.count !== 1) throw new OrderChangedError("La commande vient d'être modifiée par quelqu'un d'autre. Rechargez la page puis réessayez.");

  await tx.orderItem.updateMany({
    where: { orderId: order.id },
    data: { packingStatus: "PENDING", isVerified: false, verifiedAt: null },
  });
  // Repro-dispo : le colis était encore compté comme sorti. Il ressortira à l'emballage.
  if (order.stockDecremented) await restoreStockForOrder(order, session, "RETURN", tx);
}

/** Même suite qu'une confirmation normale ; n'annule jamais la relance en cas d'échec. */
async function afterRelaunch(orderId: string, fromStatus: string, session: Session) {
  try {
    const updated = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (updated) await triggerAutomations({ type: "order.status_changed", order: updated, fromStatus, toStatus: "CONFIRMED" });
  } catch (error) {
    console.error("[recovery] automatisations :", error instanceof Error ? error.message : error);
  }
  await autoAssignAtConfirmation(orderId, session);
}

function refresh() {
  try {
    revalidatePath("/zangochap-manager/orders");
    revalidatePath("/zangochap-manager/orders/recovered");
    revalidatePath("/zangochap-manager/logistics");
    revalidatePath("/zangochap-manager/logistics/packing");
    revalidatePath("/zangochap-manager/logistics/collection");
    revalidatePath("/zangochap-manager/logistics/labels");
    revalidatePath("/zangochap-manager/logistics/verification");
    revalidatePath("/zangochap-manager/admin/delivery");
    revalidatePath("/zangochap-manager/admin/delivery/settlement");
    revalidatePath("/zangochap-manager/dashboard");
    revalidatePath("/zangochap-rider");
  } catch {
    // Hors contexte de requête (scripts).
  }
}

export async function saveOrderRecovery(orderId: string, input: RecoveryInput): Promise<{ success: true; changed: boolean; relaunched: boolean } | Failure> {
  const loaded = await loadOrder(orderId);
  if (!loaded.success) return loaded;
  const { session, order } = loaded;
  if (order.recovery && !canManageRecovery(session.role)) {
    return { success: false, error: "Cette récupération est déjà saisie. Seul un administrateur peut la modifier." };
  }

  const commercialId = String(input?.commercialId || "");
  if (!commercialId) return { success: false, error: "Choisissez le commercial qui a récupéré la commande." };
  const commercial = await prisma.user.findUnique({ where: { id: commercialId }, select: { id: true, name: true, role: true } });
  if (!commercial || !["COMMERCIAL", "ADMIN"].includes(commercial.role)) {
    return { success: false, error: "Commercial introuvable." };
  }

  const day = String(input?.interventionDate || "");
  if (!DAY_PATTERN.test(day)) return { success: false, error: "Indiquez la date de l'intervention." };
  const interventionAt = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(interventionAt.getTime())) return { success: false, error: "Date d'intervention invalide." };
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  if (interventionAt > todayUtc) return { success: false, error: "La date d'intervention ne peut pas être dans le futur." };
  const createdDay = new Date(Date.UTC(order.createdAt.getUTCFullYear(), order.createdAt.getUTCMonth(), order.createdAt.getUTCDate()));
  if (interventionAt < createdDay) return { success: false, error: "La date d'intervention est antérieure à la commande." };

  const note = String(input?.note || "").trim().slice(0, RECOVERY_NOTE_MAX) || null;
  const authorName = session.name || session.email || "Utilisateur";
  const previous = order.recovery;

  if (
    previous
    && previous.commercialId === commercial.id
    && previous.interventionAt.getTime() === interventionAt.getTime()
    && (previous.note || null) === note
  ) {
    return { success: true, changed: false, relaunched: false };
  }

  // Corriger une récupération déjà saisie ne relance jamais la commande.
  let deliveryDate: Date | null = null;
  if (!previous) {
    const plan = await planFor(order);
    if (plan.mode === "blocked") return { success: false, error: plan.reason };
    if ((plan.mode === "relaunch") !== Boolean(input.deliveryDate)) {
      return {
        success: false,
        error: plan.mode === "relaunch"
          ? "Choisissez la nouvelle date de livraison."
          : "La commande a changé de statut entre-temps. Fermez cette fenêtre puis réessayez.",
      };
    }
    if (plan.mode === "relaunch") {
      try {
        deliveryDate = parseReprogrammingDate(String(input.deliveryDate));
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Date de livraison invalide." };
      }
    }
  }

  const commercialName = commercial.name.trim();
  const next = { commercialName, interventionAt, note };
  try {
    await prisma.$transaction(async (tx) => {
      if (previous) {
        await tx.orderRecovery.update({
          where: { orderId: order.id },
          data: { commercialId: commercial.id, commercialName, interventionAt, note, updatedById: session.id, updatedByName: authorName },
        });
      } else {
        // create (et non upsert) : une saisie faite entre-temps ne doit pas être écrasée.
        await tx.orderRecovery.create({
          data: {
            orderId: order.id,
            commercialId: commercial.id,
            commercialName,
            interventionAt,
            note,
            fromStatus: order.status,
            createdById: session.id,
            createdByName: authorName,
            updatedById: session.id,
            updatedByName: authorName,
          },
        });
      }
      const entry = {
        at: new Date().toISOString(),
        action: previous
          ? `Récupération modifiée — ${describe(previous)} → ${describe(next)}`
          : `Récupérée par un commercial — ${describe(next)}`,
        by: session.email,
        byName: authorName,
      };
      if (deliveryDate) await relaunchOrder(tx, order, session, deliveryDate, entry);
      else await appendHistory(tx, order.id, entry);
    }, { timeout: 15_000 });
  } catch (error) {
    if (error instanceof OrderChangedError) return { success: false, error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return { success: false, error: "Cette récupération vient d'être saisie par quelqu'un d'autre. Rechargez la page." };
      if (error.code === "P2025") return { success: false, error: "Cette récupération vient d'être retirée. Rechargez la page." };
    }
    throw error;
  }

  if (deliveryDate) await afterRelaunch(order.id, order.status, session);
  refresh();
  return { success: true, changed: true, relaunched: Boolean(deliveryDate) };
}

export async function clearOrderRecovery(orderId: string): Promise<{ success: true } | Failure> {
  const loaded = await loadOrder(orderId);
  if (!loaded.success) return loaded;
  const { session, order } = loaded;
  if (!canManageRecovery(session.role)) return { success: false, error: "Seul un administrateur peut retirer une récupération." };
  if (!order.recovery) return { success: false, error: "Aucune récupération à retirer." };
  const previous = order.recovery;
  const authorName = session.name || session.email || "Utilisateur";

  await prisma.$transaction(async (tx) => {
    await tx.orderRecovery.delete({ where: { orderId: order.id } });
    await appendHistory(tx, order.id, {
      at: new Date().toISOString(),
      action: `Récupération retirée — était : ${describe(previous)}`,
      by: session.email,
      byName: authorName,
    });
  });

  refresh();
  return { success: true };
}
