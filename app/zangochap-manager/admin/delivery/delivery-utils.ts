import { formatPrice } from "@/lib/constants";
import { normalizeCommune } from "@/modules/orders/helpers/delivery-dispatch";

export type Deliveryman = {
  id: string;
  name: string;
  phone: string | null;
  // Colis portes sur les 14 derniers jours : distingue l'equipe active des comptes dormants.
  recentCount?: number;
};

export type DeliveryAdminItem = { name: string; size: string; color: string; qty: number };

export type DeliveryAdminOrder = {
  id: string;
  ref: string;
  customerName: string;
  customerPhone: string;
  customerPhone2?: string | null;
  customerLocation?: string | null;
  commune?: string | null;
  total?: number | null;
  discount?: number | null;
  deliveryFee?: number | null;
  amountReceived?: number | null;
  deliveryNote?: string | null;
  notes?: string | null;
  commercialName?: string | null;
  deliveryDate?: string | null;
  deliveredAt?: string | null;
  deliverymanId?: string | null;
  deliverymanName?: string | null;
  lastDeliveryAttemptReason?: string | null;
  depositVerificationStatus?: string | null;
  status: string;
  type?: string | null;
  settlementId?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
  items?: DeliveryAdminItem[];
};

export type ViewMode = "liste" | "livreurs" | "fiches" | "archives";
export type StatusFilter = "ALL" | "TO_ASSIGN" | "ASSIGNED" | "ON_DELIVERY" | "UNPACKED" | "CHECK";

/** Periode affichee : un jour precis, les colis en retard, sans date, ou tout. */
export type Period = { kind: "day"; date: string } | { kind: "late" } | { kind: "undated" } | { kind: "all" };

const UNPACKED_STATUSES = new Set(["PENDING", "CONFIRMED", "PARTIAL", "PREPARING", "UNAVAILABLE", "ALTERNATIVE"]);
const ASSIGNABLE_STATUSES = new Set([...UNPACKED_STATUSES, "PACKED", "ON_DELIVERY", "REPRO_DISPO"]);
// Toute commande attribuable doit aussi pouvoir figurer sur la fiche imprimee du livreur.
const SHEET_STATUSES = new Set([...ASSIGNABLE_STATUSES, "REPROGRAMMED"]);
// Statuts pris en charge par la repartition automatique (voir modules/orders/helpers/delivery-dispatch.ts).
const DISPATCH_READY_STATUSES = new Set(["PACKED", "ON_DELIVERY", "REPRO_DISPO", "CONFIRMED", "PREPARING"]);
const HIGH_AMOUNT = 100000;

export const NO_COMMUNE = "Commune manquante";

export const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "Tous" },
  { key: "TO_ASSIGN", label: "À attribuer" },
  { key: "ASSIGNED", label: "Attribués" },
  { key: "ON_DELIVERY", label: "En livraison" },
  { key: "UNPACKED", label: "Non emballés" },
  { key: "CHECK", label: "À vérifier" },
];

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;

// ---------- Dates ----------

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Une date « AAAA-MM-JJ » lue a midi local : jamais decalee d'un jour par le fuseau. */
export function parseKey(key: string) {
  return new Date(`${key}T12:00:00`);
}

export function shiftKey(key: string, days: number) {
  const date = parseKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** Prochain jour de livraison : demain, sauf le dimanche (reporte au lundi). Le samedi est livre. */
export function nextDeliveryKey() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return dateKey(date);
}

export const orderDay = (order: DeliveryAdminOrder) => (order.deliveryDate ? order.deliveryDate.slice(0, 10) : null);

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function longDay(key: string) {
  return capitalize(parseKey(key).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
}

export function shortDay(key: string) {
  return capitalize(parseKey(key).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }));
}

export function relativeDay(key: string) {
  const today = dateKey(new Date());
  if (key === today) return "Aujourd'hui";
  if (key === shiftKey(today, 1)) return "Demain";
  if (key === shiftKey(today, -1)) return "Hier";
  return null;
}

export function isLate(order: DeliveryAdminOrder, today = dateKey(new Date())) {
  const day = orderDay(order);
  return Boolean(day && day < today);
}

export function matchesPeriod(order: DeliveryAdminOrder, period: Period) {
  if (period.kind === "all") return true;
  if (period.kind === "undated") return !order.deliveryDate;
  if (period.kind === "late") return isLate(order);
  return orderDay(order) === period.date;
}

export function periodLabel(period: Period) {
  if (period.kind === "late") return "Colis en retard";
  if (period.kind === "undated") return "Colis sans date";
  if (period.kind === "all") return "Toutes les dates";
  return longDay(period.date);
}

// ---------- Commandes ----------

export const orderAmount = (order: DeliveryAdminOrder) =>
  Number(order.total || 0) + Number(order.deliveryFee || 0) - Number(order.discount || 0);

export const sumAmount = (orders: DeliveryAdminOrder[]) => orders.reduce((sum, order) => sum + orderAmount(order), 0);

export const canAssign = (order: DeliveryAdminOrder) => ASSIGNABLE_STATUSES.has(order.status) && !order.settlementId;

