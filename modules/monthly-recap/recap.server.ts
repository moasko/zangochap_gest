// Chiffres du bilan mis en cache en mémoire : l'écran de l'équipe recharge la page
// en boucle et getPerformanceStats est lourd (12 requêtes sur des milliers de
// commandes ; deux calculs en parallèle ont déjà dépassé le délai de la base).
// L'accès admin est vérifié par la page avant tout appel.

import { getPerformanceStats } from "@/modules/orders/actions";

type Stats = Awaited<ReturnType<typeof getPerformanceStats>>;

const CURRENT_TTL_MS = 10 * 60 * 1000;
const PAST_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_ENTRIES = 24;

const cache = new Map<string, { expiresAt: number; value: Promise<Stats> }>();

function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export async function getCachedPerformanceStats(from: string, to: string, now = new Date()): Promise<Stats> {
  const key = `${from}|${to}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now.getTime()) return hit.value;

  const ttl = to >= localDay(now) ? CURRENT_TTL_MS : PAST_TTL_MS;
  const value = getPerformanceStats(from, to);
  cache.set(key, { expiresAt: now.getTime() + ttl, value });
  // Une erreur (délai dépassé…) ne doit pas rester en cache.
  value.catch(() => cache.delete(key));

  if (cache.size > MAX_ENTRIES) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].expiresAt - b[1].expiresAt)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  return value;
}
