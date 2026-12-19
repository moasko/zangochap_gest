"use server";

// T-029 : déclarer qu'une commande retournée ou reprogrammée a été récupérée
// grâce à un commercial. Tout le call center peut la déclarer ; seuls un
// administrateur ou un développeur peuvent ensuite la corriger ou la retirer.
// Chaque changement est tracé dans l'historique de la commande.
// Les erreurs attendues sont renvoyées comme données (Next.js masque en
// production le message des erreurs jetées par une Server Action).

import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getSession } from "@/modules/auth/actions";
import { revalidatePath } from "next/cache";
import { canManageRecovery, isRecoveryEligible, RECOVERY_NOTE_MAX, RECOVERY_ROLES } from "../recovery";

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
      recovery: true,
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
  | { success: true; recovery: RecoveryInfo | null; commercials: RecoveryCommercial[]; orderCommercialId: string | null; canManage: boolean }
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

function refresh() {
  try {
    revalidatePath("/zangochap-manager/orders");
    revalidatePath("/zangochap-manager/orders/recovered");
  } catch {
    // Hors contexte de requête (scripts).
  }
}

export async function saveOrderRecovery(orderId: string, input: RecoveryInput): Promise<{ success: true; changed: boolean } | Failure> {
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
    return { success: true, changed: false };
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
      await appendHistory(tx, order.id, {
        at: new Date().toISOString(),
        action: previous
          ? `Récupération modifiée — ${describe(previous)} → ${describe(next)}`
          : `Récupérée par un commercial — ${describe(next)}`,
        by: session.email,
        byName: authorName,
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return { success: false, error: "Cette récupération vient d'être saisie par quelqu'un d'autre. Rechargez la page." };
      if (error.code === "P2025") return { success: false, error: "Cette récupération vient d'être retirée. Rechargez la page." };
    }
    throw error;
  }

  refresh();
  return { success: true, changed: true };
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
