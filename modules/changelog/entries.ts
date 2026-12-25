export type ChangelogHighlight = {
  title: string;
  description: string;
};

export type ChangelogEntry = {
  /** Identifiant unique et stable (jamais réutilisé) — sert à savoir qui l'a déjà vu */
  id: string;
  /** Date de mise en ligne (affichée) */
  date: string;
  title: string;
  subtitle?: string;
  /** Rôles ciblés en minuscules, null = tout le staff */
  roles: string[] | null;
  highlights: ChangelogHighlight[];
  /** Bouton d'action optionnel : event window custom et/ou lien interne */
  action?: { label: string; event?: string; href?: string };
};

/**
 * Ajoute une entrée ICI à chaque déploiement d'une nouveauté :
 * le staff concerné verra automatiquement le popup « Nouveautés » à sa
 * prochaine visite (une seule fois par personne, suivi en localStorage).
 * L'entrée la plus récente en PREMIER.
 */
export const CHANGELOG_ENTRIES: ChangelogEntry[] = [];