/** Un report (repro-dispo) garde son ancien livreur mais doit etre attribue de nouveau. */
export const needsRider = (order: DeliveryAdminOrder) => !order.deliverymanId || order.status === "REPRO_DISPO";

export const isUnpacked = (order: DeliveryAdminOrder) => UNPACKED_STATUSES.has(order.status);

/** Report possible seulement pour un colis emballe : le serveur le remet directement en circuit. */
export const canReschedule = (order: DeliveryAdminOrder) =>
  !order.settlementId && (order.status === "PACKED" || order.status === "ON_DELIVERY");

export const canAutoDispatch = (order: DeliveryAdminOrder) =>
  canAssign(order) && DISPATCH_READY_STATUSES.has(order.status) && needsRider(order);

export const communeOf = (order: DeliveryAdminOrder) =>
  normalizeCommune(order.commune) || order.commune?.trim() || NO_COMMUNE;

export function getChecks(order: DeliveryAdminOrder) {
  const checks: string[] = [];
  if (!order.customerPhone?.trim()) checks.push("Téléphone manquant");
  if (!order.customerLocation?.trim()) checks.push("Adresse manquante");
  if (!order.commune?.trim()) checks.push("Commune manquante");
  if (!order.deliveryDate) checks.push("Date manquante");
  if (order.depositVerificationStatus && order.depositVerificationStatus !== "RECEIVED" && communeOf(order) === "Hors Abidjan") {
    checks.push("Dépôt non confirmé");
  }
  if (orderAmount(order) >= HIGH_AMOUNT) checks.push("Montant élevé");
  return checks;
}

export function matchesStatus(order: DeliveryAdminOrder, filter: StatusFilter) {
  if (filter === "TO_ASSIGN") return needsRider(order);
  if (filter === "ASSIGNED") return !needsRider(order);
  if (filter === "ON_DELIVERY") return order.status === "ON_DELIVERY" && !needsRider(order);
  if (filter === "UNPACKED") return isUnpacked(order);
  if (filter === "CHECK") return getChecks(order).length > 0;
  return true;
}

