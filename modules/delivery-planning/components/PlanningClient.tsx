"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CalendarDays, Check, ChevronLeft, ChevronRight, MapPin, Search, X } from "lucide-react";
import { getInitials } from "@/lib/constants";
import { useToast } from "@/components/Toast";
import { reloadOnStaleServerAction } from "@/lib/stale-server-action";
import { ConfirmDialog } from "@/app/zangochap-manager/admin/delivery/DeliveryDialogs";
import { parseKey, plural, shiftKey, shortDay } from "@/app/zangochap-manager/admin/delivery/delivery-utils";
import { resetRiderPlanning, saveRiderPlanning, setAutoAssignOnConfirm } from "@/modules/delivery-planning/actions";
import type { RiderPlanning } from "@/modules/delivery-planning/types";
import { COMMUNE_NAMES, absenceOn, assignedTo, dayState, isPresent, isTeam, uncoveredCommunes, type DayState, type PlanningRider } from "../helpers/week";
import { CommuneDialog, DayDialog, RiderDrawer, Switch } from "./PlanningDialogs";
import "@/app/zangochap-manager/admin/delivery/delivery-screen.css";
import "./planning.css";

type Overview = Awaited<ReturnType<typeof import("@/modules/delivery-planning/actions").getDeliveryPlanningOverview>>;

/** Actions remplacables pour l'apercu local fictif ; par defaut les Server Actions. */
export type PlanningActions = {
  save: typeof saveRiderPlanning;
  reset: typeof resetRiderPlanning;
  setAuto: typeof setAutoAssignOnConfirm;
};

type Dialog =
  | { kind: "day"; riderId: string; date: string }
  | { kind: "rider"; riderId: string }
  | { kind: "commune"; commune: string }
  | { kind: "auto" }
  | null;

const STATE_LABEL: Record<DayState, string> = {
  present: "Présent", auto: "Proposé d'office", rest: "Repos", absent: "Absent", out: "Hors répartition", idle: "Sans activité",
};

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const dayName = (key: string) => parseKey(key).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
const dayNumber = (key: string) => parseKey(key).getDate();
const dayMonth = (key: string) => parseKey(key).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

