"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import Modal from "@/components/Modal";
import { getInitials } from "@/lib/constants";
import { ConfirmDialog, useDialogKeys } from "@/app/zangochap-manager/admin/delivery/DeliveryDialogs";
import { longDay, plural, shortDay } from "@/app/zangochap-manager/admin/delivery/delivery-utils";
import { WEEK_DAYS, type RiderAbsence, type RiderPlanning } from "../types";
import { BASE_PLANNING, COMMUNE_NAMES, absenceOn, isTeam, removeAbsenceDay, samePlanning, type PlanningRider } from "../helpers/week";

const REASONS = ["Congé", "Malade", "Moto en panne"];
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 12) : String(Date.now()));
const byStart = (a: RiderAbsence, b: RiderAbsence) => a.from.localeCompare(b.from);

export const formatRange = (absence: Pick<RiderAbsence, "from" | "to">) =>
  absence.from === absence.to ? shortDay(absence.from) : `${shortDay(absence.from)} → ${shortDay(absence.to)}`;

type AbsenceInput = { from: string; to: string; reason: string };

function absenceError({ from, to }: AbsenceInput) {
  if (!from || !to) return "Indiquez le premier et le dernier jour.";
  return to < from ? "Le dernier jour est avant le premier." : null;
}

function AbsenceFields({ value, onChange }: { value: AbsenceInput; onChange: (next: AbsenceInput) => void }) {
  const error = absenceError(value);
  return (
    <>
      <div className="plan-dates">
        <label className="dl-field">Premier jour
          <input type="date" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value, to: value.to < e.target.value ? e.target.value : value.to })} />
        </label>
        <label className="dl-field">Dernier jour
          <input type="date" min={value.from} value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} />
        </label>
      </div>
      {error && <p className="plan-error" role="alert">{error}</p>}
      <div className="dl-field">
        <label htmlFor="plan-reason">Motif (facultatif)</label>
        <div className="dl-reasons">
          {REASONS.map((reason) => (
            <button key={reason} type="button" aria-pressed={value.reason === reason} onClick={() => onChange({ ...value, reason: value.reason === reason ? "" : reason })}>{reason}</button>
          ))}
        </div>
        <input id="plan-reason" type="text" maxLength={80} value={value.reason} placeholder="Autre motif" onChange={(e) => onChange({ ...value, reason: e.target.value })} />
      </div>
    </>
  );
}

// ---------- Un jour de la semaine ----------

export function DayDialog({ rider, date, busy, onClose, onSave, onEdit }: {
  rider: PlanningRider; date: string; busy: boolean; onClose: () => void;
  onSave: (planning: RiderPlanning, message: string) => void; onEdit: () => void;
}) {
  useDialogKeys(onClose, busy);
  const [form, setForm] = useState<AbsenceInput>({ from: date, to: date, reason: "" });
  const planning = rider.planning || BASE_PLANNING;
  const absence = absenceOn(rider.planning, date);
  const close = busy ? () => undefined : onClose;

  if (absence) {
    const several = absence.from !== absence.to;
    const cancel = () => onSave({ ...planning, absences: planning.absences.filter((item) => item.id !== absence.id) }, `Absence de ${rider.name} annulée`);
    const cancelDay = () => onSave({ ...planning, absences: removeAbsenceDay(planning.absences, date, newId) }, `${rider.name} présent le ${shortDay(date).toLowerCase()}`);
    return (
      <Modal isOpen onClose={close} className="dl-modal is-small" title={`${rider.name} est absent`} footer={
        <>
          <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>Fermer</button>
          {several && <button type="button" className="dl-btn" onClick={cancelDay} disabled={busy}>Présent ce jour-là</button>}
          <button type="button" className="dl-btn is-primary" onClick={cancel} disabled={busy}>{busy ? "Enregistrement…" : "Annuler l'absence"}</button>
        </>
      }>
        <p className="dl-modal-text"><strong>{formatRange(absence)}</strong>{absence.reason && ` · ${absence.reason}`}</p>
        {several && <p className="dl-modal-hint">« Présent ce jour-là » ne change que le {shortDay(date).toLowerCase()} : le reste de l&apos;absence est conservé.</p>}
      </Modal>
    );
  }

  return (
    <Modal isOpen onClose={close} className="dl-modal is-small" title={`Absence de ${rider.name}`} footer={
      <>
        <button type="button" className="dl-btn dl-push-left" onClick={onEdit} disabled={busy}>Voir son planning</button>
        <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>Annuler</button>
        <button type="button" className="dl-btn is-primary" disabled={busy || Boolean(absenceError(form))}
          onClick={() => onSave({ ...planning, absences: [...planning.absences, { ...form, reason: form.reason.trim(), id: newId() }].sort(byStart) }, `Absence de ${rider.name} enregistrée`)}>
          {busy ? "Enregistrement…" : "Marquer absent"}
        </button>
      </>
    }>
      <AbsenceFields value={form} onChange={setForm} />
      <p className="dl-modal-hint">
        Il ne sera plus proposé à la répartition ces jours-là. Les colis déjà attribués restent chez lui.
        {!rider.planning && " Il n'a pas encore de planning : il en recevra un, du lundi au samedi, à ajuster si besoin."}
      </p>
    </Modal>
  );
}

