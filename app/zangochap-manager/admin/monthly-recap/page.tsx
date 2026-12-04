import React from "react";
import { getSession } from "@/modules/auth/actions";
import { getCachedPerformanceStats } from "@/modules/monthly-recap/recap.server";
import { buildRecapData, comparisonRange, recentMonthKeys, monthLabel, resolveRecapMonth } from "@/modules/monthly-recap/recap";
import RecapShow from "./RecapShow";

export const metadata = {
  title: "Bilan du mois - Zangochap Manager",
};

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["admin", "developer"];

export default async function MonthlyRecapPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const session = await getSession();
  if (!session || !ALLOWED_ROLES.includes(String(session.role).toLowerCase())) {
    return <div className="content"><div className="empty"><h4>Accès refusé</h4></div></div>;
  }

  const { mois } = await searchParams;
  const now = new Date();
  const month = resolveRecapMonth(mois, now);
  const comparison = comparisonRange(month);

  let data: ReturnType<typeof buildRecapData>;
  try {
    // L'un après l'autre : deux calculs simultanés dépassent le délai de la base.
    const current = await getCachedPerformanceStats(month.from, month.to, now);
    const previous = await getCachedPerformanceStats(comparison.from, comparison.to, now);
    data = buildRecapData(month, comparison, current, previous, now);
  } catch (error) {
    console.error("[monthly-recap] lecture impossible :", error instanceof Error ? error.message : error);
    // L'écran de la télé réessaie seul au bout d'une minute.
    return <div className="content"><meta httpEquiv="refresh" content="60" /><div className="empty"><h4>Bilan indisponible</h4><p>Les chiffres du mois ne peuvent pas être lus pour le moment. Nouvel essai automatique dans une minute.</p></div></div>;
  }

  const months = recentMonthKeys(now).map((key) => ({ key, label: monthLabel(key) }));
  return <RecapShow data={data} months={months} />;
}
