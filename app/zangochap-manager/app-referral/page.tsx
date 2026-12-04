import React from "react";
import { headers } from "next/headers";
import QRCode from "qrcode";
import Topbar from "@/components/Topbar";
import { StatCard, TableCard } from "@/components/UI";
import { formatPrice } from "@/lib/constants";
import { getSession } from "@/modules/auth/actions";
import { referralUrl } from "@/modules/app-referral/referral";
import { getOrCreateReferralCode, loadReferralStats } from "@/modules/app-referral/referral.server";
import CopyLinkButton from "./CopyLinkButton";
import { createMissingReferralCodesAction } from "./actions";

export const metadata = {
  title: "Lien de l'application - Zangochap Manager",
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

async function siteOrigin() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "zangochap.in";
  const protocol = requestHeaders.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

function Unavailable() {
  return (
    <>
      <Topbar title="Application" subtitle="lien de téléchargement" />
      <div className="content"><div className="empty"><h4>Données indisponibles</h4><p>Les liens de l&apos;application ne peuvent pas être lus pour le moment. Réessayez plus tard ou prévenez l&apos;administrateur.</p></div></div>
    </>
  );
}

export default async function AppReferralPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const user = await getSession();
  const role = String(user?.role || "").toLowerCase();
  const isAdmin = role === "admin" || role === "developer";
  if (!user || (!isAdmin && role !== "commercial")) {
    return <div className="content"><div className="empty"><h4>Accès refusé</h4></div></div>;
  }

  const params = await searchParams;
  const origin = await siteOrigin();

  let ownCode: string | null = null;
  let stats: Awaited<ReturnType<typeof loadReferralStats>>;
  try {
    if (!isAdmin) ownCode = (await getOrCreateReferralCode({ id: user.id, name: user.name || "ZC" })).code;
    stats = await loadReferralStats({ from: params.from, to: params.to, userId: isAdmin ? undefined : user.id });
  } catch (error) {
    // Cas attendu tant que prisma/manual-migrations/add_app_referral.sql n'est pas applique.
    console.error("[app-referral] lecture impossible :", error instanceof Error ? error.message : error);
    return <Unavailable />;
  }

  const ownLink = ownCode ? referralUrl(origin, ownCode) : null;
  const qrSvg = ownLink ? await QRCode.toString(ownLink, { type: "svg", margin: 1, width: 180, color: { dark: "#1A1410", light: "#FFFFFF" } }) : null;
  const totals = stats.rows.reduce(
    (sum, row) => ({
      clicks: sum.clicks + row.clicks,
      installs: sum.installs + row.installs,
      signups: sum.signups + row.signups,
      firstOrders: sum.firstOrders + row.firstOrders,
    }),
    { clicks: 0, installs: 0, signups: 0, firstOrders: 0 },
  );
  const missingCodes = stats.rows.filter((row) => !row.code).length;

  return (
    <>
      <Topbar title="Application" subtitle={isAdmin ? "installations par commercial" : "mon lien de téléchargement"} />
      <div className="content animate-fade-in">
        {ownLink && (
          <div style={{ background: "white", padding: 20, borderRadius: 16, marginBottom: 24, border: "1px solid var(--line)", display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ width: 180, height: 180, flexShrink: 0 }} dangerouslySetInnerHTML={{ __html: qrSvg || "" }} />
            <div style={{ flex: 1, minWidth: 240, display: "grid", gap: 10 }}>
              <div style={labelStyle}>Mon lien personnel</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "var(--ink, #1A1410)", wordBreak: "break-all" }}>{ownLink}</div>
              <div style={{ fontSize: 13, color: "var(--brown-soft)" }}>
                Envoyez ce lien au client ou faites-lui scanner le QR code. Sur Android, l&apos;installation vous est comptée automatiquement.
                Sur iPhone, elle vous est comptée si le client ouvre l&apos;application dans les 2 heures, sur la même connexion ; sinon il peut saisir votre code conseiller <strong style={{ color: "var(--ink, #1A1410)" }}>{ownCode}</strong> en créant son compte.
              </div>
              <div><CopyLinkButton value={ownLink} /></div>
            </div>
          </div>
        )}

        <form method="get" style={{ background: "white", padding: "16px 20px", borderRadius: 16, marginBottom: 24, border: "1px solid var(--line)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 16, alignItems: "end" }}>
            <div>
              <label style={labelStyle} htmlFor="ref-from">Du</label>
              <input id="ref-from" type="date" name="from" defaultValue={params.from || ""} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="ref-to">Au</label>
              <input id="ref-to" type="date" name="to" defaultValue={params.to || ""} style={fieldStyle} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn-orange" style={{ height: 38 }}>Filtrer</button>
              <a href="/zangochap-manager/app-referral" className="btn-secondary" style={{ height: 38, display: "inline-flex", alignItems: "center" }}>Effacer</a>
            </div>
          </div>
        </form>

        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <StatCard label="Clics sur le lien" value={totals.clicks} />
          <StatCard label="Installations" value={totals.installs} accent />
          <StatCard label="Comptes créés" value={totals.signups} />
          <StatCard label="Premières commandes" value={totals.firstOrders} />
        </div>

        <TableCard
          title={isAdmin ? "Par commercial" : "Mes résultats"}
          meta={isAdmin && stats.organicInstalls !== null ? `${stats.organicInstalls} installation(s) sans commercial sur la période` : "Une installation est comptée une seule fois par appareil"}
          actions={isAdmin && missingCodes > 0 ? (
            <form action={createMissingReferralCodesAction}>
              <button type="submit" className="btn-secondary" style={{ height: 32 }}>Créer les {missingCodes} lien(s) manquant(s)</button>
            </form>
          ) : undefined}
        >
          <table>
            <thead>
              <tr>
                <th>Commercial</th>
                <th>Code</th>
                <th style={{ textAlign: "center" }}>Clics</th>
                <th style={{ textAlign: "center" }}>Visiteurs</th>
                <th style={{ textAlign: "center" }}>Installations</th>
                <th style={{ textAlign: "center" }}>dont iPhone (réseau)</th>
                <th style={{ textAlign: "center" }}>dont par code</th>
                <th style={{ textAlign: "center" }}>Comptes</th>
                <th style={{ textAlign: "center" }}>1res commandes</th>
                <th style={{ textAlign: "right" }}>Montant 1res commandes</th>
                {isAdmin && <th>Lien</th>}
              </tr>
            </thead>
            <tbody>
              {stats.rows.length === 0 ? (
                <tr><td colSpan={isAdmin ? 11 : 10} style={{ textAlign: "center", padding: 32, color: "var(--brown-soft)" }}>Aucun commercial.</td></tr>
              ) : stats.rows.map((row) => (
                <tr key={row.userId}>
                  <td className="cell-strong">{row.name}</td>
                  <td>{row.code || "—"}</td>
                  <td style={{ textAlign: "center" }}>{row.clicks}</td>
                  <td style={{ textAlign: "center" }}>{row.visitors}</td>
                  <td style={{ textAlign: "center" }}><strong>{row.installs}</strong></td>
                  <td style={{ textAlign: "center" }}>{row.installsFromIp}</td>
                  <td style={{ textAlign: "center" }}>{row.installsFromCode}</td>
                  <td style={{ textAlign: "center" }}>{row.signups}</td>
                  <td style={{ textAlign: "center" }}>{row.firstOrders}</td>
                  <td style={{ textAlign: "right" }}>{row.firstOrders ? <span className="cell-price">{formatPrice(row.firstOrdersAmount)}</span> : "—"}</td>
                  {isAdmin && <td>{row.code ? <CopyLinkButton compact value={referralUrl(origin, row.code)} /> : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
        <div style={{ marginTop: 12, fontSize: 12, color: "var(--brown-soft)" }}>
          Clics : ouvertures du lien (aperçus WhatsApp et robots exclus). Installations : premier lancement de l&apos;application, une fois par appareil ; « iPhone (réseau) » = rapprochée d&apos;un clic de la même connexion dans les 2 heures, seulement si un seul commercial correspond.
          Comptes : comptes créés dans l&apos;application. Premières commandes : première commande passée avec le numéro du compte après l&apos;installation.
        </div>
      </div>
    </>
  );
}
