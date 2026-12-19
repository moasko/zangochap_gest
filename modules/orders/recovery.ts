// T-029 : règles partagées (serveur et client) des commandes récupérées.
// Une commande retournée ou reprogrammée est « récupérée » quand un commercial
// a rappelé le client et qu'elle finit livrée.

/** Statuts d'une commande qui revient (retour, reprogrammation). */
export const RECOVERY_SOURCE_STATUSES = ["RETURNED", "REPROGRAMMED", "REPRO_DISPO"];

/** Statuts qui comptent la commande comme récupérée. */
export const RECOVERED_STATUSES = ["DELIVERED", "PARTIALLY_DELIVERED"];

/** Rôles autorisés (minuscules, comme dans la session), sur toute commande, quel que soit le commercial qui l'a enregistrée. */
export const RECOVERY_ROLES = ["commercial", "admin", "developer"];

/** Rôles qui peuvent modifier ou retirer une récupération déjà saisie (demande du propriétaire). */
export const RECOVERY_MANAGE_ROLES = ["admin", "developer"];

export function canManageRecovery(role: string | null | undefined) {
  return RECOVERY_MANAGE_ROLES.includes(String(role || "").toLowerCase());
}

export const RECOVERY_NOTE_MAX = 500;

/** Libellés des statuts « retour » tels qu'écrits dans Order.history par updateOrderStatus. */
const RETURN_HISTORY_LABELS = ["Retournée", "Reprogrammée", "Repro-dispo"];

type HistoryEntry = { at?: unknown; action?: unknown };

function historyEntries(history: unknown): HistoryEntry[] {
  return Array.isArray(history) ? (history as HistoryEntry[]) : [];
}

function isReturnEntry(entry: HistoryEntry) {
  const action = String(entry?.action || "");
  return RETURN_HISTORY_LABELS.some((label) => action.startsWith(`Statut : ${label}`))
    || action.startsWith("Report client au")
    || action.startsWith("Nouvelle commande reprogrammée créée");
}

/** Date du dernier retour ou de la dernière reprogrammation lue dans l'historique. */
export function lastReturnDate(history: unknown): string | null {
  let last: string | null = null;
  for (const entry of historyEntries(history)) {
    if (!isReturnEntry(entry)) continue;
    const at = new Date(String(entry.at || ""));
    if (!Number.isNaN(at.getTime()) && (!last || at.toISOString() > last)) last = at.toISOString();
  }
  return last;
}

export type RecoveryEligibilityOrder = {
  status?: string | null;
  type?: string | null;
  history?: unknown;
  hasRecovery?: boolean;
};

/**
 * Commande sur laquelle on peut déclarer une récupération : toute commande non
 * annulée (demande du propriétaire), ou une commande qui a déjà une récupération
 * (correction ou retrait). Elle ne compte comme récupérée qu'une fois livrée.
 */
export function isRecoveryEligible(order: RecoveryEligibilityOrder) {
  const status = String(order.status || "").toUpperCase();
  if (order.hasRecovery) return true;
  // Demande du propriétaire : toute commande non annulée, quel que soit son statut.
  return status !== "CANCELLED";
}

export function canRecordRecovery(role: string | null | undefined, order: RecoveryEligibilityOrder) {
  return RECOVERY_ROLES.includes(String(role || "").toLowerCase()) && isRecoveryEligible(order);
}

export function isRecovered(status: string | null | undefined) {
  return RECOVERED_STATUSES.includes(String(status || "").toUpperCase());
}

/** Montant encaissé d'une commande (même règle que les statistiques de performance). */
export function recoveredAmount(order: { amountReceived?: number | null; total: number; deliveryFee?: number | null; discount?: number | null }) {
  return Math.max(0, Number(order.amountReceived ?? (order.total + Number(order.deliveryFee || 0) - Number(order.discount || 0))));
}
