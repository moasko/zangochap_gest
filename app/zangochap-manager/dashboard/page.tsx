import React from "react";
import Topbar from "@/components/Topbar";
import AdminDashboard from "./AdminDashboard";
import CommercialDashboard from "./CommercialDashboard";
import PackingDashboard from "./PackingDashboard";
import CollectionDashboard from "./CollectionDashboard";
import StockDashboard from "./StockDashboard";
import { getSession, logoutAction } from "@/modules/auth/actions";

export const dynamic = "force-dynamic";

const GREETINGS: Record<string, string> = {
  commercial: "bord commercial",
  packing: "bord emballage",
  collection: "bord collecte",
  stock: "bord stock",
  admin: "bord admin",
};

export default async function DashboardPage() {
  const user = await getSession();
  // Jeton encore valide mais compte supprime : sans ceci, le tableau de bord admin s'affichait.
  if (!user) {
    return (
      <div className="content"><div className="empty">
        <h4>Session terminée</h4>
        <form action={logoutAction}><button type="submit" className="btn-orange">Se reconnecter</button></form>
      </div></div>
    );
  }
  const firstName = user?.name?.split(' ')[0] || '';
  const subtitle = user?.role ? (GREETINGS[user.role] || 'bord') : 'bord';

  const dashboards: Record<string, any> = {
    admin: AdminDashboard,
    commercial: CommercialDashboard,
    packing: PackingDashboard,
    collection: CollectionDashboard,
    stock: StockDashboard,
  };

  if (user?.role?.toUpperCase() === 'LIVREUR') {
    const { redirect } = await import("next/navigation");
    redirect("/zangochap-rider");
  }

  if (user?.role?.toUpperCase() === 'COMPTABLE') {
    const { redirect } = await import("next/navigation");
    redirect("/zangochap-manager/accounting");
  }

  if (user?.role?.toUpperCase() === 'POINT_RELAIS') {
    const { redirect } = await import("next/navigation");
    redirect("/zangochap-manager/boutique");
  }

  const DashboardView = user?.role ? (dashboards[user.role] || AdminDashboard) : AdminDashboard;

  const serializedUser = JSON.parse(JSON.stringify(user));

  return (
    <DashboardView user={serializedUser} />
  );
}
