// Bilan du mois affiché sur l'écran de l'équipe : bilan global, bilan par équipe,
// bilan par personne. Règles pures (mois, comparaisons, classements), sans accès
// à la base : les chiffres viennent de getPerformanceStats (page Performance).
// Aucun montant d'argent n'est affiché (demande du propriétaire, 04/12/2026) :
// l'écran est vu par toute l'équipe.

export const RECAP_PATH = "/zangochap-manager/admin/monthly-recap";

const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Jusqu'à ce jour du mois inclus, l'écran montre par défaut le mois précédent (bilan complet). */
export const PREVIOUS_MONTH_UNTIL_DAY = 5;

export type RecapMonth = {
  key: string;
  label: string;
  shortLabel: string;
  from: string;
  to: string;
  inProgress: boolean;
};

export type RecapRange = { from: string; to: string; label: string };

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function day(year: number, monthIndex: number, date: number) {
  return `${year}-${pad(monthIndex + 1)}-${pad(date)}`;
}

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function monthKey(year: number, monthIndex: number) {
  return `${year}-${pad(monthIndex + 1)}`;
}

function parseKey(key: string) {
  const match = MONTH_PATTERN.exec(key);
  return match ? { year: Number(match[1]), monthIndex: Number(match[2]) - 1 } : null;
}

export function monthLabel(key: string) {
  const parsed = parseKey(key);
  return parsed ? `${MONTH_NAMES[parsed.monthIndex]} ${parsed.year}` : key;
}

export function defaultRecapMonthKey(now: Date) {
  const shift = now.getDate() <= PREVIOUS_MONTH_UNTIL_DAY ? -1 : 0;
  const date = new Date(now.getFullYear(), now.getMonth() + shift, 1);
  return monthKey(date.getFullYear(), date.getMonth());
}

/** Mois demandé (AAAA-MM), jamais dans le futur ; sinon le mois par défaut. */
export function resolveRecapMonth(param: string | undefined, now: Date): RecapMonth {
  const currentKey = monthKey(now.getFullYear(), now.getMonth());
  const key = param && parseKey(param) && param <= currentKey ? param : defaultRecapMonthKey(now);
  const { year, monthIndex } = parseKey(key)!;
  const inProgress = key === currentKey;
  return {
    key,
    label: monthLabel(key),
    shortLabel: MONTH_NAMES[monthIndex],
    from: day(year, monthIndex, 1),
    to: inProgress ? day(year, monthIndex, now.getDate()) : day(year, monthIndex, daysInMonth(year, monthIndex)),
    inProgress,
  };
}

/**
 * Période de comparaison : le mois précédent entier, ou, pour un mois en cours,
 * les mêmes jours du mois précédent (comparer 4 jours à un mois entier serait injuste).
 */
export function comparisonRange(month: RecapMonth): RecapRange {
  const { year, monthIndex } = parseKey(month.key)!;
  const previous = new Date(year, monthIndex - 1, 1);
  const prevYear = previous.getFullYear();
  const prevMonth = previous.getMonth();
  const lastDay = daysInMonth(prevYear, prevMonth);
  const endDay = month.inProgress ? Math.min(Number(month.to.slice(8, 10)), lastDay) : lastDay;
  return {
    from: day(prevYear, prevMonth, 1),
    to: day(prevYear, prevMonth, endDay),
    label: month.inProgress ? `même période de ${MONTH_NAMES[prevMonth]}` : MONTH_NAMES[prevMonth],
  };
}

/** Les 12 derniers mois proposés dans le sélecteur, du plus récent au plus ancien. */
export function recentMonthKeys(now: Date, count = 12) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    return monthKey(date.getFullYear(), date.getMonth());
  });
}

/** Évolution en % par rapport à la période de comparaison (null si rien à comparer). */
export function evolution(current: number, previous: number) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// ---------- Données transmises à l'écran (aucun e-mail ni donnée client) ----------

export type TeamKey = "commercial" | "livreur" | "packing" | "collection";

export type RecapMetric = {
  label: string;
  value: number;
  kind: "count" | "percent";
};

export type RecapPerson = {
  id: string;
  name: string;
  initials: string;
  rank: number;
  /** Indicateur principal (sert au classement). */
  main: RecapMetric;
  previousMain: number;
  metrics: RecapMetric[];
  /** Taux affiché en jauge. */
  rate: RecapMetric;
  distinctions: string[];
};

export type RecapTeam = {
  key: TeamKey;
  title: string;
  subtitle: string;
  totals: RecapMetric[];
  previousMainTotal: number;
  people: RecapPerson[];
};

