"use client";

import React, { useMemo, useState } from "react";
import { Phone, Printer, UserPlus } from "lucide-react";
import { formatPrice, getInitials } from "@/lib/constants";
import { communeOf, needsRider, plural, sumAmount, type DeliveryAdminOrder, type Deliveryman } from "./delivery-utils";

export const UNASSIGNED = "unassigned";

function topCommunes(orders: DeliveryAdminOrder[]) {
  const names = [...new Set(orders.map(communeOf))];
  return names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "");
}

/** Livreurs a gauche, colis du livreur choisi a droite. On peut glisser un colis sur un livreur. */
export default function DeliveryBoard({ orders, deliverymen, activeRiderIds, current, onSelect, onDropOn, onSheet, children }: {
  orders: DeliveryAdminOrder[]; deliverymen: Deliveryman[]; activeRiderIds: Set<string>;
  current: string; onSelect: (id: string) => void; onDropOn: (riderId: string) => void; onSheet: (riderId: string) => void;
  children: React.ReactNode;
}) {
  const [showIdle, setShowIdle] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const byRider = useMemo(() => {
    const map = new Map<string, DeliveryAdminOrder[]>([[UNASSIGNED, []]]);
    for (const order of orders) {
      const key = needsRider(order) ? UNASSIGNED : order.deliverymanId!;
      map.set(key, [...(map.get(key) || []), order]);
    }
    return map;
  }, [orders]);

  const load = (id: string) => byRider.get(id)?.length || 0;
  const loaded = deliverymen.filter((rider) => load(rider.id) > 0 || rider.id === current).sort((a, b) => load(b.id) - load(a.id));
  const idle = deliverymen.filter((rider) => activeRiderIds.has(rider.id) && load(rider.id) === 0 && rider.id !== current);
  const max = Math.max(1, ...loaded.map((rider) => load(rider.id)));
  const rider = deliverymen.find((item) => item.id === current);
  const currentOrders = byRider.get(current) || [];

  const item = (id: string, name: string) => {
    const own = byRider.get(id) || [];
    return (
      <li key={id}>
        <button
          type="button"
          className={`dl-rider${id === current ? " is-active" : ""}${over === id ? " is-over" : ""}${id === UNASSIGNED ? " is-unassigned" : ""}`}
          aria-current={id === current}
          onClick={() => onSelect(id)}
          onDragOver={(event) => { event.preventDefault(); if (over !== id) setOver(id); }}
          onDragLeave={() => setOver(null)}
          onDrop={(event) => { event.preventDefault(); setOver(null); onDropOn(id); }}
        >
          <i className="dl-avatar" aria-hidden>{id === UNASSIGNED ? <UserPlus size={15} /> : getInitials(name)}</i>
          <span className="dl-rider-text">
            <strong>{name}</strong>
            <small>{own.length ? topCommunes(own) : id === UNASSIGNED ? "Tout est attribué" : "Aucun colis"}</small>
            {id !== UNASSIGNED && own.length > 0 && <span className="dl-load"><span style={{ width: `${(own.length / max) * 100}%` }} /></span>}
          </span>
          <b>{own.length}</b>
        </button>
      </li>
    );
  };

  return (
    <div className="dl-board">
      <aside className="dl-rail" aria-label="Livreurs">
        <ul>
          {item(UNASSIGNED, "À attribuer")}
          {loaded.map((entry) => item(entry.id, entry.name))}
          {showIdle && idle.map((entry) => item(entry.id, entry.name))}
        </ul>
        {idle.length > 0 && (
          <button type="button" className="dl-text-btn" onClick={() => setShowIdle((value) => !value)}>
            {showIdle ? "Masquer les livreurs sans colis" : `${plural(idle.length, "livreur")} sans colis`}
          </button>
        )}
        <p className="dl-rail-tip">Glissez un colis sur un livreur pour le lui confier.</p>
      </aside>
      <section className="dl-panel">
        <header className="dl-panel-head">
          <div>
            <h2>{rider?.name || "À attribuer"}</h2>
            <p>{plural(currentOrders.length, "colis", "colis")} · {formatPrice(sumAmount(currentOrders))} à encaisser</p>
          </div>
          {rider && (
            <div className="dl-panel-actions">
              {rider.phone && <a className="dl-btn" href={`tel:${rider.phone.replace(/[^\d+]/g, "")}`}><Phone size={15} aria-hidden /> {rider.phone}</a>}
              {currentOrders.length > 0 && <button type="button" className="dl-btn" onClick={() => onSheet(rider.id)}><Printer size={15} aria-hidden /> Voir sa fiche</button>}
            </div>
          )}
        </header>
        {children}
      </section>
    </div>
  );
}
