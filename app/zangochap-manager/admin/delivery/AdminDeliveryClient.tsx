"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Clock, FileText, List, MoreHorizontal, PackageCheck, Printer, Search,
  ShieldCheck, SlidersHorizontal, UserMinus, UserPlus, Users, X, Zap,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { formatPrice } from "@/lib/constants";
import { reloadOnStaleServerAction } from "@/lib/stale-server-action";
import { assignOrderToDeliveryman, bulkAssignOrders, reopenDeliveryOrder, updateOrderStatus } from "@/modules/orders/actions";
import DeliveryDispatchAuditModal, { type DispatchAuditActions } from "@/modules/orders/components/DeliveryDispatchAuditModal";
import DeliveryDispatchModal, { type DispatchActions } from "@/modules/orders/components/DeliveryDispatchModal";
import DeliveryArchives from "./DeliveryArchives";
import DeliveryBoard, { UNASSIGNED } from "./DeliveryBoard";
import { ConfirmDialog, OrderDrawer, ReopenDialog, RescheduleDialog, RiderPicker } from "./DeliveryDialogs";
import DeliveryList from "./DeliveryList";
import DeliverySheets from "./DeliverySheets";
import {
  STATUS_TABS, buildSheets, canAssign, canAutoDispatch, communeOf, dateKey, isLate, matchesPeriod, matchesSearch, matchesStatus,
  needsRider, nextDeliveryKey, parseKey, periodLabel, plural, relativeDay, shiftKey, sumAmount,
  type DeliveryAdminOrder, type Deliveryman, type Period, type StatusFilter, type ViewMode,
} from "./delivery-utils";
import "./admin-delivery-client.css";
import "./delivery-screen.css";

interface AdminDeliveryClientProps {
  activeOrders: DeliveryAdminOrder[];
  archivedOrders: DeliveryAdminOrder[];
  deliverymen: Deliveryman[];
  // Apercu local fictif uniquement (/dev/delivery-preview) : remplace les Server Actions.
  demoActions?: {
    assign?: typeof assignOrderToDeliveryman;
    bulkAssign?: typeof bulkAssignOrders;
    dispatch?: Partial<DispatchActions>;
    audit?: Partial<DispatchAuditActions>;
  };
}

const VIEWS: { key: ViewMode; label: string; icon: React.ReactNode }[] = [
  { key: "liste", label: "Liste", icon: <List size={16} aria-hidden /> },
  { key: "livreurs", label: "Livreurs", icon: <Users size={16} aria-hidden /> },
  { key: "fiches", label: "Fiches", icon: <Printer size={16} aria-hidden /> },
  { key: "archives", label: "Archives", icon: <Archive size={16} aria-hidden /> },
];

const PERIOD_CODES = { retard: "late", "sans-date": "undated", toutes: "all" } as const;
const MAX_BULK = 500;

function readPeriod(value: string | null, fallback: string): Period {
  if (value && value in PERIOD_CODES) return { kind: PERIOD_CODES[value as keyof typeof PERIOD_CODES] };
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseKey(value).getTime())) return { kind: "day", date: value };
  return { kind: "day", date: fallback };
}

function periodCode(period: Period) {
  if (period.kind === "day") return period.date;
  return Object.entries(PERIOD_CODES).find(([, kind]) => kind === period.kind)![0];
}

