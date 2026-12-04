// T-027 : règles partagées (serveur et client) de la satisfaction par produit.
import type { OrderStatus } from "@prisma/client";

/** Statuts sur lesquels la satisfaction peut être saisie. */
export const SATISFACTION_STATUSES: OrderStatus[] = ["DELIVERED", "PARTIALLY_DELIVERED"];

/** Rôles autorisés (en minuscules, comme dans la session). Le commercial ne voit que ses commandes. */
export const SATISFACTION_ROLES = ["commercial", "admin", "developer"];

export const SATISFACTION_COMMENT_MAX = 500;

export function canRecordSatisfaction(role: string | null | undefined, status: string | null | undefined) {
  return SATISFACTION_ROLES.includes(String(role || "").toLowerCase())
    && SATISFACTION_STATUSES.includes(String(status || "") as OrderStatus);
}