// ---------- Une commune ----------

export function CommuneDialog({ commune, riders, busy, onClose, onSave }: {
  commune: string; riders: PlanningRider[]; busy: boolean; onClose: () => void;
  onSave: (changes: { rider: PlanningRider; planning: RiderPlanning }[]) => void;
}) {
  useDialogKeys(onClose, busy);
  const has = (rider: PlanningRider) => Boolean(rider.planning?.fixedCommunes.includes(commune));
  const [picked, setPicked] = useState(() => new Set(riders.filter(has).map((rider) => rider.id)));
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const visible = riders.filter((rider) => (term ? rider.name.toLowerCase().includes(term) : isTeam(rider) || has(rider)));
  const changed = riders.filter((rider) => picked.has(rider.id) !== has(rider));
  const created = changed.filter((rider) => !rider.planning);
  const toggle = (id: string) => setPicked((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const save = () => onSave(changed.map((rider) => {
    const planning = rider.planning || BASE_PLANNING;
    return { rider, planning: { ...planning, fixedCommunes: picked.has(rider.id) ? [...planning.fixedCommunes, commune] : planning.fixedCommunes.filter((item) => item !== commune) } };
  }));

  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} className="dl-modal" title={`Qui livre ${commune} ?`} footer={
      <>
        <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>Annuler</button>
        <button type="button" className="dl-btn is-primary" onClick={save} disabled={busy || changed.length === 0}><Check size={15} aria-hidden /> {busy ? "Enregistrement…" : "Enregistrer"}</button>
      </>
    }>
      <label className="dl-search">
        <Search size={16} aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un livreur" aria-label="Chercher un livreur" />
      </label>
      <div className="dl-picker">
        {visible.map((rider) => (
          <label key={rider.id} className={`dl-pick${picked.has(rider.id) ? " is-active" : ""}`}>
            <input type="checkbox" checked={picked.has(rider.id)} disabled={busy} onChange={() => toggle(rider.id)} />
            <i className="dl-avatar" aria-hidden>{getInitials(rider.name)}</i>
            <span>
              <strong>{rider.name}</strong>
              <small>{rider.planning?.inDispatch === false ? "Hors répartition" : rider.planning?.fixedCommunes.filter((item) => item !== commune).join(", ") || "Aucune autre commune"}</small>
            </span>
          </label>
        ))}
        {visible.length === 0 && <p className="dl-modal-intro">Aucun livreur trouvé.</p>}
      </div>
      <p className="dl-modal-hint">
        {picked.size === 0
          ? "Personne n'est affecté : la répartition choisit parmi les livreurs qui livrent souvent cette commune."
          : picked.size === 1 ? "Les colis de cette commune iront tous à ce livreur, s'il est présent." : `Les colis seront partagés à parts égales entre les ${picked.size} livreurs, selon leur présence.`}
        {created.length > 0 && ` ${created.map((rider) => rider.name).join(", ")} : un planning du lundi au samedi sera créé.`}
      </p>
    </Modal>
  );
}

