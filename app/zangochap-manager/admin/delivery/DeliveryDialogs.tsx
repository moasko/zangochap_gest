"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Check, ExternalLink, Phone, Search, Undo2, UserMinus, UserPlus, X } from "lucide-react";
import Modal from "@/components/Modal";
import { StatusBadge } from "@/components/UI";
import { formatPrice, getInitials } from "@/lib/constants";
import {
  canAssign, canReschedule, communeOf, getChecks, longDay, needsRider, nextDeliveryKey, orderAmount, orderDay, plural, sumAmount,
  type DeliveryAdminOrder, type Deliveryman,
} from "./delivery-utils";

/** Echap ferme la fenetre ; le focus revient ensuite sur l'element de depart. */
export function useDialogKeys(onClose: () => void, disabled = false) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !disabled) { event.stopPropagation(); onClose(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose, disabled]);
  useEffect(() => {
    const origin = document.activeElement as HTMLElement | null;
    return () => origin?.focus?.();
  }, []);
}

// ---------- Choix du livreur ----------

export function RiderPicker({ orders, allOrders, deliverymen, activeRiderIds, busy, onClose, onConfirm, onRemove }: {
  orders: DeliveryAdminOrder[]; allOrders: DeliveryAdminOrder[]; deliverymen: Deliveryman[]; activeRiderIds: Set<string>;
  busy: boolean; onClose: () => void; onConfirm: (rider: Deliveryman) => void; onRemove: () => void;
}) {
  useDialogKeys(onClose, busy);
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [showDormant, setShowDormant] = useState(false);

  // Charge et zones calculees sur les dates des colis choisis, pas sur le filtre de l'ecran.
  const riders = useMemo(() => {
    const days = new Set(orders.map(orderDay));
    const communes = new Set(orders.map(communeOf));
    const stats = new Map<string, { count: number; near: Set<string> }>();
    for (const order of allOrders) {
      if (needsRider(order) || !days.has(orderDay(order))) continue;
      const entry = stats.get(order.deliverymanId!) || { count: 0, near: new Set<string>() };
      entry.count += 1;
      if (communes.has(communeOf(order))) entry.near.add(communeOf(order));
      stats.set(order.deliverymanId!, entry);
    }
    return deliverymen
      .map((rider) => ({ rider, count: stats.get(rider.id)?.count || 0, near: [...(stats.get(rider.id)?.near || [])], active: activeRiderIds.has(rider.id) }))
      .sort((a, b) => Number(b.active) - Number(a.active) || Number(b.near.length > 0) - Number(a.near.length > 0) || a.rider.name.localeCompare(b.rider.name));
  }, [orders, allOrders, deliverymen, activeRiderIds]);

  const search = query.trim().toLowerCase();
  const visible = riders.filter((item) => (search ? item.rider.name.toLowerCase().includes(search) : item.active || showDormant));
  const dormant = riders.filter((item) => !item.active).length;
  const chosen = riders.find((item) => item.rider.id === choice)?.rider;
  const alreadyThere = (id: string) => orders.every((order) => !needsRider(order) && order.deliverymanId === id);
  const moved = orders.filter((order) => !needsRider(order) && order.deliverymanId !== choice).length;
  const removable = orders.some((order) => order.deliverymanId);
  const single = orders.length === 1 ? orders[0] : null;
  const label = single ? "ce colis" : `${orders.length} colis`;

  return (
    <Modal
      isOpen
      onClose={busy ? () => undefined : onClose}
      className="dl-modal"
      title={single ? `Livreur pour ${single.ref}` : `Livreur pour ${orders.length} colis`}
      footer={
        <>
          {removable && <button type="button" className="dl-btn is-danger dl-push-left" onClick={onRemove} disabled={busy}><UserMinus size={15} aria-hidden /> Retirer le livreur</button>}
          <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>Annuler</button>
          <button type="button" className="dl-btn is-primary" onClick={() => chosen && onConfirm(chosen)} disabled={busy || !chosen}>
            <Check size={15} aria-hidden /> {busy ? "Attribution…" : chosen ? `Confier à ${chosen.name}` : "Choisir un livreur"}
          </button>
        </>
      }
    >
      <p className="dl-modal-intro">
        {single ? `${single.customerName} · ${communeOf(single)} · ${formatPrice(orderAmount(single))}` : `${[...new Set(orders.map(communeOf))].slice(0, 4).join(", ")} · ${formatPrice(sumAmount(orders))}`}
      </p>
      <label className="dl-search">
        <Search size={16} aria-hidden />
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Chercher un livreur" aria-label="Chercher un livreur" />
      </label>
      <div className="dl-picker" role="radiogroup" aria-label="Livreurs">
        {visible.map(({ rider, count, near }) => (
          <label key={rider.id} className={`dl-pick${choice === rider.id ? " is-active" : ""}${alreadyThere(rider.id) ? " is-disabled" : ""}`}>
            <input type="radio" name="dl-rider" checked={choice === rider.id} disabled={busy || alreadyThere(rider.id)} onChange={() => setChoice(rider.id)} />
            <i className="dl-avatar" aria-hidden>{getInitials(rider.name)}</i>
            <span>
              <strong>{rider.name}</strong>
              <small>{alreadyThere(rider.id) ? "Livreur actuel" : near.length ? `Déjà à ${near.slice(0, 2).join(", ")}` : count ? "Autre zone ce jour-là" : "Aucun colis ce jour-là"}</small>
            </span>
            <b>{count}</b>
          </label>
        ))}
        {visible.length === 0 && <p className="dl-modal-intro">Aucun livreur trouvé.</p>}
      </div>
      {!search && dormant > 0 && !showDormant && (
        <button type="button" className="dl-text-btn" onClick={() => setShowDormant(true)}>Afficher {plural(dormant, "compte")} sans activité récente</button>
      )}
      <p className="dl-modal-hint">
        Le livreur reçoit une notification et les colis emballés passent « En livraison ».
        {chosen && moved > 0 && ` ${moved > 1 ? `${moved} colis changeront` : `${single ? "Ce colis" : "1 colis"} changera`} de livreur.`}
        {!chosen && ` Choisissez à qui confier ${label}.`}
      </p>
    </Modal>
  );
}