export default function AdminDeliveryClient({ activeOrders, archivedOrders, deliverymen, demoActions }: AdminDeliveryClientProps) {
  const assignAction = demoActions?.assign ?? assignOrderToDeliveryman;
  const bulkAssignAction = demoActions?.bulkAssign ?? bulkAssignOrders;
  const router = useRouter();
  const params = useSearchParams();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [defaultDay] = useState(nextDeliveryKey);

  // Vue et filtres repris de l'adresse : un rechargement ou un lien partage garde l'ecran.
  const [view, setView] = useState<ViewMode>(() => VIEWS.find((item) => item.key === params.get("vue"))?.key || "liste");
  const [period, setPeriod] = useState<Period>(() => readPeriod(params.get("date"), defaultDay));
  const [status, setStatus] = useState<StatusFilter>(() => STATUS_TABS.find((item) => item.key === params.get("statut"))?.key || "ALL");
  const [riderFilter, setRiderFilter] = useState(() => params.get("livreur") || "");
  const [communeFilter, setCommuneFilter] = useState(() => params.get("commune") || "");
  const [search, setSearch] = useState("");
  const [grouped, setGrouped] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [boardRider, setBoardRider] = useState(UNASSIGNED);

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [assignIds, setAssignIds] = useState<string[] | null>(null);
  const [confirmation, setConfirmation] = useState<{ title: string; message: string; label: string; danger?: boolean; ids: string[]; rider: Deliveryman | null } | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [reopenOrder, setReopenOrder] = useState<DeliveryAdminOrder | null>(null);
  const [dispatchRequest, setDispatchRequest] = useState<{ date: string; orderIds?: string[] } | null>(null);
  const [auditDate, setAuditDate] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const dragIds = useRef<string[]>([]);

  const clearSelection = useCallback(() => setPicked(new Set()), []);
  const changePeriod = (next: Period) => { setPeriod(next); clearSelection(); };
  const changeView = (next: ViewMode) => { setView(next); clearSelection(); };
  const day = period.kind === "day" ? period.date : null;

  useEffect(() => {
    const url = new URL(window.location.href);
    const sync = (key: string, value: string) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
    sync("vue", view === "liste" ? "" : view);
    sync("date", day === defaultDay ? "" : periodCode(period));
    sync("statut", status === "ALL" ? "" : status);
    sync("livreur", riderFilter);
    sync("commune", communeFilter);
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [view, period, day, status, riderFilter, communeFilter, defaultDay]);

  // « / » place le curseur dans la recherche ; Echap vide la selection.
  const dialogOpen = Boolean(openId || assignIds || confirmation || rescheduleId || reopenOrder || dispatchRequest || auditDate);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialogOpen) return;
      const typing = (event.target as HTMLElement).closest?.("input, textarea, select");
      if (event.key === "/" && !typing) { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") { setShowMenu(false); if (!typing) clearSelection(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dialogOpen, clearSelection]);

  // ---------- Donnees affichees ----------

  const orderById = useMemo(() => new Map(activeOrders.map((order) => [order.id, order])), [activeOrders]);
  const attention = useMemo(() => {
    const today = dateKey(new Date());
    return { late: activeOrders.filter((order) => isLate(order, today)).length, undated: activeOrders.filter((order) => !order.deliveryDate).length };
  }, [activeOrders]);
  const activeRiderIds = useMemo(() => {
    const ids = new Set(deliverymen.filter((rider) => (rider.recentCount || 0) > 0).map((rider) => rider.id));
    activeOrders.forEach((order) => { if (order.deliverymanId) ids.add(order.deliverymanId); });
    return ids;
  }, [deliverymen, activeOrders]);

  const periodOrders = useMemo(() => activeOrders.filter((order) => matchesPeriod(order, period)), [activeOrders, period]);
  const communeChoices = useMemo(() => {
    const counts = new Map<string, number>();
    (view === "archives" ? archivedOrders : periodOrders).forEach((order) => counts.set(communeOf(order), (counts.get(communeOf(order)) || 0) + 1));
    if (communeFilter && !counts.has(communeFilter)) counts.set(communeFilter, 0);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [periodOrders, archivedOrders, view, communeFilter]);

  const matchesFilters = useCallback((order: DeliveryAdminOrder) =>
    matchesSearch(order, search)
    && (!riderFilter || order.deliverymanId === riderFilter)
    && (!communeFilter || communeOf(order) === communeFilter), [search, riderFilter, communeFilter]);

  const scopeOrders = useMemo(() => periodOrders.filter(matchesFilters), [periodOrders, matchesFilters]);
  const boardOrders = useMemo(
    () => periodOrders.filter((order) => matchesSearch(order, search) && (!communeFilter || communeOf(order) === communeFilter)),
    [periodOrders, search, communeFilter],
  );
  const visibleOrders = useMemo(() => {
    if (view === "livreurs") {
      return boardOrders.filter((order) => (boardRider === UNASSIGNED ? needsRider(order) : !needsRider(order) && order.deliverymanId === boardRider));
    }
    return view === "liste" ? scopeOrders.filter((order) => matchesStatus(order, status)) : [];
  }, [view, boardOrders, boardRider, scopeOrders, status]);
  const statusCounts = useMemo(
    () => new Map(STATUS_TABS.map(({ key }) => [key, scopeOrders.filter((order) => matchesStatus(order, key)).length])),
    [scopeOrders],
  );
  const archives = useMemo(() => archivedOrders.filter(matchesFilters), [archivedOrders, matchesFilters]);
  const sheets = useMemo(() => {
    // Un colis attribue sans date figure aussi sur la fiche du jour, sinon il serait oublie.
    const base = activeOrders.filter((order) => matchesPeriod(order, period) || (period.kind === "day" && order.deliverymanId && !order.deliveryDate));
    return buildSheets(base.filter(matchesFilters), deliverymen);
  }, [activeOrders, period, matchesFilters, deliverymen]);

  // Une action groupee ne porte que sur des colis visibles a l'ecran.
  const selection = useMemo(() => visibleOrders.filter((order) => picked.has(order.id) && canAssign(order)), [visibleOrders, picked]);
  const selectedIds = useMemo(() => new Set(selection.map((order) => order.id)), [selection]);
  const autoOrders = scopeOrders.filter(canAutoDispatch);
  const toAssign = periodOrders.filter(needsRider).length;
  const filterCount = Number(Boolean(riderFilter)) + Number(Boolean(communeFilter));
  const isFiltered = Boolean(search.trim()) || filterCount > 0;
  const accountingHref = day ? `/zangochap-manager/accounting/sessions/by-date/${day}` : null;

  const clearFilters = () => { setSearch(""); setRiderFilter(""); setCommuneFilter(""); };
  const toggle = (ids: string[], on: boolean) => setPicked((current) => {
    const next = new Set(current);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    return next;
  });

  // ---------- Actions ----------

  const run = (action: () => Promise<void>) => startTransition(async () => {
    try {
      await action();
      router.refresh();
    } catch (error: unknown) {
      if (reloadOnStaleServerAction(error)) return;
      showToast(error instanceof Error ? error.message : "Une erreur est survenue. Réessayez.", "error");
    }
  });

  /** Attribue (ou retire si rider = null) en laissant de cote les colis deja chez ce livreur. */
  const assign = (ids: string[], rider: Deliveryman | null) => {
    const targets = ids.filter((id) => {
      const order = orderById.get(id);
      if (!order || !canAssign(order)) return false;
      return rider ? needsRider(order) || order.deliverymanId !== rider.id : Boolean(order.deliverymanId);
    });
    const finish = () => { setAssignIds(null); setConfirmation(null); };
    if (targets.length === 0) { finish(); showToast(rider ? `Déjà chez ${rider.name}` : "Aucun livreur à retirer", "error"); return; }
    if (targets.length > MAX_BULK) { showToast(`${MAX_BULK} colis maximum à la fois.`, "error"); return; }
    const target = rider?.id || UNASSIGNED;
    run(async () => {
      if (targets.length === 1) {
        await assignAction(targets[0], target);
        showToast(rider ? `${orderById.get(targets[0])?.ref} confié à ${rider.name}` : "Livreur retiré", "success");
        toggle(targets, false);
      } else {
        const result = await bulkAssignAction(targets, target);
        const done = `${result.assignedCount} colis ${rider ? `confiés à ${rider.name}` : "sans livreur"}`;
        if (result.skipped.length > 0) {
          const detail = result.skipped.slice(0, 3).map((item) => `${item.ref} : ${item.reason}`).join(" · ");
          showToast(`${done}. ${result.skipped.length} non traités — ${detail}${result.skipped.length > 3 ? "…" : ""}`, "error");
        } else showToast(done, "success");
        setPicked(new Set(result.skipped.map((item) => item.orderId)));
      }
      finish();
    });
  };

  const askRemove = (ids: string[]) => setConfirmation({
    title: ids.length > 1 ? `Retirer le livreur de ${ids.length} colis ?` : "Retirer le livreur ?",
    message: "Le colis n'aura plus de livreur. Son statut ne change pas : un colis « En livraison » le reste jusqu'à sa nouvelle attribution.",
    label: "Retirer le livreur", danger: true, ids, rider: null,
  });

  const dropOn = (riderId: string) => {
    const ids = dragIds.current;
    dragIds.current = [];
    if (ids.length === 0 || riderId === boardRider) return;
    if (riderId === UNASSIGNED) { askRemove(ids); return; }
    const rider = deliverymen.find((item) => item.id === riderId);
    if (!rider) return;
    setConfirmation({
      title: `Confier ${ids.length > 1 ? `${ids.length} colis` : orderById.get(ids[0])?.ref} à ${rider.name} ?`,
      message: "Le livreur reçoit une notification et les colis emballés passent « En livraison ».",
      label: `Confier à ${rider.name}`, ids, rider,
    });
  };

  const openDispatch = () => {
    if (!day) return;
    // Sans filtre : tous les colis du jour. Avec filtres : seulement ceux du perimetre affiche.
    setDispatchRequest({ date: day, orderIds: isFiltered ? scopeOrders.map((order) => order.id) : undefined });
  };

  const openOrder = openId ? orderById.get(openId) : undefined;
  const rescheduleOrder = rescheduleId ? orderById.get(rescheduleId) : undefined;
  const assignOrders = (assignIds || []).map((id) => orderById.get(id)).filter((order): order is DeliveryAdminOrder => Boolean(order));
  const relative = day ? relativeDay(day) : null;
  const inPreparation = view !== "archives";

  const list = (
    <DeliveryList
      key={`${view}-${periodCode(period)}-${boardRider}`}
      orders={visibleOrders} selected={selectedIds} grouped={grouped} showDate={!day} draggable={view === "livreurs"} busy={isPending}
      onToggle={toggle} onOpen={(order) => setOpenId(order.id)} onAssign={(order) => setAssignIds([order.id])}
      onDragStart={(order, event) => {
        dragIds.current = selectedIds.has(order.id) ? [...selectedIds] : [order.id];
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", order.ref || order.id);
      }}
    />
  );

  return (
    <div className="content dl">
      <header className="dl-top no-print">
        <div className="dl-segment dl-views" role="group" aria-label="Affichage">
          {VIEWS.map((item) => <button key={item.key} type="button" aria-pressed={view === item.key} onClick={() => changeView(item.key)}>{item.icon} {item.label}</button>)}
        </div>
        {inPreparation && (
          <div className="dl-actions">
            <div className="dl-secondary" data-open={showMenu}>
              <Link href="/zangochap-manager/admin/delivery/planning" className="dl-btn" title="Jours de travail, absences, communes et plafonds des livreurs"><CalendarClock size={15} aria-hidden /> Planning</Link>
              {accountingHref && <Link href={accountingHref} className="dl-btn" title="Validation comptable des livraisons de cette date"><FileText size={15} aria-hidden /> Compta</Link>}
              <button type="button" className="dl-btn" onClick={() => { setShowMenu(false); setAuditDate(day); }} disabled={isPending || !day}
                title={day ? "Repérer et corriger les colis mal attribués" : "Choisissez d'abord une date"}><ShieldCheck size={15} aria-hidden /> Contrôler</button>
            </div>
            <button type="button" className="dl-icon-btn dl-menu-btn" onClick={() => setShowMenu((value) => !value)} aria-expanded={showMenu} aria-label="Planning, compta et contrôle"><MoreHorizontal size={18} aria-hidden /></button>
            <button type="button" className="dl-btn is-primary dl-dispatch" onClick={openDispatch} disabled={isPending || !day || autoOrders.length === 0}
              title={!day ? "Choisissez d'abord une date" : autoOrders.length === 0 ? "Aucun colis prêt à répartir" : "Proposer un livreur pour chaque colis, à valider avant l'envoi"}>
              <Zap size={15} aria-hidden /> Répartir {autoOrders.length > 0 && day ? `${autoOrders.length} colis` : ""}
            </button>
          </div>
        )}
      </header>

      {inPreparation && (
        <div className="dl-when no-print">
          <div className="dl-period">
            <button type="button" className="dl-icon-btn" onClick={() => changePeriod({ kind: "day", date: shiftKey(day || defaultDay, -1) })} aria-label="Jour précédent"><ChevronLeft size={18} aria-hidden /></button>
            <label className="dl-date">
              <CalendarDays size={20} aria-hidden />
              <span>
                <strong>{periodLabel(period)}</strong>
                <small>{relative ? `${relative} · ` : ""}{plural(periodOrders.length, "colis", "colis")}{periodOrders.length > 0 && (toAssign ? ` · ${toAssign} à attribuer` : " · tout est attribué")}{periodOrders.length > 0 && <span> · {formatPrice(sumAmount(periodOrders))} à encaisser</span>}</small>
              </span>
              <input type="date" value={day || ""} aria-label="Choisir la date de livraison"
                onChange={(event) => event.target.value && changePeriod({ kind: "day", date: event.target.value })}
                onClick={(event) => { try { event.currentTarget.showPicker(); } catch { /* saisie au clavier */ } }} />
            </label>
            <button type="button" className="dl-icon-btn" onClick={() => changePeriod({ kind: "day", date: shiftKey(day || defaultDay, 1) })} aria-label="Jour suivant"><ChevronRight size={18} aria-hidden /></button>
          </div>
          <div className="dl-quick" role="group" aria-label="Accès rapide aux dates">
            <button type="button" aria-pressed={day === dateKey(new Date())} onClick={() => changePeriod({ kind: "day", date: dateKey(new Date()) })}>Aujourd&apos;hui</button>
            <button type="button" aria-pressed={day === defaultDay} onClick={() => changePeriod({ kind: "day", date: defaultDay })}>{relativeDay(defaultDay) || "Lundi"}</button>
            <button type="button" aria-pressed={period.kind === "all"} onClick={() => changePeriod({ kind: "all" })}>Toutes les dates</button>
            {attention.late > 0 && <button type="button" className="is-alert" aria-pressed={period.kind === "late"} onClick={() => changePeriod({ kind: "late" })}><Clock size={14} aria-hidden /> {attention.late} en retard</button>}
            {attention.undated > 0 && <button type="button" className="is-alert" aria-pressed={period.kind === "undated"} onClick={() => changePeriod({ kind: "undated" })}><CalendarDays size={14} aria-hidden /> {attention.undated} sans date</button>}
          </div>
        </div>
      )}

      <div className="dl-bar no-print">
        <label className="dl-search">
          <Search size={16} aria-hidden />
          <input ref={searchRef} type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Référence, client, téléphone, adresse" aria-label="Rechercher un colis" />
          {search && <button type="button" onClick={() => { setSearch(""); searchRef.current?.focus(); }} aria-label="Effacer la recherche"><X size={15} aria-hidden /></button>}
        </label>
        <button type="button" className="dl-btn dl-filter-btn" aria-expanded={showFilters} onClick={() => setShowFilters((value) => !value)}>
          <SlidersHorizontal size={15} aria-hidden /> Filtres{filterCount > 0 && ` (${filterCount})`}
        </button>
        <div className="dl-filters" data-open={showFilters}>
          {view !== "livreurs" && (
            <select className={`dl-select${riderFilter ? " is-on" : ""}`} value={riderFilter} onChange={(event) => setRiderFilter(event.target.value)} aria-label="Filtrer par livreur">
              <option value="">Tous les livreurs</option>
              <optgroup label="Équipe active">{deliverymen.filter((rider) => activeRiderIds.has(rider.id)).map((rider) => <option key={rider.id} value={rider.id}>{rider.name}</option>)}</optgroup>
              {deliverymen.some((rider) => !activeRiderIds.has(rider.id)) && (
                <optgroup label="Sans activité récente">{deliverymen.filter((rider) => !activeRiderIds.has(rider.id)).map((rider) => <option key={rider.id} value={rider.id}>{rider.name}</option>)}</optgroup>
              )}
            </select>
          )}
          <select className={`dl-select${communeFilter ? " is-on" : ""}`} value={communeFilter} onChange={(event) => setCommuneFilter(event.target.value)} aria-label="Filtrer par commune">
            <option value="">Toutes les communes</option>
            {communeChoices.map(([commune, count]) => <option key={commune} value={commune}>{commune} ({count})</option>)}
          </select>
          {filterCount > 0 && <button type="button" className="dl-text-btn" onClick={clearFilters}>Effacer</button>}
        </div>
      </div>

      {view === "liste" && (
        <div className="dl-card">
          <div className="dl-card-head">
            <div className="dl-tabs" role="group" aria-label="Filtrer par état">
              {STATUS_TABS.map(({ key, label }) => (
                <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)}>
                  {label} <b className={(key === "TO_ASSIGN" || key === "CHECK") && statusCounts.get(key) ? "is-alert" : ""}>{statusCounts.get(key)}</b>
                </button>
              ))}
            </div>
            <label className="dl-toggle"><input type="checkbox" className="dl-check" checked={grouped} onChange={(event) => setGrouped(event.target.checked)} /> Grouper par commune</label>
          </div>
          {visibleOrders.length > 0 ? list : (
            <div className="dl-empty">
              <PackageCheck size={28} aria-hidden />
              <h2>{periodOrders.length === 0 ? "Aucun colis pour cette période" : status === "TO_ASSIGN" && !isFiltered ? "Tous les colis sont attribués" : "Aucun colis ne correspond"}</h2>
              <p>{periodOrders.length === 0 ? "Choisissez un autre jour ou affichez toutes les dates." : "Modifiez la recherche, les filtres ou l'état choisi."}</p>
              {periodOrders.length === 0
                ? period.kind !== "all" && <button type="button" className="dl-btn" onClick={() => changePeriod({ kind: "all" })}>Voir toutes les dates</button>
                : <button type="button" className="dl-btn" onClick={() => { clearFilters(); setStatus("ALL"); }}>Tout afficher</button>}
            </div>
          )}
        </div>
      )}

      {view === "livreurs" && (
        <DeliveryBoard
          orders={boardOrders} deliverymen={deliverymen} activeRiderIds={activeRiderIds} current={boardRider}
          onSelect={(id) => { setBoardRider(id); clearSelection(); }} onDropOn={dropOn}
          onSheet={(id) => { setRiderFilter(id); changeView("fiches"); }}
        >
          {visibleOrders.length > 0 ? list : (
            <div className="dl-empty">
              <PackageCheck size={28} aria-hidden />
              <h2>{boardRider === UNASSIGNED ? "Rien à attribuer" : "Aucun colis chez ce livreur"}</h2>
              <p>{isFiltered ? "Aucun colis ne correspond à la recherche ou aux filtres." : "Choisissez un livreur dans la liste pour voir ses colis."}</p>
            </div>
          )}
        </DeliveryBoard>
      )}

      {view === "fiches" && (
        <DeliverySheets sheets={sheets} dateLabel={periodLabel(period)} fileDate={periodCode(period)} accountingHref={accountingHref} isFiltered={isFiltered} onClearFilters={clearFilters} />
      )}

      {view === "archives" && (
        <DeliveryArchives orders={archives} totalLoaded={archivedOrders.length} busy={isPending} onReopen={setReopenOrder} isFiltered={isFiltered} onClearFilters={clearFilters} />
      )}

      {selection.length > 0 && (
        <div className="dl-bulk no-print" role="region" aria-label="Actions sur la sélection">
          <button type="button" onClick={clearSelection} aria-label="Annuler la sélection"><X size={18} aria-hidden /></button>
          <p><strong>{plural(selection.length, "colis", "colis")}</strong><span>{formatPrice(sumAmount(selection))}</span></p>
          {selection.some((order) => order.deliverymanId) && (
            <button type="button" className="dl-bulk-remove" onClick={() => askRemove(selection.filter((order) => order.deliverymanId).map((order) => order.id))} disabled={isPending}>
              <UserMinus size={16} aria-hidden /> <span>Retirer le livreur</span>
            </button>
          )}
          <button type="button" className="dl-btn is-primary" onClick={() => setAssignIds(selection.map((order) => order.id))} disabled={isPending}><UserPlus size={16} aria-hidden /> Attribuer</button>
        </div>
      )}

      {openOrder && (
        <OrderDrawer order={openOrder} busy={isPending} blocked={Boolean(assignIds || rescheduleId || confirmation)} onClose={() => setOpenId(null)}
          onAssign={() => setAssignIds([openOrder.id])} onReschedule={() => setRescheduleId(openOrder.id)} />
      )}
      {assignOrders.length > 0 && !confirmation && (
        <RiderPicker orders={assignOrders} allOrders={activeOrders} deliverymen={deliverymen} activeRiderIds={activeRiderIds} busy={isPending}
          onClose={() => setAssignIds(null)} onConfirm={(rider) => assign(assignOrders.map((order) => order.id), rider)}
          onRemove={() => askRemove(assignOrders.filter((order) => order.deliverymanId).map((order) => order.id))} />
      )}
      {confirmation && (
        <ConfirmDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.label} danger={confirmation.danger} busy={isPending}
          onClose={() => setConfirmation(null)} onConfirm={() => assign(confirmation.ids, confirmation.rider)} />
      )}
      {rescheduleOrder && (
        <RescheduleDialog order={rescheduleOrder} busy={isPending} onClose={() => setRescheduleId(null)}
          onConfirm={(note, date) => run(async () => {
            await updateOrderStatus(rescheduleOrder.id, "REPRO_DISPO", note, undefined, date);
            showToast(`${rescheduleOrder.ref} reporté`, "success");
            setRescheduleId(null);
            setOpenId(null);
          })} />
      )}
      {reopenOrder && (
        <ReopenDialog order={reopenOrder} busy={isPending} onClose={() => setReopenOrder(null)}
          onConfirm={(note) => run(async () => {
            await reopenDeliveryOrder(reopenOrder.id, note);
            showToast(`${reopenOrder.ref} remise en livraison`, "success");
            setReopenOrder(null);
          })} />
      )}
      {dispatchRequest && (
        <DeliveryDispatchModal
          date={dispatchRequest.date} orderIds={dispatchRequest.orderIds} actions={demoActions?.dispatch}
          onClose={() => { setDispatchRequest(null); router.refresh(); }}
          onApplied={(count) => { clearSelection(); showToast(`${count} colis attribués`, "success"); }}
          onOpenAudit={() => { setAuditDate(dispatchRequest.date); setDispatchRequest(null); router.refresh(); }}
        />
      )}
      {auditDate && (
        <DeliveryDispatchAuditModal
          date={auditDate} actions={demoActions?.audit}
          onClose={() => { setAuditDate(null); router.refresh(); }}
          onApplied={(count) => { clearSelection(); showToast(`${count} colis corrigés`, "success"); }}
        />
      )}
    </div>
  );
}
