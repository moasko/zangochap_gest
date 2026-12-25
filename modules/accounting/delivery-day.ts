import type { Prisma } from "@prisma/client";

// Jour comptable d'une livraison (decision du proprietaire, 25/12/2026) :
// l'argent compte le jour ou la livraison est VALIDEE (deliveredAt), pas le jour
// prevu (deliveryDate). Avant, une livraison en retard tombait dans une journee
// deja cloturee et n'entrait jamais en caisse.
//
// La regle ne vaut que pour les livraisons validees a partir de cette date. Les
// precedentes gardent le jour prevu : beaucoup sont deja comptees dans une session
// close et seraient sinon comptees une seconde fois.
export const REAL_DELIVERY_DAY_FROM = new Date(2026, 11, 28);

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// Chaque livraison validee appartient a UNE seule session : le decoupage se fait
// d'abord sur deliveredAt (avant / apres la bascule), puis sur le jour.
// deliveredAt est un texte ISO UTC : l'ordre du texte est celui du temps.
export function deliveriesOfAccountingDay(sessionDate: Date, from = REAL_DELIVERY_DAY_FROM): Prisma.OrderWhereInput {
  const day = new Date(sessionDate);
  const start = addDays(day, 0);
  const end = addDays(day, 1);
  const range = { gte: start, lt: end };
  const fromIso = from.toISOString();

  // Ancienne regle : deliveryDate, sinon lastDeliveryAttemptAt, sinon updatedAt.
  const planned: Prisma.OrderWhereInput = {
    AND: [
      { OR: [{ deliveredAt: null }, { deliveredAt: { lt: fromIso } }] },
      {
        OR: [
          { deliveryDate: range },
          { deliveryDate: null, lastDeliveryAttemptAt: range },
          { deliveryDate: null, lastDeliveryAttemptAt: null, updatedAt: range },
        ],
      },
    ],
  };
  // Le dimanche n'a pas de session : ses livraisons comptent le lundi, encore ouvert.
  if (end <= from || start.getDay() === 0) return planned;
  const realStart = start.getDay() === 1 ? addDays(day, -1) : start;
  const gte = (realStart < from ? from : realStart).toISOString();
  return { OR: [{ deliveredAt: { gte, lt: end.toISOString() } }, planned] };
}
