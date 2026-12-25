import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/actions";

/** Roles autorises a consulter la liste des commandes (coordonnees clients). */
export const ORDER_STAFF_ROLES = ["admin", "commercial", "packing", "stock", "collection"];

export function hasRole(user: { role: string } | null | undefined, roles: string[]) {
  const role = user?.role.toLowerCase();
  return Boolean(role) && (role === "developer" || roles.includes(role as string));
}

/**
 * Garde d'une page du back-office : le middleware verifie seulement qu'un jeton est valide,
 * pas le role. Un autre profil est renvoye vers son accueil (le tableau de bord redirige
 * livreur, comptable et point relais vers leur espace).
 */
export async function requirePageRole(roles: string[]) {
  const user = await getSession();
  if (!user || !hasRole(user, roles)) redirect("/zangochap-manager/dashboard");
  return user;
}
