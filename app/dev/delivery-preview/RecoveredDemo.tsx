"use client";

// Demo locale des commandes recuperees (donnees fictives, actions simulees en memoire).
import React, { useMemo, useState } from "react";
import RecoveredOrdersClient, { type RecoveredInitial } from "@/modules/orders/components/recovered/RecoveredOrdersClient";
import { isRecovered, relaunchPlan } from "@/modules/orders/recovery";
import type { RecoveryRow } from "@/modules/orders/recovery-stats.server";

const PEOPLE = ["Aminata", "Serge", "Mariam", "Junior"].map((name, index) => ({ id: `c${index}`, name }));
const STATUSES = ["DELIVERED", "DELIVERED", "CONFIRMED", "DELIVERED", "RETURNED", "PACKED", "DELIVERED", "PARTIALLY_DELIVERED", "ON_DELIVERY", "CANCELLED", "DELIVERED", "REPROGRAMMED"];
const NOTES = ["Client rappelé, nouvelle date convenue.", null, "Absent au premier passage, disponible après 17 h. Appeler avant de partir.", null, null];

function ago(days: number) {
  const date = new Date();
  date.setUTCHours(10, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString();
}

const START: RecoveryRow[] = Array.from({ length: 64 }, (_, i) => {
  const status = STATUSES[i % STATUSES.length];
  const who = PEOPLE[(i * i + i) % 7 % 4];
  const seller = PEOPLE[(i + 1) % 4];
  const expected = 9500 + (i % 9) * 3500;
  const recovered = isRecovered(status);
  return {
    orderId: `r${i}`, ref: `CD${String(51200 + i)}`, customerName: i === 3 ? "Cliente fictive au nom vraiment très long pour vérifier" : `Client fictif ${i + 1}`,
    customerPhone: `07 00 00 ${String(i).padStart(2, "0")} 00`, customerPhone2: i % 6 === 0 ? `0500000${String(i).padStart(3, "0")}` : null, status,
    orderCommercialId: seller.id, orderCommercialName: seller.name, recoveryCommercialId: who.id, recoveryCommercialName: who.name,
    fromStatus: i % 3 === 0 ? "REPROGRAMMED" : "RETURNED", returnedAt: ago(i + 3), interventionAt: ago(i + 1), deliveredAt: recovered ? ago(i) : null,
    recovered, amount: recovered ? expected : 0, expected, note: NOTES[i % NOTES.length], updatedByName: who.name,
  };
});

export default function RecoveredDemo({ canManage }: { canManage: boolean }) {
  const [rows, setRows] = useState(START);
  const [query, setQuery] = useState("");
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const basis = params.get("basis") === "delivery" ? "delivery" as const : "intervention" as const;
  const shown = rows.filter((row) => {
    const date = (basis === "delivery" ? row.deliveredAt : row.interventionAt)?.slice(0, 10);
    return (!from && !to) || Boolean(date && (!from || date >= from) && (!to || date <= to));
  });
  const initial: RecoveredInitial = {
    from, to, basis, tab: (params.get("state") || "all") as RecoveredInitial["tab"], view: params.get("view") === "commerciaux" ? "commerciaux" : "commandes",
    search: params.get("q") || "", commercial: params.get("commercialId") || "", orderCommercial: params.get("orderCommercialId") || "", fromStatus: params.get("fromStatus") || "",
  };
  const actions = useMemo(() => {
    const cleared = new Map<string, RecoveryRow>();
    return {
      navigate: setQuery,
      get: async (id: string) => {
        const row = cleared.get(id) || START.find((item) => item.orderId === id)!;
        return {
          success: true as const, commercials: PEOPLE, orderCommercialId: row.orderCommercialId, canManage, plan: relaunchPlan({ status: row.status }),
          recovery: cleared.has(id) ? null : {
            commercialId: row.recoveryCommercialId, commercialName: row.recoveryCommercialName, interventionAt: row.interventionAt, note: row.note,
            fromStatus: row.fromStatus, createdByName: row.updatedByName, updatedByName: row.updatedByName, updatedAt: row.interventionAt,
          },
        };
      },
      save: async (id: string, input: { commercialId: string; interventionDate: string; note?: string | null; deliveryDate?: string | null }) => {
        const relaunched = Boolean(input.deliveryDate);
        const back = cleared.get(id);
        cleared.delete(id);
        setRows((list) => (back ? [back, ...list] : list).map((row) => (row.orderId === id ? {
          ...row, recoveryCommercialId: input.commercialId, recoveryCommercialName: PEOPLE.find((item) => item.id === input.commercialId)!.name,
          interventionAt: `${input.interventionDate}T00:00:00.000Z`, note: input.note || null, status: relaunched ? "CONFIRMED" : row.status,
        } : row)));
        return { success: true as const, changed: true, relaunched };
      },
      clear: async (id: string) => {
        cleared.set(id, START.find((item) => item.orderId === id)!);
        setRows((list) => list.filter((item) => item.orderId !== id));
        return { success: true as const };
      },
    };
  }, [canManage]);

  return <RecoveredOrdersClient key={`${from}|${to}|${basis}`} rows={shown} truncated={false} canManage={canManage} initial={initial} actions={actions} />;
}