export default function PlanningClient({ initial, actions }: { initial: Overview; actions?: Partial<PlanningActions> }) {
  const saveAction = actions?.save ?? saveRiderPlanning;
  const resetAction = actions?.reset ?? resetRiderPlanning;
  const setAutoAction = actions?.setAuto ?? setAutoAssignOnConfirm;
  const { today, tomorrow } = initial;

  const [riders, setRiders] = useState<PlanningRider[]>(initial.riders);
  const [autoOnConfirm, setAutoOnConfirm] = useState(initial.autoAssignOnConfirm);
  const [view, setView] = useState<"semaine" | "communes">("semaine");
  const [week, setWeek] = useState(0);
  const [search, setSearch] = useState("");
  const [showDormant, setShowDormant] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, startTransition] = useTransition();
  const { showToast } = useToast();

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => shiftKey(today, week * 7 + index)), [today, week]);
  const gaps = useMemo(() => days.map((date) => ({ date, communes: uncoveredCommunes(riders, date) })).filter((item) => item.communes.length > 0), [days, riders]);
  // Regroupe par commune : « Cocody : sam. 26, lun. 28 ».
  const gapsByCommune = COMMUNE_NAMES
    .map((commune) => ({ commune, dates: gaps.filter((gap) => gap.communes.includes(commune)).map((gap) => gap.date) }))
    .filter((item) => item.dates.length > 0);
  const team = riders.filter(isTeam);
  const dormant = riders.length - team.length;
  const term = fold(search.trim());
  const visible = riders.filter((rider) => (term
    ? fold(rider.name).includes(term) || rider.planning?.fixedCommunes.some((commune) => fold(commune).includes(term))
    : showDormant || isTeam(rider)));
  const communes = COMMUNE_NAMES.filter((commune) => !term || fold(commune).includes(term) || assignedTo(riders, commune).some((rider) => fold(rider.name).includes(term)))
    .sort((a, b) => Number(assignedTo(riders, b).length > 0) - Number(assignedTo(riders, a).length > 0));
  const current = dialog && "riderId" in dialog ? riders.find((rider) => rider.id === dialog.riderId) : undefined;

  const setPlanning = (id: string, planning: RiderPlanning | null) => setRiders((list) => list.map((rider) => (rider.id === id ? { ...rider, planning } : rider)));

  const run = (task: () => Promise<void>) => startTransition(async () => {
    try {
      await task();
    } catch (error: unknown) {
      if (reloadOnStaleServerAction(error)) return;
      showToast(error instanceof Error ? error.message : "Enregistrement impossible", "error");
    }
  });

  const saveRiders = (changes: { rider: PlanningRider; planning: RiderPlanning }[], message: string) => run(async () => {
    // Un livreur apres l'autre : en cas d'echec, ceux deja enregistres restent affiches comme tels.
    for (const { rider, planning } of changes) {
      const result = await saveAction(rider.id, planning);
      if (!result.success) {
        showToast(changes.length > 1 ? `${rider.name} : ${result.error}` : result.error, "error");
        return;
      }
      setPlanning(rider.id, result.planning);
    }
    setDialog(null);
    showToast(message, "success");
  });

  const resetRider = (rider: PlanningRider) => run(async () => {
    const result = await resetAction(rider.id);
    if (!result.success) return showToast(result.error, "error");
    setPlanning(rider.id, null);
    setDialog(null);
    showToast(`Planning de ${rider.name} supprimé`, "success");
  });

  const setAuto = (enabled: boolean) => run(async () => {
    const result = await setAutoAction(enabled);
    if (!result.success) return showToast(result.error, "error");
    setAutoOnConfirm(result.enabled);
    setDialog(null);
    showToast(result.enabled ? "Attribution dès la confirmation activée" : "Attribution dès la confirmation désactivée", "success");
  });

  const openDay = (rider: PlanningRider, date: string, state: DayState) => setDialog(
    state === "present" || state === "auto" || state === "absent" ? { kind: "day", riderId: rider.id, date } : { kind: "rider", riderId: rider.id },
  );

  return (
    <div className="content animate-fade-in dl plan">
      <div className="dl-top">
        <div className="dl-segment dl-views" role="group" aria-label="Affichage">
          <button type="button" aria-pressed={view === "semaine"} onClick={() => setView("semaine")}><CalendarDays size={16} aria-hidden /> Semaine</button>
          <button type="button" aria-pressed={view === "communes"} onClick={() => setView("communes")}><MapPin size={16} aria-hidden /> Communes</button>
        </div>
        <Link href="/zangochap-manager/admin/delivery" className="dl-btn plan-back"><ArrowLeft size={15} aria-hidden /> Livraisons</Link>
      </div>

      <div className="dl-when">
        <div className="dl-period">
          <button type="button" className="dl-icon-btn" onClick={() => setWeek((value) => value - 1)} disabled={week === 0} aria-label="7 jours précédents"><ChevronLeft size={18} aria-hidden /></button>
          <div className="plan-week">
            <strong>{dayMonth(days[0])} – {dayMonth(days[6])}</strong>
            <small>{riders.filter((rider) => isPresent(rider, today)).length} présents aujourd&apos;hui · {riders.filter((rider) => isPresent(rider, tomorrow)).length} demain</small>
          </div>
          <button type="button" className="dl-icon-btn" onClick={() => setWeek((value) => value + 1)} aria-label="7 jours suivants"><ChevronRight size={18} aria-hidden /></button>
        </div>
        {week > 0 && <button type="button" className="dl-text-btn" onClick={() => setWeek(0)}>Revenir à aujourd&apos;hui</button>}
      </div>

      {gaps.length > 0 && (
        <div className="dl-notice plan-gaps" role="status">
          <AlertTriangle size={16} aria-hidden />
          <div>
            <strong>Communes sans livreur présent</strong>
            <ul>
              {gapsByCommune.map(({ commune, dates }) => (
                <li key={commune}>
                  <button type="button" onClick={() => setDialog({ kind: "commune", commune })} title={`Choisir qui livre ${commune}`}>{commune}</button>
                  <span>{dates.map((date) => shortDay(date).toLowerCase()).join(", ")}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="dl-bar">
        <label className="dl-search">
          <Search size={16} aria-hidden />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Livreur ou commune" aria-label="Chercher un livreur ou une commune" />
          {search && <button type="button" onClick={() => setSearch("")} aria-label="Effacer la recherche"><X size={15} aria-hidden /></button>}
        </label>
      </div>

      {view === "semaine" ? (
        <div className="dl-card">
          <table className="plan-table">
            <thead>
              <tr>
                <th scope="col">Livreur</th>
                {days.map((date) => (
                  <th key={date} scope="col" className={date === today ? "is-today" : ""}>
                    <span>{date === today ? "Auj." : dayName(date)}</span><b>{dayNumber(date)}</b>
                    <small>{plural(riders.filter((rider) => isPresent(rider, date)).length, "présent")}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((rider) => (
                <tr key={rider.id}>
                  <th scope="row">
                    <button type="button" className="plan-rider" onClick={() => setDialog({ kind: "rider", riderId: rider.id })} aria-label={`Modifier le planning de ${rider.name}`}>
                      <i className="dl-avatar" aria-hidden>{getInitials(rider.name)}</i>
                      <span>
                        <strong>{rider.name}</strong>
                        <small>
                          {rider.planning ? rider.planning.fixedCommunes.join(", ") || "Aucune commune affectée" : isTeam(rider) ? "Sans planning" : "Sans activité récente"}
                          {rider.planning?.capacity ? ` · ${rider.planning.capacity} colis max` : ""}
                        </small>
                      </span>
                    </button>
                  </th>
                  {days.map((date) => {
                    const state = dayState(rider, date);
                    const reason = state === "absent" ? absenceOn(rider.planning, date)?.reason : "";
                    const label = `${STATE_LABEL[state]}${reason ? ` : ${reason}` : ""}`;
                    return (
                      <td key={date}>
                        <button type="button" className={`plan-cell is-${state}`} onClick={() => openDay(rider, date, state)} title={label} aria-label={`${rider.name}, ${shortDay(date)} : ${label}`}>
                          <em aria-hidden>{dayName(date).slice(0, 1).toUpperCase()}{dayNumber(date)}</em>
                          {state === "present" || state === "auto" ? <Check size={16} aria-hidden /> : state === "absent" ? <span>Absent</span> : <span aria-hidden>–</span>}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && <div className="dl-empty"><h2>Aucun livreur trouvé</h2><p>Essayez un autre nom ou une autre commune.</p></div>}
          <div className="plan-legend">
            <span><i className="is-present" /> Présent</span>
            <span><i className="is-auto" /> Sans planning, proposé d&apos;office</span>
            <span><i className="is-absent" /> Absent</span>
            <span><i /> Repos</span>
            {!term && dormant > 0 && <button type="button" className="dl-text-btn" onClick={() => setShowDormant((value) => !value)}>{showDormant ? "Masquer" : "Afficher"} {plural(dormant, "compte")} sans activité</button>}
          </div>
        </div>
      ) : (
        <div className="dl-card">
          <ul className="plan-communes">
            {communes.map((commune) => {
              const assigned = assignedTo(riders, commune);
              const missing = gaps.filter((gap) => gap.communes.includes(commune));
              return (
                <li key={commune}>
                  <button type="button" onClick={() => setDialog({ kind: "commune", commune })} aria-label={`Choisir qui livre ${commune}`}>
                    <strong>{commune}</strong>
                    <span className="plan-chips">
                      {assigned.map((rider) => (
                        <span key={rider.id} className={isPresent(rider, tomorrow) ? "" : "is-off"}>
                          {rider.name}{!isPresent(rider, tomorrow) && <small> · {STATE_LABEL[dayState(rider, tomorrow)].toLowerCase()} demain</small>}
                        </span>
                      ))}
                      {assigned.length === 0 && <small>Livreurs habituels de la zone</small>}
                      {missing.length > 0 && <small className="dl-missing">Personne : {missing.map((gap) => shortDay(gap.date).toLowerCase()).join(", ")}</small>}
                    </span>
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          {communes.length === 0 && <div className="dl-empty"><h2>Aucune commune trouvée</h2></div>}
          <p className="dl-foot">Une commune se partage à parts égales entre les livreurs affectés. Si tous sont absents, ses colis attendent votre choix.</p>
        </div>
      )}

      <section className="dl-card plan-auto">
        <div>
          <h2>Attribuer dès la confirmation du call center</h2>
          <p>{autoOnConfirm
            ? "Activé : chaque commande confirmée reçoit tout de suite son livreur. Il ne la voit qu'une fois emballée."
            : "Désactivé : les colis sont attribués avec « Répartir » ou à la main, depuis Livraisons."}</p>
        </div>
        <Switch checked={autoOnConfirm} disabled={busy} label="Attribuer dès la confirmation du call center" onChange={(next) => (next ? setDialog({ kind: "auto" }) : setAuto(false))} />
      </section>

      {dialog?.kind === "day" && current && (
        <DayDialog rider={current} date={dialog.date} busy={busy} onClose={() => setDialog(null)} onEdit={() => setDialog({ kind: "rider", riderId: current.id })}
          onSave={(planning, message) => saveRiders([{ rider: current, planning }], message)} />
      )}
      {dialog?.kind === "rider" && current && (
        <RiderDrawer key={current.id} rider={current} today={today} tomorrow={tomorrow} busy={busy} onClose={() => setDialog(null)} onReset={() => resetRider(current)}
          onSave={(planning, message) => saveRiders([{ rider: current, planning }], message)} />
      )}
      {dialog?.kind === "commune" && (
        <CommuneDialog commune={dialog.commune} riders={riders} busy={busy} onClose={() => setDialog(null)} onSave={(changes) => saveRiders(changes, `Livreurs de ${dialog.commune} enregistrés`)} />
      )}
      {dialog?.kind === "auto" && (
        <ConfirmDialog title="Activer l'attribution immédiate ?" message="Chaque commande confirmée par le call center recevra aussitôt un livreur, selon les communes, les présences et les plafonds de ce planning." confirmLabel="Activer" busy={busy} onClose={() => setDialog(null)} onConfirm={() => setAuto(true)} />
      )}
    </div>
  );
}
