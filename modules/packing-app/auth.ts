// Connexion de l'application Emballage : comptes du service logistique (mêmes rôles que la page
// Emballage du back-office). Jeton porteur signé avec le secret staff, audience dédiée.
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import type { z } from "zod";

import { getJwtSecret, PACKING_APP_AUDIENCE } from "@/lib/jwt-secret";
import prisma from "@/lib/prisma";
import { isPackingRole } from "@/modules/logistics/packing/data";
import { MobileApiError } from "@/modules/mobile-api/errors";
import { phoneVariants, type riderLoginSchema } from "@/modules/rider-app/auth";

export async function loginPacker(input: z.infer<typeof riderLoginSchema>) {
  const identifier = input.identifier.trim();
  const user = await prisma.user.findFirst({
    where: identifier.includes("@") ? { email: identifier.toLowerCase() } : { phone: { in: phoneVariants(identifier) } },
    select: { id: true, email: true, name: true, role: true, initials: true, phone: true, password: true },
  });
  // Même réponse si le compte n'existe pas ou si le mot de passe est faux (pas d'énumération).
  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new MobileApiError("Identifiant ou mot de passe incorrect.", 401, "INVALID_CREDENTIALS");
  }
  if (!isPackingRole(user.role)) throw new MobileApiError("Cette application est réservée au service emballage.", 403, "NOT_A_PACKER");

  const initials = user.initials || user.name.split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase();
  const token = await new SignJWT({ id: user.id, email: user.email, name: user.name, role: user.role.toLowerCase(), initials })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(PACKING_APP_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
  return { token, packer: { id: user.id, name: user.name, email: user.email, phone: user.phone, initials } };
}