const fold = (value: string | null | undefined) =>
  (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function matchesSearch(order: DeliveryAdminOrder, search: string) {
  const query = fold(search).trim();
  if (!query) return true;
  const text = [order.ref, order.customerName, order.deliverymanName, order.commune, order.customerLocation].map(fold).join(" ");
  if (text.includes(query)) return true;
  const digits = query.replace(/[\s.+-]/g, "");
  return /^\d{3,}$/.test(digits)
    && [order.customerPhone, order.customerPhone2].some((phone) => (phone || "").replace(/\D/g, "").includes(digits));
}

export type CommuneGroup = { commune: string; orders: DeliveryAdminOrder[] };

/** Groupes par commune, la plus chargee d'abord ; les colis a attribuer en tete de chaque groupe. */
export function groupByCommune(orders: DeliveryAdminOrder[]): CommuneGroup[] {
  const groups = new Map<string, DeliveryAdminOrder[]>();
  for (const order of orders) {
    const commune = communeOf(order);
    const list = groups.get(commune);
    if (list) list.push(order);
    else groups.set(commune, [order]);
  }
  return [...groups.entries()]
    .map(([commune, list]) => ({
      commune,
      orders: list.sort((a, b) => Number(needsRider(b)) - Number(needsRider(a)) || String(a.ref).localeCompare(String(b.ref))),
    }))
    .sort((a, b) => b.orders.length - a.orders.length || a.commune.localeCompare(b.commune));
}

// ---------- Archives ----------

/** Jour reel de cloture : validation de la livraison, sinon derniere modification. */
export function closedDay(order: DeliveryAdminOrder) {
  const delivered = order.status === "DELIVERED" || order.status === "PARTIALLY_DELIVERED";
  const date = new Date((delivered && order.deliveredAt) || order.updatedAt || order.createdAt || 0);
  return dateKey(Number.isNaN(date.getTime()) ? new Date(order.updatedAt || 0) : date);
}

/** Meme regle que les recapitulatifs : montant declare par le livreur, sinon montant attendu. */
export function collectedAmount(order: DeliveryAdminOrder) {
  if (order.status !== "DELIVERED" && order.status !== "PARTIALLY_DELIVERED") return 0;
  return order.amountReceived ?? orderAmount(order);
}

// ---------- Fiches ----------

export type DeliverySheet = {
  driver: Deliveryman;
  groups: CommuneGroup[];
  // Colis comptes dans les totaux du livreur.
  orders: DeliveryAdminOrder[];
  // Colis BJ montres a toute l'equipe : affiches a part, jamais comptes dans le total a encaisser.
  shared: DeliveryAdminOrder[];
};

const isShared = (order: DeliveryAdminOrder) =>
  Boolean(order.ref?.toUpperCase().startsWith("BJ")) && !order.commune?.toLowerCase().includes("cocody");

/** Une fiche par livreur ayant des colis. Un colis BJ attribue compte chez son livreur seulement. */
export function buildSheets(orders: DeliveryAdminOrder[], deliverymen: Deliveryman[]): DeliverySheet[] {
  const eligible = orders.filter((order) => SHEET_STATUSES.has(order.status));
  const broadcast = eligible.filter(isShared);
  const byRider = new Map<string, DeliveryAdminOrder[]>();
  for (const order of eligible) {
    if (!order.deliverymanId) continue;
    byRider.set(order.deliverymanId, [...(byRider.get(order.deliverymanId) || []), order]);
  }
  return [...byRider.entries()]
    .map(([id, own]) => ({
      driver: deliverymen.find((rider) => rider.id === id) || { id, name: own[0].deliverymanName || "Livreur inconnu", phone: null },
      groups: groupByCommune(own),
      orders: own,
      shared: broadcast.filter((order) => order.deliverymanId !== id),
    }))
    .sort((a, b) => a.driver.name.localeCompare(b.driver.name));
}

export const shortRef = (ref: string | null | undefined) => ref?.split("-").pop() || "—";

export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function wordTable(orders: DeliveryAdminOrder[], startIndex: number) {
  const rows = orders.map((order, index) => `
    <tr>
      <td style="text-align:center;">${startIndex + index}</td>
      <td style="font-family:monospace;font-weight:bold;">${escapeHtml(shortRef(order.ref))}</td>
      <td><strong>${escapeHtml(order.customerName)}</strong>
        ${order.customerLocation ? `<br><span style="color:#555;font-size:11px;">${escapeHtml(order.customerLocation)}</span>` : ""}
        ${order.deliveryNote ? `<br><span style="color:#D4541C;font-size:11px;">Note : ${escapeHtml(order.deliveryNote)}</span>` : ""}
        ${order.type ? `<br><strong style="font-size:10px;">${escapeHtml(order.type.toUpperCase())}</strong>` : ""}</td>
      <td>${escapeHtml(order.customerPhone)}${order.customerPhone2 ? `<br>${escapeHtml(order.customerPhone2)}` : ""}</td>
      <td>${(order.items || []).map((item) => escapeHtml(`${item.name} (${item.size}/${item.color}) ×${item.qty}`)).join("<br>")}</td>
      <td style="text-align:right;font-weight:bold;">${formatPrice(orderAmount(order))}</td>
    </tr>`).join("");
  return `<table border="1" cellspacing="0" cellpadding="6" style="width:100%;border-collapse:collapse;font-size:12px;border-color:#DDD;">
    <thead><tr style="background-color:#F8F9FA;font-weight:bold;text-align:left;">
      <th style="width:30px;">N°</th><th style="width:60px;">Réf</th><th>Client / Adresse</th><th>Téléphone</th><th>Articles</th><th style="width:80px;text-align:right;">Montant</th>
    </tr></thead><tbody>${rows}</tbody></table>`;
}

export function buildWordDocument(sheets: DeliverySheet[], dateLabel: string) {
  const title = (text: string) =>
    `<h2 style="font-size:16px;background-color:#FAF6F1;padding:6px 12px;border-left:4px solid #D4541C;margin:18px 0 8px;">${escapeHtml(text)}</h2>`;
  const body = sheets.map((sheet) => {
    let index = 1;
    const blocks = sheet.groups.map((group) => {
      const html = title(`${group.commune} (${plural(group.orders.length, "colis", "colis")})`) + wordTable(group.orders, index);
      index += group.orders.length;
      return html;
    }).join("");
    const shared = sheet.shared.length
      ? title(`Colis BJ partagés (${sheet.shared.length}) — non comptés dans le total`) + wordTable(sheet.shared, 1)
      : "";
    const fees = sheet.orders.reduce((sum, order) => sum + Number(order.deliveryFee || 0), 0);
    const total = sumAmount(sheet.orders);
    return `<div style="font-family:Arial,sans-serif;color:#1A1410;">
      <h1 style="color:#D4541C;font-size:24px;margin-bottom:4px;border-bottom:2px solid #D4541C;padding-bottom:8px;">Fiche de livraison — ${escapeHtml(sheet.driver.name)}</h1>
      <p style="font-size:14px;color:#666;"><strong>Date :</strong> ${escapeHtml(dateLabel)} | <strong>Téléphone :</strong> ${escapeHtml(sheet.driver.phone || "—")} | <strong>Colis :</strong> ${sheet.orders.length}</p>
      ${blocks}${shared}
      <table style="width:100%;font-size:14px;margin-top:24px;background-color:#FAF6F1;"><tr>
        <td><strong>Colis :</strong> ${sheet.orders.length}</td><td><strong>Produits :</strong> ${formatPrice(total - fees)}</td>
        <td><strong>Livraison :</strong> ${formatPrice(fees)}</td>
        <td style="text-align:right;font-size:16px;color:#D4541C;"><strong>TOTAL À ENCAISSER : ${formatPrice(total)}</strong></td>
      </tr></table></div>`;
  }).join('<br clear="all" style="page-break-before:always" />');
  return `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Fiches de livraison</title></head><body>${body}</body></html>`;
}
