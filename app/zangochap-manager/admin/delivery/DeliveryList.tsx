"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, MapPin, Phone, StickyNote, UserPlus } from "lucide-react";
import { StatusBadge } from "@/components/UI";
import { formatPrice, getInitials } from "@/lib/constants";
import {
  canAssign, communeOf, getChecks, groupByCommune, isLate, needsRider, orderAmount, orderDay, plural, shortDay,
  type DeliveryAdminOrder,
} from "./delivery-utils";

const PAGE_SIZE = 80;

/** Case a cocher avec etat « partiel » quand seule une partie du groupe est choisie. */
export function GroupCheckbox({ orders, selected, onChange, label }: {
  orders: DeliveryAdminOrder[]; selected: Set<string>; onChange: (ids: string[], on: boolean) => void; label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const ids = orders.filter(canAssign).map((order) => order.id);
  const count = ids.filter((id) => selected.has(id)).length;
  const all = ids.length > 0 && count === ids.length;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = count > 0 && !all;
  }, [count, all]);
  return (
    <input ref={ref} type="checkbox" className="dl-check" checked={all} disabled={ids.length === 0}
      onChange={() => onChange(ids, !all)} aria-label={label} />
  );
}

type RowProps = {
  order: DeliveryAdminOrder; selected: boolean; showCommune: boolean; showDate: boolean; draggable: boolean; busy: boolean;
  onToggle: (ids: string[], on: boolean) => void; onOpen: (order: DeliveryAdminOrder) => void; onAssign: (order: DeliveryAdminOrder) => void;
  onDragStart?: (order: DeliveryAdminOrder, event: React.DragEvent) => void;
};

function OrderRow({ order, selected, showCommune, showDate, draggable, busy, onToggle, onOpen, onAssign, onDragStart }: RowProps) {
  const assignable = canAssign(order);
  const checks = getChecks(order).filter((check) => check !== "Adresse manquante" && check !== "Téléphone manquant" && check !== "Date manquante");
  const day = orderDay(order);
  const late = isLate(order);
  const quantity = (order.items || []).reduce((sum, item) => sum + Number(item.qty || 0), 0);

  return (
    <li
      className={`dl-row${selected ? " is-selected" : ""}`}
      draggable={draggable && assignable}
      onDragStart={(event) => onDragStart?.(order, event)}
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button, a, input, label")) onOpen(order);
      }}
    >
      <label className="dl-cell-check">
        <input type="checkbox" className="dl-check" checked={selected} disabled={!assignable}
          onChange={() => onToggle([order.id], !selected)} aria-label={`Sélectionner ${order.ref}`} />
      </label>
      <div className="dl-cell-ref">
        <strong>{order.ref}</strong>
        <span>{plural(quantity, "article")}</span>
      </div>
      <div className="dl-cell-client">
        <button type="button" className="dl-link" onClick={() => onOpen(order)}>{order.customerName || "Client sans nom"}</button>
        {order.customerPhone?.trim()
          ? <a href={`tel:${order.customerPhone.replace(/[^\d+]/g, "")}`} className="dl-phone"><Phone size={12} aria-hidden /> {order.customerPhone}</a>
          : <span className="dl-missing">Téléphone manquant</span>}
      </div>
      <div className="dl-cell-place">
        {showCommune && <strong><MapPin size={12} aria-hidden /> {communeOf(order)}</strong>}
        {order.customerLocation?.trim()
          ? <span title={order.customerLocation}>{order.customerLocation}</span>
          : <span className="dl-missing">Adresse manquante</span>}
        {(showDate || late || !day) && (
          <span className={late || !day ? "dl-missing" : ""}>{day ? `${late ? "En retard · " : ""}${shortDay(day)}` : "Date manquante"}</span>
        )}
        {order.deliveryNote && <span className="dl-note"><StickyNote size={12} aria-hidden /> {order.deliveryNote}</span>}
        {checks.map((check) => <span key={check} className="dl-missing"><AlertTriangle size={12} aria-hidden /> {check}</span>)}
      </div>
      <div className="dl-cell-amount">{formatPrice(orderAmount(order))}</div>
      <div className="dl-cell-status"><StatusBadge status={order.status} size="sm" /></div>
      <div className="dl-cell-rider">
        <button
          type="button"
          className={`dl-assign${needsRider(order) ? " is-empty" : ""}`}
          onClick={() => onAssign(order)}
          disabled={busy || !assignable}
          title={!assignable ? (order.settlementId ? "Déjà rattachée à un règlement livreur" : "Ce statut ne peut pas être attribué") : undefined}
        >
          {needsRider(order) ? (
            <>
              <UserPlus size={15} aria-hidden />
              <span>Attribuer{order.deliverymanName && <small>avant : {order.deliverymanName}</small>}</span>
            </>
          ) : (
            <>
              <i className="dl-avatar" aria-hidden>{getInitials(order.deliverymanName || "?")}</i>
              <span>{order.deliverymanName}</span>
              <ChevronDown size={14} aria-hidden />
            </>
          )}
        </button>
      </div>
      <button type="button" className="dl-open" onClick={() => onOpen(order)} aria-label={`Voir le détail de ${order.ref}`}>
        <ChevronRight size={18} aria-hidden />
      </button>
    </li>
  );
}

