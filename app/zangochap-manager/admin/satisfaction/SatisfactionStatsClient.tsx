"use client";

// T-028 : statistiques de satisfaction par produit (avis saisis via T-027).

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Filter, RotateCcw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { StatCard, TableCard } from "@/components/UI";
import {
  aggregateByAuthor,
  aggregateByProduct,
  buildSatisfactionCsv,
  rankProducts,
  satisfactionRate,
  SATISFACTION_MIN_REVIEWS_DEFAULT,
  type ProductSatisfactionStat,
  type SatisfactionDateBasis,
  type SatisfactionReview,
} from "@/modules/orders/satisfaction-stats";

type Option = { id: string; name: string | null };

type Filters = {
  from: string;
  to: string;
  basis: SatisfactionDateBasis;
  categoryId: string;
  commercialId: string;
  min: number;
};

const PAGE_PATH = "/zangochap-manager/admin/satisfaction";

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

function formatRate(rate: number) {
  return `${rate.toLocaleString("fr-FR")} %`;
}

function rateColor(rate: number) {
  if (rate >= 80) return "var(--green, #2d7a4f)";
  if (rate >= 50) return "var(--orange, #d4622a)";
  return "var(--red, #DC2626)";
}

function RateBar({ rate }: { rate: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, minWidth: 60, height: 6, borderRadius: 3, background: "var(--cream-2)" }}>
        <div style={{ width: `${Math.min(rate, 100)}%`, height: "100%", borderRadius: 3, background: rateColor(rate) }} />
      </div>
      <strong style={{ fontSize: 12, minWidth: 52, textAlign: "right", color: rateColor(rate) }}>{formatRate(rate)}</strong>
    </div>
  );
}

