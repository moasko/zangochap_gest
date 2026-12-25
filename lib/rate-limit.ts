// Compteur d'echecs en memoire du processus (un seul conteneur Node en production).
// Seuls les echecs comptent : une connexion reussie ne rapproche jamais du blocage.
const failures = new Map<string, number[]>();
const MAX_KEYS = 5000;

function recentFailures(key: string, windowMs: number, now: number) {
  const recent = (failures.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length > 0) failures.set(key, recent);
  else failures.delete(key);
  return recent;
}

export function isBlocked(key: string, max: number, windowMs: number, now = Date.now()) {
  return recentFailures(key, windowMs, now).length >= max;
}

export function recordFailure(key: string, windowMs: number, now = Date.now()) {
  const recent = recentFailures(key, windowMs, now);
  // Memoire bornee : on retire la cle la plus ancienne, jamais tout le compteur.
  if (!failures.has(key) && failures.size >= MAX_KEYS) {
    const oldest = failures.keys().next().value;
    if (oldest !== undefined) failures.delete(oldest);
  }
  failures.set(key, [...recent, now]);
}

export function clearFailures(key: string) {
  failures.delete(key);
}
