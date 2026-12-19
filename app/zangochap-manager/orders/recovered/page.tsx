import React from "react";
import Topbar from "@/components/Topbar";
import { StatCard, StatusBadge, TableCard } from "@/components/UI";
import { formatPrice, STATUS_LABELS } from "@/lib/constants";
import prisma from "@/lib/prisma";
import { getSession } from "@/modules/auth/actions";
import { canManageRecovery, RECOVERY_ROLES } from "@/modules/orders/recovery";
import RecoveryRowActions from "@/modules/orders/components/_components/RecoveryRowActions";
import { loadRecoveries } from "@/modules/orders/recovery-stats.server";

export const metadata = {
  title: "Commandes récupérées - Zangochap Manager",
};

export const dynamic = "force-dynamic";

const fieldStyle: React.CSSProperties = {
  width: "100%",
  height: 38,
  padding: "0 12px",
  borderRadius: 10,
  border: "1px solid var(--line)",
  background: "var(--cream)",
  color: "var(--brown)",
  fontSize: 13,
  fontWeight: 600,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 10,
  fontWeight: 700,
  color: "var(--brown-soft)",
  marginBottom: 6,
  textTransform: "uppercase",
};

/** Colonne « Actions » toujours visible : le tableau est plus large que l'écran. */
const stickyActionsStyle: React.CSSProperties = {
  position: "sticky",
  right: 0,
  zIndex: 1,
  background: "white",
  borderLeft: "1px solid var(--line)",
};

function formatDay(value: string | null) {
  return value ? new Date(value).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—";
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString("fr-FR") : "—";
}

type Params = {
  from?: string;
  to?: string;
  basis?: string;
  commercialId?: string;
  orderCommercialId?: string;
  fromStatus?: string;
  state?: string;
  q?: string;
};

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Raccourcis de période (Abidjan = UTC). */
function periodShortcuts(now = new Date()) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysAgo = (n: number) => new Date(today.getTime() - n * 86400000);
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const lastMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const lastMonthEnd = new Date(monthStart.getTime() - 86400000);
  return [
    { label: "Aujourd'hui", from: isoDay(today), to: isoDay(today) },
    { label: "Hier", from: isoDay(daysAgo(1)), to: isoDay(daysAgo(1)) },
    { label: "7 jours", from: isoDay(daysAgo(6)), to: isoDay(today) },
    { label: "Ce mois", from: isoDay(monthStart), to: isoDay(today) },
    { label: "Mois dernier", from: isoDay(lastMonthStart), to: isoDay(lastMonthEnd) },
    { label: "Tout", from: "", to: "" },
  ];
}

function hrefWith(params: Params, patch: Partial<Params>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, ...patch })) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return `/zangochap-manager/orders/recovered${text ? `?${text}` : ""}`;
}

