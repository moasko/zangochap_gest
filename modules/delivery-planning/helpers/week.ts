import { COMMUNES } from "@/lib/constants";
import {
  DEFAULT_WORK_DAYS,
  getRiderAvailability,
  type RiderAbsence,
  type RiderPlanning,
} from "../types";

// Regles pures de l'ecran Planning : etat d'un livreur un jour donne, couverture des communes.

export type PlanningRider = {
  id: string;
  name: string;
  recentCount: number;
  lastDelivery: string | null;
  recentlyActive: boolean;
  planning: RiderPlanning | null;
};

export const COMMUNE_NAMES = Object.keys(COMMUNES).sort((a, b) => a.localeCompare(b, "fr"));
export const BASE_PLANNING: RiderPlanning = { inDispatch: true, workDays: DEFAULT_WORK_DAYS, absences: [], fixedCommunes: [], capacity: null };

/** present : planning ; auto : propose selon son activite ; idle : compte sans activite ni planning. */
export type DayState = "present" | "auto" | "rest" | "absent" | "out" | "idle";

export const isTeam = (rider: PlanningRider) => Boolean(rider.planning) || rider.recentlyActive;

export const absenceOn = (planning: RiderPlanning | null, date: string) =>
  planning?.absences.find((item) => item.from <= date && date <= item.to);

export const isPresent = (rider: PlanningRider, date: string) =>
  getRiderAvailability(rider.planning || undefined, date, rider.recentlyActive).present;

/** Meme decision que le moteur (`getRiderAvailability`), detaillee pour l'affichage. */
export function dayState(rider: PlanningRider, date: string): DayState {
  const { planning } = rider;
  if (isPresent(rider, date)) return planning ? "present" : "auto";
  if (!planning) return "idle";
  if (!planning.inDispatch) return "out";
  return absenceOn(planning, date) ? "absent" : "rest";
}

export const assignedTo = (riders: PlanningRider[], commune: string) =>
  riders.filter((rider) => rider.planning?.fixedCommunes.includes(commune));

/**
 * Communes dont tous les livreurs affectes manquent : le moteur n'y envoie alors personne d'autre.
 * Un jour ou aucun livreur planifie ne travaille (dimanche en general) n'est pas signale.
 */
export function uncoveredCommunes(riders: PlanningRider[], date: string): string[] {
  const weekDay = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  const planned = riders.filter((rider) => rider.planning?.inDispatch);
  if (!planned.some((rider) => rider.planning!.workDays.includes(weekDay))) return [];
  return COMMUNE_NAMES.filter((commune) => {
    const team = assignedTo(riders, commune);
    return team.length > 0 && !team.some((rider) => isPresent(rider, date));
  });
}

function shift(date: string, days: number) {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** Rend un livreur present un seul jour, sans toucher au reste de son absence. */
export function removeAbsenceDay(absences: RiderAbsence[], date: string, newId: () => string): RiderAbsence[] {
  return absences.flatMap((item) => {
    if (date < item.from || date > item.to) return [item];
    const parts: RiderAbsence[] = [];
    if (item.from < date) parts.push({ ...item, to: shift(date, -1) });
    if (date < item.to) parts.push({ ...item, id: parts.length ? newId() : item.id, from: shift(date, 1) });
    return parts;
  });
}

/** Comparaison independante de l'ordre des communes et des jours. */
export function samePlanning(a: RiderPlanning, b: RiderPlanning) {
  const key = (p: RiderPlanning) => JSON.stringify([
    p.inDispatch, [...p.workDays].sort(), [...p.fixedCommunes].sort(), p.capacity,
    p.absences.map((x) => [x.from, x.to, x.reason]).sort(),
  ]);
  return key(a) === key(b);
}
