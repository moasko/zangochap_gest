// T-029 : règles d'affichage pures de la page « Commandes récupérées ».

import { STATUS_LABELS } from "@/lib/constants";
import { isRecovered, RELAUNCH_STATUSES } from "./recovery";
import type { RecoveryRow } from "./recovery-stats.server";

/** recovered : livrée ; back : revenue ou indisponible, à relancer ; progress : dans le circuit. */
export type RecoveryOutcome = "recovered" | "progress" | "back" | "cancelled";
export type RecoveryTab = "all" | RecoveryOutcome;

export function outcomeOf(status: string): RecoveryOutcome {
  const value = status.toUpperCase();
  if (isRecovered(value)) return "recovered";
  if (value === "CANCELLED") return "cancelled";
  return RELAUNCH_STATUSES.includes(value) ? "back" : "progress";
}

export const RECOVERY_TABS: { key: RecoveryTab; label: string }[] = [
  { key: "all", label: "Toutes" },
  { key: "recovered", label: "Récupérées" },
  { key: "progress", label: "En cours" },
  { key: "back", label: "À relancer" },
  { key: "cancelled", label: "Annulées" },
];

/** Ces statuts manquent dans STATUS_LABELS, utilisé ailleurs : complétés ici seulement. */
export const statusLabel = (status: string) =>
  ({ RETURNED: "Retournée", PARTIALLY_DELIVERED: "Livrée en partie" } as Record<string, string>)[status] || STATUS_LABELS[status] || status;

export type RecoveryViewFilters = { search: string; commercial: string; orderCommercial: string; fromStatus: string };

export const recovererKey = (row: RecoveryRow) => row.recoveryCommercialId || `name:${row.recoveryCommercialName.trim()}`;
export const orderCommercialKey = (row: RecoveryRow) => row.orderCommercialId || (row.orderCommercialName ? `name:${row.orderCommercialName.trim()}` : "");

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const digits = (text: string | null) => (text || "").replace(/\D/g, "");

export function matchesRecovery(row: RecoveryRow, filters: RecoveryViewFilters) {
  if (filters.commercial && recovererKey(row) !== filters.commercial) return false;
  if (filters.orderCommercial && orderCommercialKey(row) !== filters.orderCommercial) return false;
  if (filters.fromStatus && row.fromStatus !== filters.fromStatus) return false;
  const term = fold(filters.search.trim());
  if (!term) return true;
  if (fold(`${row.ref || ""} ${row.customerName} ${row.note || ""}`).includes(term)) return true;
  // Téléphone tapé avec ou sans espaces ; une référence (« CD0123 ») n'est pas un numéro.
  const phone = /^[\d\s+().-]+$/.test(term) ? digits(term) : "";
  return phone.length >= 3 && [row.customerPhone, row.customerPhone2].some((value) => digits(value).includes(phone));
}

export type CommercialScore = { key: string; name: string; total: number; recovered: number; amount: number; pending: number; back: number };

/** Classement par commercial intervenant : livrées d'abord, puis montant encaissé. */
export function scoreCommercials(rows: RecoveryRow[]): CommercialScore[] {
  const scores = new Map<string, CommercialScore>();
  for (const row of rows) {
    const key = recovererKey(row);
    const score = scores.get(key) || { key, name: row.recoveryCommercialName.trim(), total: 0, recovered: 0, amount: 0, pending: 0, back: 0 };
    const outcome = outcomeOf(row.status);
    score.total += 1;
    if (outcome === "recovered") { score.recovered += 1; score.amount += row.amount; }
    if (outcome === "progress") score.pending += 1;
    if (outcome === "back") score.back += 1;
    scores.set(key, score);
  }
  return [...scores.values()].sort((a, b) => b.recovered - a.recovered || b.amount - a.amount || b.total - a.total || a.name.localeCompare(b.name, "fr"));
}

/** Raccourcis de période (Abidjan = UTC). */
export function recoveryPeriods(now = new Date()) {
  const at = (month: number, day: number) => new Date(Date.UTC(now.getUTCFullYear(), month, day)).toISOString().slice(0, 10);
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  const today = at(month, day);
  return [
    { label: "Tout", from: "", to: "" },
    { label: "Aujourd'hui", from: today, to: today },
    { label: "7 jours", from: at(month, day - 6), to: today },
    { label: "Ce mois", from: at(month, 1), to: today },
    { label: "Mois dernier", from: at(month - 1, 1), to: at(month, 0) },
  ];
}