// ---------- Confirmation ----------

export function ConfirmDialog({ title, message, confirmLabel, cancelLabel = "Annuler", danger, busy, onClose, onConfirm }: {
  title: string; message: string; confirmLabel: string; cancelLabel?: string; danger?: boolean; busy: boolean; onClose: () => void; onConfirm: () => void;
}) {
  useDialogKeys(onClose, busy);
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title={title} className="dl-modal is-small" footer={
      <>
        <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>{cancelLabel}</button>
        <button type="button" autoFocus className={`dl-btn ${danger ? "is-danger" : "is-primary"}`} onClick={onConfirm} disabled={busy}>{busy ? "En cours…" : confirmLabel}</button>
      </>
    }>
      <p className="dl-modal-text">{message}</p>
    </Modal>
  );
}

// ---------- Report a une autre date ----------

const REPRO_REASONS = ["Client indisponible", "Le client demande un autre jour", "Adresse à confirmer", "Fin de tournée"];

export function RescheduleDialog({ order, busy, onClose, onConfirm }: {
  order: DeliveryAdminOrder; busy: boolean; onClose: () => void; onConfirm: (note: string, date: string) => void;
}) {
  useDialogKeys(onClose, busy);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [date, setDate] = useState(nextDeliveryKey);
  const note = [reason, details.trim()].filter(Boolean).join(" - ");
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title={`Reporter ${order.ref}`} className="dl-modal" footer={
      <>
        <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>Annuler</button>
        <button type="button" className="dl-btn is-primary" onClick={() => onConfirm(note, date)} disabled={busy || !date || !note}>
          <CalendarClock size={15} aria-hidden /> {busy ? "Report…" : "Reporter la livraison"}
        </button>
      </>
    }>
      <p className="dl-modal-intro">Le colis reste emballé et passe en « Repro-dispo ». Il faudra l&apos;attribuer de nouveau pour la nouvelle date.</p>
      <label className="dl-field">Nouvelle date de livraison
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      <fieldset className="dl-field">
        <legend>Motif</legend>
        <div className="dl-reasons">
          {REPRO_REASONS.map((item) => (
            <button key={item} type="button" aria-pressed={reason === item} onClick={() => setReason(reason === item ? "" : item)}>{item}</button>
          ))}
        </div>
      </fieldset>
      <label className="dl-field">Précision {reason ? "(facultatif)" : "(obligatoire sans motif)"}
        <textarea value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Pour le bureau ou le prochain livreur" />
      </label>
    </Modal>
  );
}

// ---------- Correction d'une livraison terminee ----------

export function ReopenDialog({ order, busy, onClose, onConfirm }: {
  order: DeliveryAdminOrder; busy: boolean; onClose: () => void; onConfirm: (note: string) => void;
}) {
  useDialogKeys(onClose, busy);
  const [note, setNote] = useState("");
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title={`Corriger ${order.ref}`} className="dl-modal" footer={
      <>
        <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>Annuler</button>
        <button type="button" className="dl-btn is-primary" onClick={() => onConfirm(note.trim())} disabled={busy || !note.trim()}>
          <Undo2 size={15} aria-hidden /> {busy ? "Correction…" : "Remettre en livraison"}
        </button>
      </>
    }>
      <p className="dl-modal-intro">La commande repasse « En livraison » pour corriger une erreur du livreur.</p>
      {order.status === "PARTIALLY_DELIVERED" && (
        <p className="dl-notice"><AlertTriangle size={15} aria-hidden /> Livraison partielle : les quantités modifiées ne sont pas rétablies automatiquement.</p>
      )}
      {(order.status === "RETURNED" || order.status === "CANCELLED") && (
        <p className="dl-notice"><AlertTriangle size={15} aria-hidden /> Vérifiez le stock : les articles déjà remis en stock n&apos;en sont pas ressortis automatiquement.</p>
      )}
      <label className="dl-field">Motif de la correction
        <textarea autoFocus value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ex. : le livreur s'est trompé de statut" />
      </label>
    </Modal>
  );
}

