"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { getJwtSecret, PACKING_APP_AUDIENCE, RIDER_APP_AUDIENCE } from "@/lib/jwt-secret";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { clearFailures, isBlocked, recordFailure } from "@/lib/rate-limit";

const accountSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(30).optional(),
  phone2: z.string().trim().max(30).optional(),
  serviceLabel: z.string().trim().max(100).optional(),
  password: z.string().min(8).max(128),
  role: z.nativeEnum(Role),
});

const accountUpdateSchema = accountSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Aucune modification fournie.",
);

function optionalText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized || null;
}

// Anti force brute : par compte depuis une adresse, puis par adresse (large, car toute
// l'equipe peut partager la meme connexion internet).
const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_FAILURES_PER_ACCOUNT = 8;
const MAX_FAILURES_PER_IP = 60;

export async function loginAction(formData: FormData) {
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString();

  if (!email || !password) {
    return { success: false, error: "Email et mot de passe requis." };
  }

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip") || "local";
  const ipKey = `staff-login:${ip}`;
  const accountKey = `${ipKey}:${email.slice(0, 254)}`;
  if (isBlocked(accountKey, MAX_FAILURES_PER_ACCOUNT, LOGIN_WINDOW_MS) || isBlocked(ipKey, MAX_FAILURES_PER_IP, LOGIN_WINDOW_MS)) {
    return { success: false, error: "Trop de tentatives. Patientez 15 minutes avant de réessayer." };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    omit: { password: false },
  });

  // Un compte client (boutique ou application) n'ouvre jamais le back-office. Meme message
  // que pour un mauvais mot de passe : on ne revele pas l'existence du compte.
  if (!user || user.role === Role.CUSTOMER || !(await bcrypt.compare(password, user.password))) {
    recordFailure(accountKey, LOGIN_WINDOW_MS);
    recordFailure(ipKey, LOGIN_WINDOW_MS);
    return { success: false, error: "Identifiants incorrects." };
  }
  clearFailures(accountKey);

  const sessionData = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role.toLowerCase(),
    initials: user.initials || user.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase(),
  };

  const sessionToken = await new SignJWT(sessionData)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());

  (await cookies()).set("zc_session", sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  if (user.role.toUpperCase() === 'LIVREUR') {
    redirect("/zangochap-rider");
  } else if (user.role.toUpperCase() === 'POINT_RELAIS') {
    redirect("/zangochap-manager/boutique");
  } else if (user.role.toUpperCase() === 'COMPTABLE') {
    redirect("/zangochap-manager/accounting");
  } else {
    redirect("/zangochap-manager/dashboard");
  }
}

export async function logoutAction() {
  (await cookies()).delete("zc_session");
  redirect("/zangochap-manager");
}

async function readSessionPayload() {
  const sessionToken = (await cookies()).get("zc_session")?.value;
  if (sessionToken) return (await jwtVerify(sessionToken, getJwtSecret())).payload;
  // Applications livreur et emballage : jeton en en-tete Authorization, audience dediee obligatoire.
  const authorization = (await headers()).get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const { payload } = await jwtVerify(authorization.slice(7).trim(), getJwtSecret(), { audience: [RIDER_APP_AUDIENCE, PACKING_APP_AUDIENCE] });
  return payload;
}

export async function getSession() {
  try {
    const payload = await readSessionPayload();
    if (!payload) return null;

    const sessionId = typeof payload.id === "string" ? payload.id : "";
    const sessionEmail = typeof payload.email === "string"
      ? payload.email.trim().toLowerCase()
      : "";

    if (!sessionId && !sessionEmail) return null;

    // JWTs can outlive a database refresh. Resolve the current database user
    // so stale IDs never reach foreign-key fields in business actions.
    const userSelect = {
      id: true,
      email: true,
      name: true,
      role: true,
      initials: true,
      serviceLabel: true,
    } as const;

    let user = sessionId
      ? await prisma.user.findUnique({ where: { id: sessionId }, select: userSelect })
      : null;

    if (!user || (sessionEmail && user.email.toLowerCase() !== sessionEmail)) {
      user = sessionEmail
        ? await prisma.user.findUnique({ where: { email: sessionEmail }, select: userSelect })
        : null;
    }

    // Session du personnel uniquement : coupe aussi les jetons clients deja emis.
    if (!user || user.role === Role.CUSTOMER) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role.toLowerCase(),
      initials: user.initials || user.name
        .split(" ")
        .map((word) => word[0])
        .slice(0, 2)
        .join("")
        .toUpperCase(),
      serviceLabel: user.serviceLabel,
    };
  } catch {
    return null;
  }
}

