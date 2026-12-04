import React from "react";
import Topbar from "@/components/Topbar";
import { getSession } from "@/modules/auth/actions";
import { SATISFACTION_MIN_REVIEWS_DEFAULT } from "@/modules/orders/satisfaction-stats";
import {
  loadSatisfactionFilterOptions,
  loadSatisfactionReviews,
} from "@/modules/orders/satisfaction-stats.server";
import SatisfactionStatsClient from "./SatisfactionStatsClient";

export const metadata = {
  title: "Satisfaction produits - Zangochap Manager",
};

export const dynamic = "force-dynamic";

// T-028 : réservé à l'administration en attendant la réponse du client.
const ALLOWED_ROLES = ["admin", "developer"];

export default async function SatisfactionStatsPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    basis?: string;
    categoryId?: string;
    commercialId?: string;
    min?: string;
  }>;
}) {
  const user = await getSession();
  if (!user || !ALLOWED_ROLES.includes(String(user.role).toLowerCase())) {
    return <div className="content"><div className="empty"><h4>Accès refusé</h4></div></div>;
  }

  const params = await searchParams;
  const basis = params.basis === "delivery" ? "delivery" : "call";
  const parsedMin = Number.parseInt(params.min || "", 10);
  const minReviews = Number.isFinite(parsedMin) && parsedMin >= 1 && parsedMin <= 1000
    ? parsedMin
    : SATISFACTION_MIN_REVIEWS_DEFAULT;

  const [{ reviews, truncated }, options] = await Promise.all([
    loadSatisfactionReviews({
      from: params.from,
      to: params.to,
      basis,
      categoryId: params.categoryId,
      commercialId: params.commercialId,
    }),
    loadSatisfactionFilterOptions(),
  ]);

  return (
    <>
      <Topbar title="Satisfaction" subtitle="par produit" />
      <SatisfactionStatsClient
        reviews={reviews}
        truncated={truncated}
        categories={options.categories}
        commercials={options.commercials}
        filters={{
          from: params.from || "",
          to: params.to || "",
          basis,
          categoryId: params.categoryId || "",
          commercialId: params.commercialId || "",
          min: minReviews,
        }}
      />
    </>
  );
}
