// Une seule commande par client et par jour (demande du proprietaire) : le meme client etait
// souvent enregistre deux fois, parfois par deux commerciaux, ce qui faussait les totaux.
import type { Prisma } from "@prisma/client";
import { getExpeditionDayRange } from "./expedition-day";

export class SameDayOrderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SameDayOrderError";
  }
}

const digits = (phone?: string | null) => String(phone || "").replace(/\D/g, "");

/** Meme numero avec ou sans indicatif. Les anciens numeros a 8 chiffres sont compares sur 8. */
export function samePhone(a?: string | null, b?: string | null) {
  const [x, y] = [digits(a), digits(b)];
  const length = Math.min(x.length, y.length) >= 10 ? 10 : 8;
  return x.length >= 8 && y.length >= 8 && x.slice(-length) === y.slice(-length);
}

/** Echange ou reprogrammation : suite d'une commande existante, pas un nouvel achat. */
export const isFollowUpRef = (ref?: string | null) => /^(ECHANGE|REPRO)/i.test(ref || "");

type PhonePair = { customerPhone?: string | null; customerPhone2?: string | null };
const phonesOf = (order: PhonePair) => [order.customerPhone, order.customerPhone2].filter((phone) => digits(phone).length >= 8);

/** Dans la transaction de creation : deux saisies simultanees du meme client passent l'une apres l'autre. */
export async function lockClientDay(tx: Prisma.TransactionClient, order: PhonePair) {
  const keys = [...new Set(phonesOf(order).map((phone) => digits(phone).slice(-8)))].sort();
  for (const key of keys) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`client-jour:${key}`}))`;
}

/** Refuse si ce client a deja une commande creee aujourd'hui (heure d'Abidjan), hors annulees et supprimees. */
export async function assertNoSameDayOrder(database: Prisma.TransactionClient, order: PhonePair, isPublic: boolean) {
  const phones = phonesOf(order);
  if (phones.length === 0) return;
  const today = await database.order.findMany({
    where: { deletedAt: null, status: { not: "CANCELLED" }, createdAt: getExpeditionDayRange() },
    select: { ref: true, customerPhone: true, customerPhone2: true, commercialName: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  const existing = today.find((candidate) => !isFollowUpRef(candidate.ref)
    && phonesOf(candidate).some((phone) => phones.some((other) => samePhone(phone, other))));
  if (!existing) return;
  if (isPublic) {
    throw new SameDayOrderError("Une commande a déjà été enregistrée aujourd'hui avec ce numéro. Pour la modifier ou ajouter un article, contactez notre service client.");
  }
  const time = existing.createdAt.toLocaleTimeString("fr-FR", { timeZone: "Africa/Abidjan", hour: "2-digit", minute: "2-digit" });
  throw new SameDayOrderError(
    `Ce client a déjà une commande aujourd'hui : ${existing.ref || "commande du site, à traiter"}, à ${time}${existing.commercialName ? `, par ${existing.commercialName}` : ""}. Modifiez cette commande au lieu d'en créer une autre.`,
  );
}
