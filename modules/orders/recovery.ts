// T-029 : règles partagées (serveur et client) des commandes récupérées.
// Une commande retournée ou reprogrammée est « récupérée » quand un commercial
// a rappelé le client et qu'elle finit livrée.

/** Statuts d'une commande qui revient (retour, reprogrammation). */
export const RECOVERY_SOURCE_STATUSES = ["RETURNED", "REPROGRAMMED", "REPRO_DISPO"];

/**
 * Statuts depuis lesquels « Récupérer » relance la commande (même référence) :
 * elle repart en Confirmée, puis collecte, emballage et livraison.
 */
export const RELAUNCH_STATUSES = ["RETURNED", "REPROGRAMMED", "REPRO_DISPO", "UNAVAILABLE"];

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

export type RelaunchOrder = {
  status: string;
  settlementId?: string | null;
  items?: { isDelivered?: boolean | null }[];
};

/**
 * Effet de « Récupérer » sur la commande :
 * - relaunch : elle repart dans le circuit ;
 * - note : la récupération est seulement notée (reason dit pourquoi) ;
 * - blocked : la récupération est refusée.
 */
export type RelaunchPlan = { mode: "relaunch"; reason: null } | { mode: "note" | "blocked"; reason: string };

export function relaunchPlan(order: RelaunchOrder, activeReprogrammedRef?: string | null): RelaunchPlan {
  const status = order.status.toUpperCase();
  if (RELAUNCH_STATUSES.includes(status)) {
    if (activeReprogrammedRef) {
      return { mode: "blocked", reason: `Cette commande a déjà été reprogrammée : ${activeReprogrammedRef}. La relancer livrerait le client deux fois.` };
    }
    if (order.settlementId) {
      return { mode: "blocked", reason: "Cette commande est rattachée à un règlement livreur : elle ne peut pas être relancée." };
    }
    if (order.items?.some((item) => item.isDelivered === false)) {
      return { mode: "blocked", reason: "Une partie de cette commande a déjà été livrée : créez une nouvelle commande pour le reste." };
    }
    return { mode: "relaunch", reason: null };
  }
  if (isRecovered(status)) return { mode: "note", reason: "La commande est déjà livrée : la récupération est seulement notée." };
  if (status === "ON_DELIVERY") {
    return { mode: "note", reason: "Le livreur a encore le colis : la récupération est seulement notée. Pour refaire l'emballage, la commande doit d'abord être déclarée retournée." };
  }
  return { mode: "note", reason: "La commande est déjà dans le circuit : la récupération est seulement notée." };
}

const REPROGRAMMED_ENTRY = "Nouvelle commande reprogrammée créée : ";

/** Références des commandes REPRO… déjà créées à partir de celle-ci (lues dans l'historique). */
export function reprogrammedRefs(history: unknown): string[] {
  return historyEntries(history)
    .map((entry) => String(entry?.action || ""))
    .filter((action) => action.startsWith(REPROGRAMMED_ENTRY))
    .map((action) => action.slice(REPROGRAMMED_ENTRY.length).trim())
    .filter(Boolean);
}

/** Début de l'entrée d'historique qui ouvre un nouveau passage dans le circuit. */
export const RELAUNCH_ENTRY = "Relance après récupération";

function lastRelaunchIndex(entries: HistoryEntry[]) {
  for (let index = entries.length - 1; index >= 0; index--) {
    if (String(entries[index]?.action || "").startsWith(RELAUNCH_ENTRY)) return index;
  }
  return -1;
}

/**
 * Historique depuis la dernière relance (tout l'historique sinon). La collecte et
 * l'emballage le lisent pour ne pas reprendre « collecté » ou « indisponible » du
 * passage précédent.
 */
export function currentCycleHistory<T>(history: T[]): T[];
export function currentCycleHistory(history: unknown): unknown[];
export function currentCycleHistory(history: unknown): unknown[] {
  const entries = historyEntries(history);
  return entries.slice(lastRelaunchIndex(entries) + 1);
}

/** Date de la dernière relance, ou null si la commande n'a jamais été relancée. */
export function relaunchedAt(history: unknown): string | null {
  const entries = historyEntries(history);
  const index = lastRelaunchIndex(entries);
  return index < 0 ? null : String(entries[index].at || "") || null;
}

/** Type remis à la relance : « Repro-dispo » avait remplacé le type d'origine. */
export function relaunchType(type: string | null | undefined, ref: string | null | undefined) {
  if (type !== "Repro-dispo") return type ?? null;
  const value = String(ref || "").toUpperCase();
  if (value.startsWith("ECHANGE")) return "Echange";
  if (value.startsWith("REPRO")) return "Reprogrammé";
  return "Standard";
}

/** Montant encaissé d'une commande (même règle que les statistiques de performance). */
export function recoveredAmount(order: { amountReceived?: number | null; total: number; deliveryFee?: number | null; discount?: number | null }) {
  return Math.max(0, Number(order.amountReceived ?? (order.total + Number(order.deliveryFee || 0) - Number(order.discount || 0))));
}