// ---------- Detail d'une commande ----------

export function OrderDrawer({ order, busy, blocked, onClose, onAssign, onReschedule }: {
  order: DeliveryAdminOrder; busy: boolean; blocked: boolean; onClose: () => void; onAssign: () => void; onReschedule: () => void;
}) {
  useDialogKeys(onClose, blocked);
  const checks = getChecks(order);
  const day = orderDay(order);
  const phones = [order.customerPhone, order.customerPhone2].filter((phone): phone is string => Boolean(phone?.trim()));

  return createPortal(
    <div className="dl-drawer-root no-print">
      <div className="dl-drawer-backdrop" onClick={onClose} />
      <aside className="dl-drawer" role="dialog" aria-modal="true" aria-label={`Commande ${order.ref}`}>
        <header>
          <div>
            <h2>{order.ref}</h2>
            <StatusBadge status={order.status} size="sm" />
          </div>
          <button type="button" autoFocus className="dl-icon-btn" onClick={onClose} aria-label="Fermer"><X size={18} aria-hidden /></button>
        </header>
        <div className="dl-drawer-body">
          {checks.length > 0 && <p className="dl-notice"><AlertTriangle size={15} aria-hidden /> {checks.join(" · ")}</p>}
          <section>
            <h3>Client</h3>
            <p className="dl-drawer-name">{order.customerName}</p>
            <p>{communeOf(order)}{order.customerLocation ? ` · ${order.customerLocation}` : ""}</p>
            <div className="dl-panel-actions">
              {phones.map((phone) => <a key={phone} className="dl-btn" href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone size={15} aria-hidden /> {phone}</a>)}
            </div>
          </section>
          <section>
            <h3>Livraison</h3>
            <dl>
              <div><dt>Date prévue</dt><dd>{day ? longDay(day) : "Non définie"}</dd></div>
              <div><dt>{needsRider(order) && order.deliverymanName ? "Ancien livreur" : "Livreur"}</dt><dd>{order.deliverymanName || "Aucun"}</dd></div>
              {order.type && <div><dt>Type</dt><dd>{order.type}</dd></div>}
              {order.commercialName && <div><dt>Commercial</dt><dd>{order.commercialName}</dd></div>}
              {order.lastDeliveryAttemptReason && <div><dt>Dernier passage</dt><dd>{order.lastDeliveryAttemptReason}</dd></div>}
            </dl>
            {order.deliveryNote && <p className="dl-drawer-note">{order.deliveryNote}</p>}
            {order.notes && <p className="dl-drawer-note">{order.notes}</p>}
          </section>
          <section>
            <h3>Articles</h3>
            <ul className="dl-items">
              {(order.items || []).map((item, index) => (
                <li key={index}><span>{item.name}<small>{[item.size, item.color].filter(Boolean).join(" · ")}</small></span><b>×{item.qty}</b></li>
              ))}
            </ul>
            <dl>
              <div><dt>Produits</dt><dd>{formatPrice(order.total)}</dd></div>
              <div><dt>Livraison</dt><dd>{formatPrice(order.deliveryFee)}</dd></div>
              {Boolean(order.discount) && <div><dt>Remise</dt><dd>−{formatPrice(order.discount)}</dd></div>}
              <div className="is-total"><dt>À encaisser</dt><dd>{formatPrice(orderAmount(order))}</dd></div>
            </dl>
          </section>
          <Link className="dl-text-btn" href={`/zangochap-manager/orders?q=${encodeURIComponent(order.ref || "")}`}><ExternalLink size={14} aria-hidden /> Ouvrir dans les commandes</Link>
        </div>
        <footer>
          <button type="button" className="dl-btn" onClick={onReschedule} disabled={busy || !canReschedule(order)}
            title={canReschedule(order) ? undefined : "Possible pour un colis emballé ou en livraison"}>
            <CalendarClock size={15} aria-hidden /> Reporter
          </button>
          <button type="button" className="dl-btn is-primary" onClick={onAssign} disabled={busy || !canAssign(order)}>
            <UserPlus size={15} aria-hidden /> {needsRider(order) ? "Attribuer" : "Changer de livreur"}
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