// ---------- Planning complet d'un livreur ----------

export function RiderDrawer({ rider, today, tomorrow, busy, onClose, onSave, onReset }: {
  rider: PlanningRider; today: string; tomorrow: string; busy: boolean; onClose: () => void;
  onSave: (planning: RiderPlanning, message: string) => void; onReset: () => void;
}) {
  const [draft, setDraft] = useState<RiderPlanning>(() => structuredClone(rider.planning || BASE_PLANNING));
  const [adding, setAdding] = useState<AbsenceInput | null>(null);
  const [ask, setAsk] = useState<"leave" | "reset" | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const dirty = Boolean(adding) || !samePlanning(draft, rider.planning || BASE_PLANNING);
  const leave = () => { if (busy) return; if (dirty) setAsk("leave"); else onClose(); };
  useDialogKeys(leave, busy || ask !== null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const isAdding = Boolean(adding);
  useEffect(() => { if (isAdding) formRef.current?.scrollIntoView({ block: "nearest" }); }, [isAdding]);

  const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const upcoming = draft.absences.filter((item) => item.to >= today);
  const past = draft.absences.length - upcoming.length;
  const invalid = adding ? absenceError(adding) : null;
  // Une absence en cours de saisie est enregistree avec le reste : rien ne se perd.
  const save = () => onSave(
    adding ? { ...draft, absences: [...draft.absences, { ...adding, reason: adding.reason.trim(), id: newId() }].sort(byStart) } : draft,
    `Planning de ${rider.name} enregistré`,
  );

  return createPortal(
    <>
      <div className="dl-drawer-root">
        <div className="dl-drawer-backdrop" onClick={leave} />
        <aside className="dl-drawer plan-drawer" role="dialog" aria-modal="true" aria-label={`Planning de ${rider.name}`}>
          <header>
            <div>
              <i className="dl-avatar" aria-hidden>{getInitials(rider.name)}</i>
              <span>
                <h2>{rider.name}</h2>
                <small>{rider.recentCount ? `${plural(rider.recentCount, "colis", "colis")} en 14 jours` : "Aucun colis récent"}</small>
              </span>
            </div>
            <button type="button" autoFocus className="dl-icon-btn" onClick={leave} aria-label="Fermer"><X size={18} aria-hidden /></button>
          </header>

          <div className="dl-drawer-body">
            {!rider.planning && (
              <p className="dl-notice">
                {rider.recentlyActive ? "Sans planning : il est proposé tous les jours, dimanche compris, tant qu'il a livré dans les 7 derniers jours." : "Sans planning ni livraison récente : il n'est jamais proposé."}
              </p>
            )}
            <section>
              <div className="plan-line">
                <div><h3>Répartition automatique</h3><p>{draft.inDispatch ? "Il reçoit des colis automatiquement." : "Il ne reçoit que les colis confiés à la main."}</p></div>
                <Switch checked={draft.inDispatch} label="Inclus dans la répartition automatique" onChange={(inDispatch) => setDraft((d) => ({ ...d, inDispatch }))} />
              </div>
              {!draft.inDispatch && draft.fixedCommunes.length > 0 && (
                <p className="dl-notice"><AlertTriangle size={15} aria-hidden /> Retirez aussi ses communes si personne d&apos;autre n&apos;y est affecté : leurs colis resteraient sans livreur.</p>
              )}
            </section>

            <section>
              <h3>Jours de travail</h3>
              <div className="plan-day-toggles">
                {WEEK_DAYS.map((day) => (
                  <button key={day.value} type="button" aria-pressed={draft.workDays.includes(day.value)} aria-label={day.label} title={day.label}
                    onClick={() => setDraft((d) => ({ ...d, workDays: flip(d.workDays, day.value).sort() }))}>{day.label.slice(0, 3)}</button>
                ))}
              </div>
              {draft.workDays.length === 0 && <p className="plan-error">Aucun jour choisi : il ne sera jamais proposé.</p>}
            </section>

            <section>
              <h3>Communes{draft.fixedCommunes.length > 0 && ` (${draft.fixedCommunes.length})`}</h3>
              <div className="dl-reasons">
                {COMMUNE_NAMES.map((commune) => (
                  <button key={commune} type="button" aria-pressed={draft.fixedCommunes.includes(commune)}
                    onClick={() => setDraft((d) => ({ ...d, fixedCommunes: flip(d.fixedCommunes, commune) }))}>{commune}</button>
                ))}
              </div>
            </section>

            <section>
              <div className="plan-line">
                <div><h3><label htmlFor="plan-capacity">Maximum de colis par jour</label></h3><p>Vide : le plafond choisi lors de la répartition.</p></div>
                <input id="plan-capacity" className="plan-number" type="number" inputMode="numeric" min={1} max={60} placeholder="—" value={draft.capacity ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, capacity: e.target.value ? Math.round(Math.max(1, Math.min(60, Number(e.target.value)))) : null }))} />
              </div>
            </section>

            <section>
              <h3>Absences</h3>
              {upcoming.length === 0 && !adding && <p className="plan-muted">Aucune absence prévue.</p>}
              <ul className="plan-absences">
                {upcoming.map((absence) => (
                  <li key={absence.id}>
                    <span><strong>{formatRange(absence)}</strong>{absence.reason && <small>{absence.reason}</small>}</span>
                    <button type="button" className="dl-icon-btn" onClick={() => setDraft((d) => ({ ...d, absences: d.absences.filter((item) => item.id !== absence.id) }))}
                      aria-label={`Retirer l'absence du ${longDay(absence.from)}`}><Trash2 size={15} aria-hidden /></button>
                  </li>
                ))}
              </ul>
              {adding ? (
                <div className="plan-absence-form" ref={formRef}>
                  <AbsenceFields value={adding} onChange={setAdding} />
                  <button type="button" className="dl-text-btn" onClick={() => setAdding(null)}>Ne pas ajouter cette absence</button>
                </div>
              ) : (
                <button type="button" className="dl-btn plan-add" onClick={() => setAdding({ from: tomorrow, to: tomorrow, reason: "" })}><Plus size={15} aria-hidden /> Ajouter une absence</button>
              )}
              {past > 0 && <p className="plan-muted">{plural(past, "absence passée", "absences passées")}</p>}
            </section>

            {rider.planning && (
              <button type="button" className="dl-text-btn plan-reset" onClick={() => setAsk("reset")} disabled={busy}><RotateCcw size={14} aria-hidden /> Supprimer son planning</button>
            )}
          </div>

          <footer>
            <button type="button" className="dl-btn" onClick={leave} disabled={busy}>{dirty ? "Annuler" : "Fermer"}</button>
            <button type="button" className="dl-btn is-primary" onClick={save} disabled={busy || Boolean(invalid) || (Boolean(rider.planning) && !dirty)}>
              <Check size={15} aria-hidden /> {busy ? "Enregistrement…" : rider.planning ? "Enregistrer" : "Créer son planning"}
            </button>
          </footer>
        </aside>
      </div>
      {ask === "leave" && (
        <ConfirmDialog title="Abandonner les modifications ?" message={`Les changements faits au planning de ${rider.name} ne sont pas enregistrés.`} confirmLabel="Abandonner" cancelLabel="Continuer la saisie" danger busy={false} onClose={() => setAsk(null)} onConfirm={onClose} />
      )}
      {ask === "reset" && (
        <ConfirmDialog title={`Supprimer le planning de ${rider.name} ?`} message="Ses jours, ses communes, son maximum et ses absences seront effacés. Il sera ensuite proposé seulement s'il a livré dans les 7 derniers jours." confirmLabel="Supprimer" danger busy={busy} onClose={() => setAsk(null)} onConfirm={() => { setAsk(null); onReset(); }} />
      )}
    </>,
    document.body,
  );
}

export function Switch({ checked, label, disabled, onChange }: { checked: boolean; label: string; disabled?: boolean; onChange: (next: boolean) => void }) {
  return <button type="button" role="switch" className="plan-switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}><i /></button>;
}