export type RecapData = {
  month: RecapMonth;
  comparisonLabel: string;
  global: { metrics: RecapMetric[]; previous: number[] };
  teams: RecapTeam[];
  generatedAt: string;
};

type Stats = {
  commercialsStats: { id: string; name: string; sales: number; delivered: number; cancelled: number; convRate: number; interventions: number; interventionsDelivered: number }[];
  deliveryStats: { id: string; name: string; total: number; delivered: number; returned: number; successRate: number }[];
  collectorStats: { id: string; name: string; count: number; collected: number; unavailable: number; alternative: number; successRate: number }[];
  packingStats: { id: string; name: string; packed: number; completed: number; partial: number; score: number }[];
  summary: { totalRevenue: number; totalOrders: number; avgOrderValue: number; globalSuccessRate: number; totalPacked: number; totalCollected: number; deliveredWithGifts: number; deliveredWithoutGifts: number };
};

const count = (label: string, value: number): RecapMetric => ({ label, value, kind: "count" });
const percent = (label: string, value: number): RecapMetric => ({ label, value, kind: "percent" });

function rate(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

type Candidate<T> = { row: T; main: number; rateValue: number; volume: number; previous: number };

/** Distinctions d'une équipe : n°1, meilleur taux (volume suffisant), plus forte progression. */
function rankTeam<T extends { id: string; name: string }>(
  candidates: Candidate<T>[],
  labels: { top: string; rate: string },
  build: (candidate: Candidate<T>) => Omit<RecapPerson, "id" | "name" | "initials" | "rank" | "previousMain" | "distinctions">,
): RecapPerson[] {
  const active = candidates.filter((candidate) => candidate.main > 0 || candidate.volume > 0)
    .sort((a, b) => b.main - a.main || b.volume - a.volume || a.row.name.localeCompare(b.row.name));
  if (active.length === 0) return [];

  const distinctions = new Map<string, string[]>();
  const add = (id: string, text: string) => distinctions.set(id, [...(distinctions.get(id) || []), text]);
  if (active[0].main > 0) add(active[0].row.id, labels.top);

  const averageVolume = active.reduce((sum, candidate) => sum + candidate.volume, 0) / active.length;
  const rateLeader = active
    .filter((candidate) => candidate.volume >= Math.max(5, averageVolume / 2))
    .sort((a, b) => b.rateValue - a.rateValue)[0];
  if (active.length > 1 && rateLeader && rateLeader.rateValue > 0) add(rateLeader.row.id, labels.rate);

  const progressLeader = active
    .filter((candidate) => candidate.previous > 0 && candidate.main > candidate.previous)
    .sort((a, b) => (evolution(b.main, b.previous) || 0) - (evolution(a.main, a.previous) || 0))[0];
  if (active.length > 1 && progressLeader) add(progressLeader.row.id, "Plus forte progression");

  return active.map((candidate, index) => ({
    id: candidate.row.id,
    name: candidate.row.name.trim(),
    initials: initials(candidate.row.name),
    rank: index + 1,
    previousMain: candidate.previous,
    distinctions: distinctions.get(candidate.row.id) || [],
    ...build(candidate),
  }));
}

function previousBy<T extends { id: string }>(rows: T[], pick: (row: T) => number) {
  const map = new Map(rows.map((row) => [row.id, pick(row)]));
  return (id: string) => map.get(id) || 0;
}

export function buildRecapData(month: RecapMonth, comparison: RecapRange, current: Stats, previous: Stats, now: Date): RecapData {
  const delivered = current.summary.deliveredWithGifts + current.summary.deliveredWithoutGifts;
  const previousDelivered = previous.summary.deliveredWithGifts + previous.summary.deliveredWithoutGifts;

  const prevSold = previousBy(previous.commercialsStats, (row) => row.delivered);
  const commercials = rankTeam(
    current.commercialsStats.map((row) => ({ row, main: row.delivered, rateValue: row.convRate, volume: row.sales, previous: prevSold(row.id) })),
    { top: "N°1 des ventes", rate: "Meilleur taux de livraison" },
    ({ row }) => ({
      main: count("Commandes livrées", row.delivered),
      metrics: [count("Commandes créées", row.sales), count("Annulées ou retournées", row.cancelled), count("Clients rappelés", row.interventions)],
      rate: percent("Taux de livraison", row.convRate),
    }),
  );

  const prevRider = previousBy(previous.deliveryStats, (row) => row.delivered);
  const riders = rankTeam(
    current.deliveryStats.map((row) => ({ row, main: row.delivered, rateValue: row.successRate, volume: row.total, previous: prevRider(row.id) })),
    { top: "N°1 des livraisons", rate: "Meilleur taux de réussite" },
    ({ row }) => ({
      main: count("Colis livrés", row.delivered),
      metrics: [count("Sorties", row.total), count("Retours", row.returned)],
      rate: percent("Taux de réussite", row.successRate),
    }),
  );

  const prevPacked = previousBy(previous.packingStats, (row) => row.packed);
  const packers = rankTeam(
    current.packingStats.map((row) => ({ row, main: row.packed, rateValue: row.score, volume: row.packed, previous: prevPacked(row.id) })),
    { top: "N°1 de l'emballage", rate: "Emballage le plus complet" },
    ({ row }) => ({
      main: count("Colis emballés", row.packed),
      metrics: [count("Complets", row.completed), count("Partiels", row.partial)],
      rate: percent("Colis complets", row.score),
    }),
  );

  const prevCollected = previousBy(previous.collectorStats, (row) => row.collected);
  const collectors = rankTeam(
    current.collectorStats.map((row) => ({ row, main: row.collected, rateValue: row.successRate, volume: row.count, previous: prevCollected(row.id) })),
    { top: "N°1 de la collecte", rate: "Meilleur taux de collecte" },
    ({ row }) => ({
      main: count("Articles collectés", row.collected),
      metrics: [count("Passages", row.count), count("Indisponibles", row.unavailable), count("Alternatives", row.alternative)],
      rate: percent("Taux de collecte", row.successRate),
    }),
  );

  const sum = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);

  const allTeams: RecapTeam[] = [
    {
      key: "commercial",
      title: "Équipe commerciale",
      subtitle: "Ventes et suivi des clients",
      totals: [
        count("Commandes livrées", sum(current.commercialsStats, (row) => row.delivered)),
        count("Commandes créées", sum(current.commercialsStats, (row) => row.sales)),
        count("Clients rappelés", sum(current.commercialsStats, (row) => row.interventions)),
        percent("Taux de livraison", rate(sum(current.commercialsStats, (row) => row.delivered), sum(current.commercialsStats, (row) => row.sales))),
      ],
      previousMainTotal: sum(previous.commercialsStats, (row) => row.delivered),
      people: commercials,
    },
    {
      key: "livreur",
      title: "Équipe livraison",
      subtitle: "Colis remis aux clients",
      totals: [
        count("Colis livrés", sum(current.deliveryStats, (row) => row.delivered)),
        count("Sorties", sum(current.deliveryStats, (row) => row.total)),
        count("Retours", sum(current.deliveryStats, (row) => row.returned)),
        percent("Taux de réussite", current.summary.globalSuccessRate),
      ],
      previousMainTotal: sum(previous.deliveryStats, (row) => row.delivered),
      people: riders,
    },
    {
      key: "packing",
      title: "Équipe emballage",
      subtitle: "Colis préparés",
      totals: [
        count("Colis emballés", sum(current.packingStats, (row) => row.packed)),
        count("Complets", sum(current.packingStats, (row) => row.completed)),
        count("Partiels", sum(current.packingStats, (row) => row.partial)),
        percent("Colis complets", rate(sum(current.packingStats, (row) => row.completed), sum(current.packingStats, (row) => row.packed))),
      ],
      previousMainTotal: sum(previous.packingStats, (row) => row.packed),
      people: packers,
    },
    {
      key: "collection",
      title: "Équipe collecte",
      subtitle: "Articles récupérés chez les fournisseurs",
      totals: [
        count("Articles collectés", sum(current.collectorStats, (row) => row.collected)),
        count("Passages", sum(current.collectorStats, (row) => row.count)),
        count("Indisponibles", sum(current.collectorStats, (row) => row.unavailable)),
        percent("Taux de collecte", rate(sum(current.collectorStats, (row) => row.collected), sum(current.collectorStats, (row) => row.count))),
      ],
      previousMainTotal: sum(previous.collectorStats, (row) => row.collected),
      people: collectors,
    },
  ];
  const teams = allTeams.filter((team) => team.people.length > 0);

  return {
    month,
    comparisonLabel: comparison.label,
    global: {
      metrics: [
        count("Commandes livrées", delivered),
        count("Commandes reçues", current.summary.totalOrders),
        percent("Réussite livraison", current.summary.globalSuccessRate),
        count("Colis emballés", current.summary.totalPacked),
        count("Articles collectés", current.summary.totalCollected),
      ],
      previous: [
        previousDelivered,
        previous.summary.totalOrders,
        previous.summary.globalSuccessRate,
        previous.summary.totalPacked,
        previous.summary.totalCollected,
      ],
    },
    teams,
    generatedAt: now.toISOString(),
  };
}
