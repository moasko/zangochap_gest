import React from "react";
import Topbar from "@/components/Topbar";
import { getSession } from "@/modules/auth/actions";
import { canManageRecovery, RECOVERY_ROLES } from "@/modules/orders/recovery";
import { RECOVERY_TABS, type RecoveryTab } from "@/modules/orders/recovery-view";
import RecoveredOrdersClient from "@/modules/orders/components/recovered/RecoveredOrdersClient";
import { loadRecoveries } from "@/modules/orders/recovery-stats.server";

export const metadata = {
  title: "Commandes récupérées - Zangochap Manager",
};

export const dynamic = "force-dynamic";

type Params = Partial<Record<"from" | "to" | "basis" | "commercialId" | "orderCommercialId" | "fromStatus" | "state" | "q" | "view", string>>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value?: string) => (value && DAY.test(value) ? value : "");

export default async function RecoveredOrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await getSession();
  const role = String(user?.role || "").toLowerCase();
  if (!user || !RECOVERY_ROLES.includes(role)) {
    return <div className="content"><div className="empty"><h4>Accès refusé</h4></div></div>;
  }

  const params = await searchParams;
  // Par défaut : toutes les récupérations saisies, même pas encore livrées, par date d'intervention.
  const basis = params.basis === "delivery" ? "delivery" : "intervention";
  const from = day(params.from);
  const to = day(params.to);
  // « pending » : ancien nom de l'onglet « En cours », gardé pour les liens déjà partagés.
  const state = params.state === "pending" ? "progress" : params.state;
  const tab: RecoveryTab = RECOVERY_TABS.find((item) => item.key === state)?.key || "all";

  let loaded: Awaited<ReturnType<typeof loadRecoveries>>;
  try {
    // Tout le call center voit toutes les récupérations, comme l'admin. Les autres filtres s'appliquent à l'écran.
    loaded = await loadRecoveries({ from, to, basis, state: "all" });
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

  return (
    <>
      <Topbar title="Commandes" subtitle="récupérées" />
      <RecoveredOrdersClient
        key={`${from}|${to}|${basis}`}
        rows={loaded.rows}
        truncated={loaded.truncated}
        canManage={canManageRecovery(role)}
        initial={{
          tab, from, to, basis,
          view: params.view === "commerciaux" ? "commerciaux" : "commandes",
          search: params.q || "",
          commercial: params.commercialId || "",
          orderCommercial: params.orderCommercialId || "",
          fromStatus: params.fromStatus || "",
        }}
      />
    </>
  );
}