export default function DeliveryList({ orders, selected, grouped, showDate, draggable = false, busy, onToggle, onOpen, onAssign, onDragStart }: {
  orders: DeliveryAdminOrder[]; selected: Set<string>; grouped: boolean; showDate: boolean; draggable?: boolean; busy: boolean;
  onToggle: RowProps["onToggle"]; onOpen: RowProps["onOpen"]; onAssign: RowProps["onAssign"]; onDragStart?: RowProps["onDragStart"];
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const groups = useMemo(() => (grouped ? groupByCommune(orders) : [{ commune: "", orders }]), [grouped, orders]);

  let left = limit;
  const row = (order: DeliveryAdminOrder) => (
    <OrderRow key={order.id} order={order} selected={selected.has(order.id)} showCommune={!grouped} showDate={showDate}
      draggable={draggable} busy={busy} onToggle={onToggle} onOpen={onOpen} onAssign={onAssign} onDragStart={onDragStart} />
  );

  return (
    <div className="dl-list">
      <div className="dl-row dl-row-head">
        <span className="dl-cell-check">
          <GroupCheckbox orders={orders} selected={selected} onChange={onToggle} label="Sélectionner tous les colis affichés" />
        </span>
        <span>Commande</span><span>Client</span><span>Destination</span><span className="dl-cell-amount">À encaisser</span><span>Statut</span><span>Livreur</span><span />
      </div>
      {groups.map((group) => {
        if (left <= 0) return null;
        const isClosed = grouped && closed.has(group.commune);
        const visible = isClosed ? [] : group.orders.slice(0, left);
        left -= visible.length;
        const toAssign = group.orders.filter(needsRider).length;
        return (
          <section key={group.commune || "all"} className="dl-group">
            {grouped && (
              <div className="dl-group-head">
                <GroupCheckbox orders={group.orders} selected={selected} onChange={onToggle} label={`Sélectionner tous les colis de ${group.commune}`} />
                <button type="button" aria-expanded={!isClosed} onClick={() => setClosed((current) => {
                  const next = new Set(current);
                  if (!next.delete(group.commune)) next.add(group.commune);
                  return next;
                })}>
                  <ChevronDown size={16} aria-hidden className={isClosed ? "is-closed" : ""} />
                  <strong>{group.commune}</strong>
                  <span>{plural(group.orders.length, "colis", "colis")}</span>
                  {toAssign > 0 && toAssign < group.orders.length && <span>· {toAssign} à attribuer</span>}
                </button>
              </div>
            )}
            <ul>{visible.map(row)}</ul>
          </section>
        );
      })}
      {left <= 0 && orders.length > limit && (
        <button type="button" className="dl-more" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
          Afficher plus de colis ({orders.length - limit} restants)
        </button>
      )}
    </div>
  );
}
