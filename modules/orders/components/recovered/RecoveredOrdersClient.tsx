"use client";

// Page « Commandes récupérées » : la période est lue par le serveur, le reste se filtre ici sans rechargement.

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarRange, ChevronRight, ExternalLink, ListChecks, Pencil, Phone, RotateCcw, Search, SlidersHorizontal, Trash2, Trophy, X } from "lucide-react";
import { useToast } from "@/components/Toast";
import { formatPrice, getInitials } from "@/lib/constants";
import { reloadOnStaleServerAction } from "@/lib/stale-server-action";
import { ConfirmDialog, useDialogKeys } from "@/app/zangochap-manager/admin/delivery/DeliveryDialogs";
import { plural } from "@/app/zangochap-manager/admin/delivery/delivery-utils";
import { clearOrderRecovery } from "../../actions/recovery-actions";
import type { RecoveryDateBasis, RecoveryRow } from "../../recovery-stats.server";
import {
  matchesRecovery, orderCommercialKey, outcomeOf, recovererKey, recoveryPeriods, RECOVERY_TABS, scoreCommercials, statusLabel,
  type RecoveryOutcome, type RecoveryTab, type RecoveryViewFilters,
} from "../../recovery-view";
import RecoveryModal, { type RecoveryModalActions } from "../_components/RecoveryModal";
import "@/app/zangochap-manager/admin/delivery/delivery-screen.css";
import "./recovered.css";

export type RecoveredInitial = RecoveryViewFilters & { tab: RecoveryTab; view: "commandes" | "commerciaux"; from: string; to: string; basis: RecoveryDateBasis };

const PAGE_SIZE = 50;
const PATH = "/zangochap-manager/orders/recovered";
const OUTCOME_CLASS: Record<RecoveryOutcome, string> = { recovered: "", progress: "is-progress", back: "is-partial", cancelled: "is-back" };

const day = (value: string | null, withYear = true) =>
  value ? new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }) : "—";
const orderHref = (ref: string | null) => `/zangochap-manager/orders?q=${encodeURIComponent(ref || "")}&from=&to=&scope=all`;

function Outcome({ status }: { status: string }) {
  return <span className={`dl-result ${OUTCOME_CLASS[outcomeOf(status)]}`}>{statusLabel(status)}</span>;
}