function RankingCard({
  title,
  icon,
  items,
  minReviews,
  onSelect,
}: {
  title: string;
  icon: React.ReactNode;
  items: ProductSatisfactionStat[];
  minReviews: number;
  onSelect: (key: string) => void;
}) {
  return (
    <TableCard title={title} meta={`Produits avec au moins ${minReviews} avis`} actions={icon}>
      {items.length === 0 ? (
        <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: "var(--brown-soft)" }}>
          Aucun produit n&apos;a encore {minReviews} avis sur cette période.
        </div>
      ) : (
        <table>
          <tbody>
            {items.map((item, index) => (
              <tr key={item.key} style={{ cursor: "pointer" }} onClick={() => onSelect(item.key)}>
                <td style={{ width: 32, fontWeight: 700 }}>{index + 1}</td>
                <td>
                  <div className="cell-strong">{item.name}</div>
                  <div style={{ fontSize: 11, color: "var(--brown-soft)" }}>{item.total} avis</div>
                </td>
                <td style={{ width: 170 }}><RateBar rate={item.rate} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </TableCard>
  );
}

export default function SatisfactionStatsClient({
  reviews,
  truncated,
  categories,
  commercials,
  filters,
}: {
  reviews: SatisfactionReview[];
  truncated: boolean;
  categories: Option[];
  commercials: Option[];
  filters: Filters;
}) {
  const router = useRouter();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [minDraft, setMinDraft] = useState(String(filters.min));

  const stats = useMemo(() => aggregateByProduct(reviews), [reviews]);
  const rankings = useMemo(() => rankProducts(stats, filters.min), [stats, filters.min]);
  const authors = useMemo(() => aggregateByAuthor(reviews), [reviews]);
  const satisfiedCount = reviews.filter((review) => review.satisfied).length;
  const ordersCount = new Set(reviews.map((review) => review.orderId)).size;

  const selected = selectedKey ? stats.find((stat) => stat.key === selectedKey) || null : null;
  const selectedReviews = selectedKey ? reviews.filter((review) => review.productKey === selectedKey) : [];

  const updateFilters = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    const params = new URLSearchParams();
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.basis === "delivery") params.set("basis", "delivery");
    if (next.categoryId) params.set("categoryId", next.categoryId);
    if (next.commercialId) params.set("commercialId", next.commercialId);
    if (next.min !== SATISFACTION_MIN_REVIEWS_DEFAULT) params.set("min", String(next.min));
    setSelectedKey(null);
    const query = params.toString();
    router.push(query ? `${PAGE_PATH}?${query}` : PAGE_PATH);
  };

  const applyMin = () => {
    const value = Number.parseInt(minDraft, 10);
    if (Number.isFinite(value) && value >= 1 && value <= 1000) updateFilters({ min: value });
    else setMinDraft(String(filters.min));
  };

  const hasFilters = Boolean(filters.from || filters.to || filters.categoryId || filters.commercialId
    || filters.basis === "delivery" || filters.min !== SATISFACTION_MIN_REVIEWS_DEFAULT);

  const exportCsv = () => {
    const blob = new Blob([buildSatisfactionCsv(stats)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const period = [filters.from, filters.to].filter(Boolean).join("_au_") || "toutes-dates";
    link.href = url;
    link.download = `satisfaction-produits_${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="content animate-fade-in">
      <div style={{ background: "white", padding: "16px 20px", borderRadius: 16, marginBottom: 24, border: "1px solid var(--line)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <Filter size={18} color="var(--orange)" />
          <h3 style={{ fontSize: 15, fontWeight: 800, color: "var(--brown)" }}>Filtres</h3>
          {hasFilters && (
            <button
              type="button"
              onClick={() => { setMinDraft(String(SATISFACTION_MIN_REVIEWS_DEFAULT)); setSelectedKey(null); router.push(PAGE_PATH); }}
              style={{ marginLeft: "auto", fontSize: 11, color: "var(--brown-soft)", display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", cursor: "pointer" }}
            >
              <RotateCcw size={12} /> Réinitialiser
            </button>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 16 }}>
          <div>
            <label style={labelStyle} htmlFor="sat-basis">Période selon</label>
            <select id="sat-basis" style={fieldStyle} value={filters.basis} onChange={(event) => updateFilters({ basis: event.target.value as SatisfactionDateBasis })}>
              <option value="call">Date de l&apos;appel (saisie)</option>
              <option value="delivery">Date de livraison</option>
            </select>
          </div>
          <div>
            <label style={labelStyle} htmlFor="sat-from">Du</label>
            <input id="sat-from" type="date" style={fieldStyle} value={filters.from} onChange={(event) => updateFilters({ from: event.target.value })} />
          </div>
          <div>
            <label style={labelStyle} htmlFor="sat-to">Au</label>
            <input id="sat-to" type="date" style={fieldStyle} value={filters.to} onChange={(event) => updateFilters({ to: event.target.value })} />
          </div>
          <div>
            <label style={labelStyle} htmlFor="sat-category">Catégorie</label>
            <select id="sat-category" style={fieldStyle} value={filters.categoryId} onChange={(event) => updateFilters({ categoryId: event.target.value })}>
              <option value="">Toutes les catégories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle} htmlFor="sat-commercial">Commercial de la commande</label>
            <select id="sat-commercial" style={fieldStyle} value={filters.commercialId} onChange={(event) => updateFilters({ commercialId: event.target.value })}>
              <option value="">Tous les commerciaux</option>
              {commercials.map((commercial) => <option key={commercial.id} value={commercial.id}>{commercial.name || "—"}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle} htmlFor="sat-min">Avis minimum (classements)</label>
            <input
              id="sat-min"
              type="number"
              min={1}
              max={1000}
              style={fieldStyle}
              value={minDraft}
              onChange={(event) => setMinDraft(event.target.value)}
              onBlur={applyMin}
              onKeyDown={(event) => { if (event.key === "Enter") applyMin(); }}
            />
          </div>
        </div>
      </div>

      {truncated && (
        <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 10, background: "#FEF3C7", color: "#92400E", fontSize: 13, fontWeight: 600 }}>
          Trop d&apos;avis pour cette période : seuls les plus récents sont comptés. Réduisez la période.
        </div>
      )}

      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <StatCard label="Avis enregistrés" value={reviews.length} accent />
        <StatCard label="Taux de satisfaction" value={reviews.length ? formatRate(satisfactionRate(satisfiedCount, reviews.length)) : "—"} />
        <StatCard label="Non satisfaits" value={reviews.length - satisfiedCount} />
        <StatCard label="Produits / commandes" value={`${stats.length} / ${ordersCount}`} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20, marginBottom: 24 }}>
        <RankingCard
          title="Produits les plus appréciés"
          icon={<ThumbsUp size={18} color="var(--green, #2d7a4f)" />}
          items={rankings.best}
          minReviews={filters.min}
          onSelect={setSelectedKey}
        />
        <RankingCard
          title="Produits les moins appréciés"
          icon={<ThumbsDown size={18} color="var(--red, #DC2626)" />}
          items={rankings.worst}
          minReviews={filters.min}
          onSelect={setSelectedKey}
        />
      </div>

      {selected && (
        <div style={{ marginBottom: 24 }}>
          <TableCard
            title={`Avis · ${selected.name}`}
            meta={`${selected.total} avis · ${selected.satisfied} satisfait(s) · ${selected.unsatisfied} non satisfait(s) · ${formatRate(selected.rate)}`}
            actions={(
              <button type="button" className="btn-secondary" onClick={() => setSelectedKey(null)}>
                <X size={14} /> Fermer
              </button>
            )}
          >
            <table>
              <thead>
                <tr>
                  <th>Date de l&apos;appel</th>
                  <th>Commande</th>
                  <th>Client</th>
                  <th>Variante</th>
                  <th>Réponse</th>
                  <th>Commentaire</th>
                  <th>Saisi par</th>
                </tr>
              </thead>
              <tbody>
                {selectedReviews.map((review) => (
                  <tr key={review.id}>
                    <td>{new Date(review.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="cell-strong">{review.orderRef || "—"}</td>
                    <td>{review.customerName}</td>
                    <td>{review.variant || "—"}</td>
                    <td>
                      <span style={{ fontWeight: 700, color: review.satisfied ? "var(--green, #2d7a4f)" : "var(--red, #DC2626)" }}>
                        {review.satisfied ? "Satisfait" : "Non satisfait"}
                      </span>
                    </td>
                    <td style={{ maxWidth: 320, whiteSpace: "normal" }}>{review.comment || "—"}</td>
                    <td>
                      {review.authorName || "—"}
                      {review.updatedByName && (
                        <div style={{ fontSize: 11, color: "var(--brown-soft, #6b4838)" }}>
                          Modifié par {review.updatedByName}, le {new Date(review.updatedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </div>
      )}

      <div style={{ marginBottom: 24 }}>
        <TableCard
          title="Satisfaction par produit"
          meta={`${stats.length} produit(s) · cliquez sur une ligne pour voir les avis`}
          actions={(
            <button type="button" className="btn-secondary" onClick={exportCsv} disabled={stats.length === 0}>
              <Download size={14} /> Export CSV / Excel
            </button>
          )}
        >
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th>Catégorie</th>
                <th style={{ textAlign: "center" }}>Avis</th>
                <th style={{ textAlign: "center" }}>Satisfaits</th>
                <th style={{ textAlign: "center" }}>Non satisfaits</th>
                <th style={{ width: 200 }}>Taux de satisfaction</th>
              </tr>
            </thead>
            <tbody>
              {stats.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 40, color: "var(--brown-soft)" }}>
                    Aucun avis pour ces filtres.
                  </td>
                </tr>
              ) : stats.map((stat) => (
                <tr
                  key={stat.key}
                  onClick={() => setSelectedKey(stat.key === selectedKey ? null : stat.key)}
                  style={{ cursor: "pointer", background: stat.key === selectedKey ? "var(--cream-2)" : undefined }}
                >
                  <td className="cell-strong">{stat.name}</td>
                  <td>{stat.categoryName || "—"}</td>
                  <td style={{ textAlign: "center" }}><strong>{stat.total}</strong></td>
                  <td style={{ textAlign: "center" }}>{stat.satisfied}</td>
                  <td style={{ textAlign: "center" }}>{stat.unsatisfied}</td>
                  <td><RateBar rate={stat.rate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      </div>

      <TableCard title="Avis saisis par personne" meta="Qui a appelé les clients, et ce qu'ils ont répondu">
        <table>
          <thead>
            <tr>
              <th>Saisi par</th>
              <th style={{ textAlign: "center" }}>Commandes appelées</th>
              <th style={{ textAlign: "center" }}>Avis</th>
              <th style={{ textAlign: "center" }}>Satisfaits</th>
              <th style={{ textAlign: "center" }}>Non satisfaits</th>
              <th style={{ width: 200 }}>Taux de satisfaction</th>
            </tr>
          </thead>
          <tbody>
            {authors.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: "center", padding: 24, color: "var(--brown-soft)" }}>Aucun avis.</td></tr>
            ) : authors.map((author) => (
              <tr key={author.name}>
                <td className="cell-strong">{author.name}</td>
                <td style={{ textAlign: "center" }}>{author.orders}</td>
                <td style={{ textAlign: "center" }}><strong>{author.total}</strong></td>
                <td style={{ textAlign: "center" }}>{author.satisfied}</td>
                <td style={{ textAlign: "center" }}>{author.unsatisfied}</td>
                <td><RateBar rate={author.rate} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
