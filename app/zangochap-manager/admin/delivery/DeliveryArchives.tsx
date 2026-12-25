"use client";

import React, { useMemo, useState } from "react";
import { Archive, ChevronDown, Undo2 } from "lucide-react";
import { formatPrice } from "@/lib/constants";
import { closedDay, collectedAmount, communeOf, dateKey, longDay, orderAmount, plural, shiftKey, type DeliveryAdminOrder } from "./delivery-utils";

const RANGES = [{ days: 1, label: "Aujourd'hui" }, { days: 7, label: "7 jours" }, { days: 30, label: "30 jours" }, { days: 0, label: "Tout" }];
const RESULTS = [
  { key: "ALL", label: "Tous les résultats", statuses: [] as string[] },
  { key: "DONE", label: "Livrés", statuses: ["DELIVERED", "PARTIALLY_DELIVERED"] },
  { key: "BACK", label: "Retours et annulés", statuses: ["RETURNED", "CANCELLED"] },
];

const OUTCOMES: Record<string, { label: string; tone: string }> = {
  DELIVERED: { label: "Livrée", tone: "" },
  PARTIALLY_DELIVERED: { label: "Livrée en partie", tone: "is-partial" },
  RETURNED: { label: "Retour", tone: "is-back" },
  CANCELLED: { label: "Annulée", tone: "is-back" },
};

/** Livraisons terminees, avec leur propre periode (independante de la date de preparation). */
export default function DeliveryArchives({ orders, totalLoaded, busy, onReopen, onClearFilters, isFiltered }: {
  orders: DeliveryAdminOrder[]; totalLoaded: number; busy: boolean; onReopen: (order: DeliveryAdminOrder) => void;
  onClearFilters: () => void; isFiltered: boolean;
}) {
  const [range, setRange] = useState(7);
  const [result, setResult] = useState("ALL");
  // Jours dont l'etat differe du defaut (le plus recent ouvert, les autres fermes).
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  const days = useMemo(() => {
    const from = range ? shiftKey(dateKey(new Date()), 1 - range) : "";
    const statuses = RESULTS.find((item) => item.key === result)!.statuses;
    const groups = new Map<string, DeliveryAdminOrder[]>();
    for (const order of orders) {
      const day = closedDay(order);
      if (day < from || (statuses.length && !statuses.includes(order.status))) continue;
      groups.set(day, [...(groups.get(day) || []), order]);
    }
    return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [orders, range, result]);

  return (
    <div className="dl-card">
      <div className="dl-card-head">
        <div className="dl-segment" role="group" aria-label="Période des archives">
          {RANGES.map((item) => (
            <button key={item.days} type="button" aria-pressed={range === item.days} onClick={() => setRange(item.days)}>{item.label}</button>
          ))}
        </div>
        <select className="dl-select" value={result} onChange={(event) => setResult(event.target.value)} aria-label="Résultat de la livraison">
          {RESULTS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </div>
      {days.length === 0 && (
        <div className="dl-empty">
          <Archive size={28} aria-hidden />
          <h2>Aucune livraison terminée</h2>
          <p>Aucun résultat sur cette période{isFiltered ? " avec les filtres actifs" : ""}.</p>
          {isFiltered && <button type="button" className="dl-btn" onClick={onClearFilters}>Effacer les filtres</button>}
        </div>
      )}
      {days.map(([day, list], index) => {
        const open = toggled.has(day) !== (index === 0);
        const done = list.filter((order) => ["DELIVERED", "PARTIALLY_DELIVERED"].includes(order.status)).length;
        return (
          <section key={day} className="dl-day">
            <button type="button" className="dl-day-head" aria-expanded={open} onClick={() => setToggled((current) => {
              const next = new Set(current);
              if (!next.delete(day)) next.add(day);
              return next;
            })}>
              <ChevronDown size={16} aria-hidden className={open ? "" : "is-closed"} />
              <strong>{longDay(day)}</strong>
              <span>{plural(done, "livré")}</span>
              {list.length > done && <span className="dl-missing">{plural(list.length - done, "retour ou annulé", "retours ou annulés")}</span>}
              <b>{formatPrice(list.reduce((sum, order) => sum + collectedAmount(order), 0))} encaissés</b>
            </button>
            {open && (
              <ul>
                {list.map((order) => {
                  const collected = collectedAmount(order);
                  return (
                    <li key={order.id} className="dl-archive-row">
                      <strong>{order.ref}</strong>
                      <span className="dl-archive-client">{order.customerName}<small>{communeOf(order)}{order.lastDeliveryAttemptReason && ["RETURNED", "CANCELLED"].includes(order.status) ? ` · ${order.lastDeliveryAttemptReason}` : ""}</small></span>
                      <span className="dl-archive-rider">{order.deliverymanName || "Sans livreur"}</span>
                      <span className={`dl-result ${OUTCOMES[order.status]?.tone || ""}`}>{OUTCOMES[order.status]?.label || order.status}</span>
                      <span className="dl-cell-amount">{formatPrice(collected || orderAmount(order))}</span>
                      <button type="button" className="dl-btn" onClick={() => onReopen(order)} disabled={busy || Boolean(order.settlementId)}
                        title={order.settlementId ? "Déjà rattachée à un règlement livreur" : "Remettre en livraison pour corriger une erreur"}>
                        <Undo2 size={14} aria-hidden /> {order.settlementId ? "Réglée" : "Corriger"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <p className="dl-foot">Seules les {totalLoaded} dernières commandes terminées sont chargées ici. Les totaux des jours les plus anciens peuvent être incomplets.</p>
    </div>
  );
}