export default function RecoveredOrdersClient({ rows, truncated, canManage, initial, actions }: {
  rows: RecoveryRow[]; truncated: boolean; canManage: boolean; initial: RecoveredInitial;
  /** Remplacées dans l'aperçu local fictif. */
  actions?: RecoveryModalActions & { navigate?: (query: string) => void };
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [loading, startLoading] = useTransition();
  const [removing, startRemoving] = useTransition();
  const [view, setView] = useState(initial.view);
  const [tab, setTab] = useState<RecoveryTab>(initial.tab);
  const [filters, setFilters] = useState<RecoveryViewFilters>({ search: initial.search, commercial: initial.commercial, orderCommercial: initial.orderCommercial, fromStatus: initial.fromStatus });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [showFilters, setShowFilters] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // Copie de la ligne : « Retirer et relancer » la fait sortir de la liste pendant que la fenêtre reste ouverte.
  const [editing, setEditing] = useState<RecoveryRow | null>(null);
  const [askRemove, setAskRemove] = useState(false);

  const periods = useMemo(() => recoveryPeriods(), []);
  const { from, to, basis } = initial;
  const preset = periods.find((item) => item.from === from && item.to === to);
  const [custom, setCustom] = useState(!preset);
  const [range, setRange] = useState({ from, to });
  const rangeError = range.from && range.to && range.to < range.from ? "La fin est avant le début." : null;

  const buildQuery = (patch: Partial<{ from: string; to: string; basis: string }> = {}) => {
    const query = new URLSearchParams();
    const values = {
      from, to, basis: basis === "delivery" ? "delivery" : "", view: view === "commandes" ? "" : view, state: tab === "all" ? "" : tab,
      commercialId: filters.commercial, orderCommercialId: filters.orderCommercial, fromStatus: filters.fromStatus, q: filters.search.trim(), ...patch,
    };
    for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
    return query.toString();
  };
  const localQuery = buildQuery();
  // Garde les filtres dans l'adresse (partage, retour arrière) sans relire la base.
  useEffect(() => {
    if (actions?.navigate) return;
    window.history.replaceState(window.history.state, "", localQuery ? `${PATH}?${localQuery}` : PATH);
  }, [localQuery, actions?.navigate]);

  const load = (patch: Parameters<typeof buildQuery>[0]) => {
    const query = buildQuery(patch);
    setLimit(PAGE_SIZE);
    if (actions?.navigate) return actions.navigate(query);
    startLoading(() => router.push(query ? `${PATH}?${query}` : PATH));
  };
  const patchFilters = (patch: Partial<RecoveryViewFilters>) => { setFilters((current) => ({ ...current, ...patch })); setLimit(PAGE_SIZE); };
  const resetFilters = () => { setFilters({ search: "", commercial: "", orderCommercial: "", fromStatus: "" }); setTab("all"); setLimit(PAGE_SIZE); };

  // Les listes ne proposent que des valeurs présentes ; une valeur choisie reste visible même absente de la période.
  const options = useMemo(() => {
    const collect = (entries: [string, string][]) => [...new Map(entries.filter(([key]) => key))].sort((a, b) => a[1].localeCompare(b[1], "fr"));
    return {
      commercials: collect(rows.map((row) => [recovererKey(row), row.recoveryCommercialName.trim()])),
      orderCommercials: collect(rows.map((row) => [orderCommercialKey(row), row.orderCommercialName?.trim() || "Sans nom"])),
      statuses: collect(rows.map((row) => [row.fromStatus, statusLabel(row.fromStatus)])),
    };
  }, [rows]);

  const base = useMemo(() => rows.filter((row) => matchesRecovery(row, filters)), [rows, filters]);
  const counts = useMemo(() => {
    const result: Record<RecoveryTab, number> = { all: base.length, recovered: 0, progress: 0, back: 0, cancelled: 0 };
    for (const row of base) result[outcomeOf(row.status)] += 1;
    return result;
  }, [base]);
  const scores = useMemo(() => scoreCommercials(rows.filter((row) => matchesRecovery(row, { ...filters, commercial: "" }))), [rows, filters]);
  const visible = tab === "all" ? base : base.filter((row) => outcomeOf(row.status) === tab);
  const recoveredTotal = base.reduce((sum, row) => sum + row.amount, 0);
  const progressTotal = base.reduce((sum, row) => sum + (outcomeOf(row.status) === "progress" ? row.expected : 0), 0);
  const selectCount = [filters.commercial, filters.orderCommercial, filters.fromStatus].filter(Boolean).length;
  const open = rows.find((row) => row.orderId === openId) || null;

  const remove = (row: RecoveryRow) => startRemoving(async () => {
    try {
      const result = await (actions?.clear ?? clearOrderRecovery)(row.orderId);
      if (!result.success) return showToast(result.error, "error");
      setAskRemove(false);
      setOpenId(null);
      showToast(`${row.ref || row.customerName} retirée des commandes récupérées`, "success");
      router.refresh();
    } catch (error: unknown) {
      if (reloadOnStaleServerAction(error)) return;
      showToast("Le retrait n'a pas pu être enregistré. Réessayez.", "error");
    }
  });

  const periodTitle = preset ? (preset.from ? preset.label : "Toutes les récupérations")
    : from && to ? `Du ${day(from)} au ${day(to)}` : from ? `Depuis le ${day(from)}` : `Jusqu'au ${day(to)}`;

  return (
    <div className="content animate-fade-in dl rec">
      <div className="dl-top">
        <div className="dl-segment dl-views" role="group" aria-label="Affichage">
          <button type="button" aria-pressed={view === "commandes"} onClick={() => setView("commandes")}><ListChecks size={16} aria-hidden /> Commandes</button>
          <button type="button" aria-pressed={view === "commerciaux"} onClick={() => setView("commerciaux")}><Trophy size={16} aria-hidden /> Commerciaux</button>
        </div>
      </div>

      <div className="rec-summary">
        <h2>{periodTitle}</h2>
        <p>
          <span><b>{plural(counts.recovered, "récupérée")}</b> · {formatPrice(recoveredTotal)} encaissés</span>
          {counts.progress > 0 && <span>{counts.progress} en cours · {formatPrice(progressTotal)} attendus</span>}
          {counts.back > 0 && <button type="button" className="rec-alert" onClick={() => { setTab("back"); setView("commandes"); setLimit(PAGE_SIZE); }}><AlertTriangle size={14} aria-hidden /> {counts.back} à relancer</button>}
        </p>
      </div>

      <div className="rec-period">
        <div className="dl-quick" role="group" aria-label="Période">
          {periods.map((item) => (
            <button key={item.label} type="button" aria-pressed={!custom && preset === item} disabled={loading}
              onClick={() => { setCustom(false); setRange({ from: item.from, to: item.to }); if (preset !== item) load({ from: item.from, to: item.to }); }}>{item.label}</button>
          ))}
          <button type="button" aria-pressed={custom} aria-expanded={custom} onClick={() => setCustom(true)}><CalendarRange size={14} aria-hidden /> Dates précises</button>
        </div>
        <select className="dl-select" value={basis} disabled={loading} onChange={(event) => load({ basis: event.target.value === "delivery" ? "delivery" : "" })} aria-label="Date utilisée pour la période">
          <option value="intervention">Par date d&apos;intervention</option>
          <option value="delivery">Par date de livraison</option>
        </select>
      </div>
      {custom && (
        <form className="rec-range" onSubmit={(event) => { event.preventDefault(); if (!rangeError) load(range); }}>
          <label>Du <input type="date" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} /></label>
          <label>Au <input type="date" value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
          <button type="submit" className="dl-btn" disabled={loading || Boolean(rangeError) || (range.from === from && range.to === to)}>{loading ? "Chargement…" : "Afficher"}</button>
          {rangeError && <span className="dl-missing" role="alert">{rangeError}</span>}
        </form>
      )}
      {basis === "delivery" && (from || to) && <p className="rec-hint">Seules les commandes livrées sur la période apparaissent : les autres n&apos;ont pas de date de livraison.</p>}
      {truncated && <p className="dl-notice rec-hint"><AlertTriangle size={15} aria-hidden /> Trop de récupérations sur cette période : seules les plus récentes sont comptées. Choisissez une période plus courte.</p>}

      <div className="dl-bar">
        <label className="dl-search">
          <Search size={16} aria-hidden />
          <input value={filters.search} onChange={(event) => patchFilters({ search: event.target.value })} placeholder="Référence, client, téléphone, commentaire" aria-label="Chercher une commande récupérée" />
          {filters.search && <button type="button" onClick={() => patchFilters({ search: "" })} aria-label="Effacer la recherche"><X size={15} aria-hidden /></button>}
        </label>
        <button type="button" className="dl-btn dl-filter-btn" aria-expanded={showFilters} onClick={() => setShowFilters((value) => !value)}><SlidersHorizontal size={15} aria-hidden /> Filtres{selectCount > 0 && ` (${selectCount})`}</button>
        <div className="dl-filters" data-open={showFilters}>
          <FilterSelect label="Récupérée par" all="Récupérée par : tous" value={filters.commercial} options={options.commercials} onChange={(commercial) => patchFilters({ commercial })} />
          <FilterSelect label="Commercial de la commande" all="Vendue par : tous" value={filters.orderCommercial} options={options.orderCommercials} onChange={(orderCommercial) => patchFilters({ orderCommercial })} />
          <FilterSelect label="Statut au moment de la saisie" all="Statut d'origine : tous" value={filters.fromStatus} options={options.statuses} onChange={(fromStatus) => patchFilters({ fromStatus })} />
          {(selectCount > 0 || filters.search) && <button type="button" className="dl-text-btn" onClick={resetFilters}>Tout effacer</button>}
        </div>
      </div>

      {view === "commandes" ? (
        <div className="dl-card" aria-busy={loading}>
          <div className="dl-card-head">
            <div className="dl-tabs" role="group" aria-label="Filtrer par résultat">
              {RECOVERY_TABS.filter((item) => item.key !== "cancelled" || counts.cancelled > 0 || tab === "cancelled").map((item) => (
                <button key={item.key} type="button" aria-pressed={tab === item.key} onClick={() => { setTab(item.key); setLimit(PAGE_SIZE); }}>
                  {item.label} <b className={item.key === "back" && counts.back > 0 ? "is-alert" : ""}>{counts[item.key]}</b>
                </button>
              ))}
            </div>
          </div>
          {visible.length > 0 && <div className="rec-row rec-head" aria-hidden><span>Commande</span><span>Client</span><span>Récupérée par</span><span>Résultat</span><span>Montant</span><span /></div>}
          <ul>
            {visible.slice(0, limit).map((row) => (
              <li key={row.orderId} className="rec-row" onClick={(event) => { if (!(event.target as HTMLElement).closest("a, button")) setOpenId(row.orderId); }}>
                <div className="rec-ref">
                  <button type="button" className="dl-link" onClick={() => setOpenId(row.orderId)} aria-label={`Voir le détail de ${row.ref || row.customerName}`}>{row.ref || "Sans référence"}</button>
                  <small>{statusLabel(row.fromStatus)}{row.returnedAt && ` le ${day(row.returnedAt, false)}`}</small>
                </div>
                <div className="rec-client">
                  <strong>{row.customerName}</strong>
                  {row.customerPhone && <a className="dl-phone" href={`tel:${row.customerPhone.replace(/[^\d+]/g, "")}`}><Phone size={12} aria-hidden /> {row.customerPhone}</a>}
                  {row.note && <small className="rec-note">{row.note}</small>}
                </div>
                <div className="rec-by">
                  <i className="dl-avatar" aria-hidden>{getInitials(row.recoveryCommercialName.trim())}</i>
                  <span><strong>{row.recoveryCommercialName}</strong><small>le {day(row.interventionAt)}</small></span>
                </div>
                <div className="rec-outcome"><Outcome status={row.status} />{row.deliveredAt && <small>le {day(row.deliveredAt)}</small>}</div>
                <div className={`rec-amount${row.recovered ? "" : " is-pending"}`}>{formatPrice(row.recovered ? row.amount : row.expected)}</div>
                <ChevronRight className="rec-chevron" size={16} aria-hidden />
              </li>
            ))}
          </ul>
          {visible.length > limit && <button type="button" className="dl-more" onClick={() => setLimit((value) => value + PAGE_SIZE)}>Afficher plus ({visible.length - limit} restantes)</button>}
          {visible.length === 0 && (
            <div className="dl-empty">
              <h2>{rows.length === 0 ? "Aucune récupération sur cette période" : "Aucune commande ne correspond"}</h2>
              <p>{rows.length === 0 ? "Une récupération se déclare depuis la liste des commandes, avec « Récupérer »." : "Changez de résultat ou effacez les filtres."}</p>
              {rows.length > 0 ? <button type="button" className="dl-btn" onClick={resetFilters}>Effacer les filtres</button> : <Link className="dl-btn" href="/zangochap-manager/orders">Aller aux commandes</Link>}
            </div>
          )}
        </div>
      ) : (
        <div className="dl-card" aria-busy={loading}>
          <ol className="rec-scores">
            {scores.map((score, index) => (
              <li key={score.key}>
                <button type="button" onClick={() => { patchFilters({ commercial: score.key }); setTab("all"); setView("commandes"); }} aria-label={`Voir les récupérations de ${score.name}`}>
                  <b className="rec-rank">{index + 1}</b>
                  <i className="dl-avatar" aria-hidden>{getInitials(score.name)}</i>
                  <span className="rec-score-name">
                    <strong>{score.name}</strong>
                    <small>{score.recovered} sur {plural(score.total, "saisie")}{score.pending > 0 && ` · ${score.pending} en cours`}{score.back > 0 && ` · ${score.back} à relancer`}</small>
                    <span className="dl-load"><span style={{ width: `${Math.round((score.recovered / score.total) * 100)}%` }} /></span>
                  </span>
                  <span className="rec-score-total"><strong>{formatPrice(score.amount)}</strong><small>{plural(score.recovered, "récupérée")}</small></span>
                  <ChevronRight className="rec-chevron" size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ol>
          {scores.length === 0 && <div className="dl-empty"><h2>Aucun commercial sur cette période</h2></div>}
          <p className="dl-foot">Une commande compte pour le commercial qui a rappelé le client, une fois livrée. Le montant est celui réellement encaissé.</p>
        </div>
      )}

      {open && !editing && (
        <RecoveryDrawer row={open} canManage={canManage} blocked={askRemove} onClose={() => setOpenId(null)} onEdit={() => setEditing(open)} onRemove={() => setAskRemove(true)} />
      )}
      {open && askRemove && (
        <ConfirmDialog title={`Retirer ${open.ref || open.customerName} ?`} confirmLabel="Retirer" danger busy={removing} onClose={() => setAskRemove(false)} onConfirm={() => remove(open)}
          message={`Elle ne comptera plus pour ${open.recoveryCommercialName}. La commande garde son statut, et le retrait est noté dans son historique.`} />
      )}
      {editing && (
        <RecoveryModal order={{ id: editing.orderId, ref: editing.ref, customerName: editing.customerName, commercialName: editing.orderCommercialName }} actions={actions}
          onClose={() => setEditing(null)} onSaved={() => router.refresh()} />
      )}
    </div>
  );
}

function FilterSelect({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  const missing = value && !options.some(([key]) => key === value);
  return (
    <select className={`dl-select${value ? " is-on" : ""}`} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
      <option value="">{all}</option>
      {missing && <option value={value}>Aucune sur cette période</option>}
      {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  );
}

function RecoveryDrawer({ row, canManage, blocked, onClose, onEdit, onRemove }: {
  row: RecoveryRow; canManage: boolean; blocked: boolean; onClose: () => void; onEdit: () => void; onRemove: () => void;
}) {
  useDialogKeys(onClose, blocked);
  const outcome = outcomeOf(row.status);
  const phones = [row.customerPhone, row.customerPhone2].filter((phone): phone is string => Boolean(phone?.trim()));
  return createPortal(
    <div className="dl-drawer-root">
      <div className="dl-drawer-backdrop" onClick={onClose} />
      <aside className="dl-drawer" role="dialog" aria-modal="true" aria-label={`Récupération de ${row.ref || row.customerName}`}>
        <header>
          <div><h2>{row.ref || "Sans référence"}</h2><Outcome status={row.status} /></div>
          <button type="button" autoFocus className="dl-icon-btn" onClick={onClose} aria-label="Fermer"><X size={18} aria-hidden /></button>
        </header>
        <div className="dl-drawer-body">
          {outcome === "back" && (
            <p className="dl-notice"><AlertTriangle size={15} aria-hidden /> <span>Cette commande n&apos;est pas livrée et ne compte pas. {!canManage && "Un administrateur peut la relancer."}</span></p>
          )}
          <section>
            <h3>Client</h3>
            <p className="dl-drawer-name">{row.customerName}</p>
            <div className="dl-panel-actions">
              {phones.map((phone) => <a key={phone} className="dl-btn" href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone size={15} aria-hidden /> {phone}</a>)}
            </div>
          </section>
          <section>
            <h3>Récupération</h3>
            <dl>
              <div><dt>Récupérée par</dt><dd>{row.recoveryCommercialName}</dd></div>
              <div><dt>Vendue par</dt><dd>{row.orderCommercialName || "—"}</dd></div>
              <div><dt>Statut à la saisie</dt><dd>{statusLabel(row.fromStatus)}</dd></div>
              <div><dt>Dernier retour ou report</dt><dd>{day(row.returnedAt)}</dd></div>
              <div><dt>Intervention</dt><dd>{day(row.interventionAt)}</dd></div>
              <div><dt>Livraison finale</dt><dd>{day(row.deliveredAt)}</dd></div>
              <div className="is-total"><dt>{row.recovered ? "Encaissé" : "À encaisser"}</dt><dd>{formatPrice(row.recovered ? row.amount : row.expected)}</dd></div>
            </dl>
          </section>
          {row.note && <section><h3>Commentaire</h3><p className="dl-drawer-note">{row.note}</p></section>}
          <section>
            {row.updatedByName && <p className="rec-author">Dernière saisie par {row.updatedByName}</p>}
            {row.ref && <Link className="dl-text-btn" href={orderHref(row.ref)}><ExternalLink size={14} aria-hidden /> Ouvrir dans les commandes</Link>}
          </section>
        </div>
        {canManage && (
          <footer>
            <button type="button" className="dl-btn is-danger" onClick={onRemove}><Trash2 size={15} aria-hidden /> Retirer</button>
            <button type="button" className="dl-btn is-primary" onClick={onEdit}>{outcome === "back" ? <><RotateCcw size={15} aria-hidden /> Relancer</> : <><Pencil size={15} aria-hidden /> Modifier</>}</button>
          </footer>
        )}
      </aside>
    </div>,
    document.body,
  );
}