export default async function RecoveredOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const user = await getSession();
  const role = String(user?.role || "").toLowerCase();
  if (!user || !RECOVERY_ROLES.includes(role)) {
    return <div className="content"><div className="empty"><h4>Accès refusé</h4></div></div>;
  }

  const canManage = canManageRecovery(role);
  const params = await searchParams;
  // Par défaut : toutes les récupérations saisies, même pas encore livrées, par date d'intervention.
  const basis = params.basis === "delivery" ? "delivery" : "intervention";
  const state = params.state === "pending" || params.state === "recovered" ? params.state : "all";

  let loaded: Awaited<ReturnType<typeof loadRecoveries>>;
  try {
    loaded = await loadRecoveries({
      from: params.from,
      to: params.to,
      basis,
      state,
      // Tout le call center voit toutes les récupérations, comme l'admin.
      commercialId: params.commercialId,
      orderCommercialId: params.orderCommercialId,
      fromStatus: params.fromStatus,
      q: params.q,
    });
  } catch (error) {
    // Cas attendu tant que prisma/manual-migrations/add_order_recovery.sql n'est pas appliqué.
    console.error("[recovered] lecture impossible :", error instanceof Error ? error.message : error);
    return (
      <>
        <Topbar title="Commandes" subtitle="récupérées" />
        <div className="content"><div className="empty"><h4>Données indisponibles</h4><p>Les commandes récupérées ne peuvent pas être lues pour le moment. Réessayez plus tard ou prévenez l&apos;administrateur.</p></div></div>
      </>
    );
  }
  const { rows, totals } = loaded;
  const commercials = await prisma.user.findMany({ where: { role: { in: ["COMMERCIAL", "ADMIN"] } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const fromStatuses = (await prisma.orderRecovery.findMany({ distinct: ["fromStatus"], select: { fromStatus: true } }))
    .map((row) => row.fromStatus)
    .sort((a, b) => (STATUS_LABELS[a] || a).localeCompare(STATUS_LABELS[b] || b, "fr"));
  const shortcuts = periodShortcuts();
  const activeFilters = [params.q, params.commercialId, params.orderCommercialId, params.fromStatus, params.from, params.to].filter(Boolean).length;

  const recoveredRows = rows.filter((row) => row.recovered);
  const recoveredAmount = recoveredRows.reduce((sum, row) => sum + row.amount, 0);
  const pendingCount = rows.length - recoveredRows.length;

  return (
    <>
      <Topbar title="Commandes" subtitle="récupérées" />
      <div className="content animate-fade-in">
        <form method="get" style={{ background: "white", padding: "16px 20px", borderRadius: 16, marginBottom: 24, border: "1px solid var(--line)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 14 }}>
            <span style={{ ...labelStyle, marginBottom: 0, marginRight: 4 }}>Période</span>
            {shortcuts.map((shortcut) => {
              const active = (params.from || "") === shortcut.from && (params.to || "") === shortcut.to;
              return (
                <a
                  key={shortcut.label}
                  href={hrefWith(params, { from: shortcut.from, to: shortcut.to })}
                  className={active ? "btn-orange" : "btn-secondary"}
                  style={{ height: 30, padding: "0 12px", fontSize: 12, display: "inline-flex", alignItems: "center" }}
                  aria-current={active ? "true" : undefined}
                >
                  {shortcut.label}
                </a>
              );
            })}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 16, alignItems: "end" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle} htmlFor="rec-q">Recherche</label>
              <input id="rec-q" type="search" name="q" defaultValue={params.q || ""} placeholder="Réf., nom ou téléphone du client" style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-state">Commandes</label>
              <select id="rec-state" name="state" defaultValue={state} style={fieldStyle}>
                <option value="all">Toutes</option>
                <option value="pending">En attente de livraison</option>
                <option value="recovered">Récupérées (livrées)</option>
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-basis">Période selon</label>
              <select id="rec-basis" name="basis" defaultValue={basis} style={fieldStyle}>
                <option value="intervention">Date de l&apos;intervention</option>
                <option value="delivery">Date de livraison finale</option>
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-from">Du</label>
              <input id="rec-from" type="date" name="from" defaultValue={params.from || ""} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-to">Au</label>
              <input id="rec-to" type="date" name="to" defaultValue={params.to || ""} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-commercial">Commercial intervenant</label>
              <select id="rec-commercial" name="commercialId" defaultValue={params.commercialId || ""} style={fieldStyle}>
                <option value="">Tous</option>
                {commercials.map((commercial) => <option key={commercial.id} value={commercial.id}>{commercial.name}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-order-commercial">Commercial de la commande</label>
              <select id="rec-order-commercial" name="orderCommercialId" defaultValue={params.orderCommercialId || ""} style={fieldStyle}>
                <option value="">Tous</option>
                {commercials.map((commercial) => <option key={commercial.id} value={commercial.id}>{commercial.name}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="rec-from-status">Statut lors de la saisie</label>
              <select id="rec-from-status" name="fromStatus" defaultValue={params.fromStatus || ""} style={fieldStyle}>
                <option value="">Tous</option>
                {fromStatuses.map((status) => <option key={status} value={status}>{STATUS_LABELS[status] || status}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn-orange" style={{ height: 38 }}>Filtrer</button>
              <a href="/zangochap-manager/orders/recovered" className="btn-secondary" style={{ height: 38, display: "inline-flex", alignItems: "center" }}>
                Effacer{activeFilters > 0 ? ` (${activeFilters})` : ""}
              </a>
            </div>
          </div>
          {basis === "delivery" && (params.from || params.to) && state !== "recovered" && (
            <div style={{ marginTop: 10, fontSize: 12, color: "var(--brown-soft)" }}>
              Les commandes pas encore livrées n&apos;ont pas de date de livraison : elles sont exclues quand une période de livraison est choisie.
            </div>
          )}
        </form>

        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <StatCard label="Commandes récupérées" value={recoveredRows.length} accent />
          <StatCard label="Montant récupéré" value={formatPrice(recoveredAmount)} />
          <StatCard label="En attente de livraison" value={state === "recovered" ? "—" : pendingCount} />
          <StatCard label="Commerciaux" value={totals.length} />
        </div>

        <div style={{ marginBottom: 24 }}>
          <TableCard title="Total par commercial" meta="Commandes livrées après l'intervention du commercial, sur la période">
            <table>
              <thead>
                <tr>
                  <th>Commercial intervenant</th>
                  <th style={{ textAlign: "center" }}>Commandes récupérées</th>
                  <th style={{ textAlign: "right" }}>Montant récupéré</th>
                </tr>
              </thead>
              <tbody>
                {totals.length === 0 ? (
                  <tr><td colSpan={3} style={{ textAlign: "center", padding: 24, color: "var(--brown-soft)" }}>Aucune commande récupérée et livrée pour ces filtres.</td></tr>
                ) : totals.map((total) => (
                  <tr key={total.commercialName}>
                    <td className="cell-strong">{total.commercialName}</td>
                    <td style={{ textAlign: "center" }}><strong>{total.orders}</strong></td>
                    <td style={{ textAlign: "right" }}><span className="cell-price">{formatPrice(total.amount)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </div>

        <TableCard title="Détail" meta={`${rows.length} commande(s)`}>
          <table>
            <thead>
              <tr>
                <th>Commande</th>
                <th>Client</th>
                <th>Statut</th>
                <th>Retour</th>
                <th>Intervention</th>
                <th>Livraison finale</th>
                <th>Commercial de la commande</th>
                <th>Récupérée par</th>
                <th style={{ textAlign: "right" }}>Montant</th>
                <th>Commentaire</th>
                {canManage && <th style={{ ...stickyActionsStyle, background: "var(--cream)" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={canManage ? 11 : 10} style={{ textAlign: "center", padding: 40, color: "var(--brown-soft)" }}>Aucune commande pour ces filtres.</td></tr>
              ) : rows.map((row) => (
                <tr key={row.orderId}>
                  <td className="cell-strong">{row.ref || "—"}</td>
                  <td>{row.customerName}</td>
                  <td><StatusBadge status={row.status} size="sm" /></td>
                  <td title={`Statut lors de la saisie : ${STATUS_LABELS[row.fromStatus] || row.fromStatus}`}>{formatDate(row.returnedAt)}</td>
                  <td>{formatDay(row.interventionAt)}</td>
                  <td>{formatDate(row.deliveredAt)}</td>
                  <td>{row.orderCommercialName || "—"}</td>
                  <td>
                    <strong>{row.recoveryCommercialName}</strong>
                    {row.updatedByName ? <div style={{ fontSize: 11, color: "var(--brown-soft)" }}>dernière saisie : {row.updatedByName}</div> : null}
                  </td>
                  <td style={{ textAlign: "right" }}>{row.recovered ? <span className="cell-price">{formatPrice(row.amount)}</span> : "—"}</td>
                  <td style={{ maxWidth: 260, whiteSpace: "normal" }}>{row.note || "—"}</td>
                  {canManage && <td style={stickyActionsStyle}><RecoveryRowActions order={{ id: row.orderId, ref: row.ref, customerName: row.customerName, commercialName: row.orderCommercialName }} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      </div>
    </>
  );
}