async function ensureAdmin() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "developer")) {
    throw new Error("Action non autorisée. Droits administrateur requis.");
  }
  return session;
}

// ============ ACCOUNT MANAGEMENT ============
export async function getAccounts() {
  const session = await ensureAdmin();
  const where: Prisma.UserWhereInput = {};
  if (session.role === "admin") {
    where.role = { not: "DEVELOPER" };
  }

  return prisma.user.findMany({
    where,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      phone: true,
      phone2: true,
      serviceLabel: true,
      initials: true,
      createdAt: true,
    },
    orderBy: { name: 'asc' },
  });
}

export async function createAccount(data: {
  name: string;
  email: string;
  phone?: string;
  phone2?: string;
  serviceLabel?: string;
  password: string;
  role: string;
}) {
  const session = await ensureAdmin();

  const parsed = accountSchema.safeParse({ ...data, role: data.role.toUpperCase() });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Données de compte invalides." };
  }
  const account = parsed.data;

  if (session.role === "admin" && account.role === Role.DEVELOPER) {
    throw new Error("Action non autorisée. Les administrateurs ne peuvent pas créer de compte développeur.");
  }

  const normalizedPhone = optionalText(account.phone);
  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: account.email },
        ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
      ],
    },
    select: { email: true, phone: true },
  });
  if (existing?.email === account.email) return { success: false, error: "Email déjà utilisé." };
  if (normalizedPhone && existing?.phone === normalizedPhone) {
    return { success: false, error: "Numéro WhatsApp déjà utilisé." };
  }

  const initials = account.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const hashedPassword = await bcrypt.hash(account.password, 10);

  try {
    await prisma.user.create({
      data: {
        email: account.email,
        name: account.name,
        phone: normalizedPhone,
        phone2: optionalText(account.phone2),
        serviceLabel: optionalText(account.serviceLabel),
        password: hashedPassword,
        role: account.role,
        initials,
      },
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: "Cet email ou ce numéro est déjà utilisé." };
    }
    throw error;
  }

  revalidatePath("/zangochap-manager/admin/settings/team");
  revalidatePath("/zangochap-manager/directory");
  return { success: true };
}

export async function updateAccount(email: string, data: {
  name?: string;
  email?: string;
  phone?: string;
  phone2?: string;
  serviceLabel?: string;
  role?: string;
  password?: string;
}) {
  const session = await ensureAdmin();

  const parsed = accountUpdateSchema.safeParse({
    ...data,
    email: data.email?.trim().toLowerCase(),
    role: data.role?.toUpperCase(),
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Données de compte invalides." };
  }
  const account = parsed.data;

  if (session.role === "admin") {
    const targetUser = await prisma.user.findUnique({
      where: { email },
      select: { role: true }
    });
    if (targetUser?.role === "DEVELOPER") {
      throw new Error("Action non autorisée. Les administrateurs ne peuvent pas modifier de compte développeur.");
    }
    if (account.role === Role.DEVELOPER) {
      throw new Error("Action non autorisée. Les administrateurs ne peuvent pas attribuer le rôle développeur.");
    }
  }

  const updateData: Prisma.UserUpdateInput = {};
  if (account.name) {
    updateData.name = account.name;
    updateData.initials = account.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
  }
  if (account.email) updateData.email = account.email;
  if (account.phone !== undefined) updateData.phone = optionalText(account.phone);
  if (account.phone2 !== undefined) updateData.phone2 = optionalText(account.phone2);
  if (account.serviceLabel !== undefined) updateData.serviceLabel = optionalText(account.serviceLabel);
  if (account.role) updateData.role = account.role;
  if (account.password) {
    updateData.password = await bcrypt.hash(account.password, 10);
  }

  await prisma.user.update({
    where: { email },
    data: updateData,
  });

  revalidatePath("/zangochap-manager/admin/team");
  revalidatePath("/zangochap-manager/directory");
  return { success: true };
}

export async function deleteAccount(email: string) {
  const session = await ensureAdmin();

  if (session.role === "admin") {
    const targetUser = await prisma.user.findUnique({
      where: { email },
      select: { role: true }
    });
    if (targetUser?.role === "DEVELOPER") {
      throw new Error("Action non autorisée. Les administrateurs ne peuvent pas supprimer de compte développeur.");
    }
  }

  await prisma.user.delete({ where: { email } });
  revalidatePath("/zangochap-manager/admin/team");
  return { success: true };
}
