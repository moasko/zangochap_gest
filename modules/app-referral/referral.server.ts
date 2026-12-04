// T-033 : liens de telechargement par commercial, clics, installations et statistiques.
// Module serveur uniquement (pas une Server Action) : les appelants controlent l'acces.

import { createHash, createHmac } from "crypto";
import prisma from "@/lib/prisma";
import {
  REFERRAL_OWNER_ROLES,
  codeFromInstallReferrer,
  normalizeReferralCode,
  referralCodeCandidate,
  type ReferralPlatform,
} from "./referral";

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * IP hachee avec un secret serveur (sans secret, une IPv4 se retrouverait en essayant les
 * 4 milliards de valeurs). Sert uniquement au rapprochement clic -> installation.
 */
export function ipHash(ip: string | null | undefined) {
  const value = String(ip || "").trim();
  if (!value) return null;
  const secret = process.env.JWT_SECRET || "dev-only-insecure";
  return createHmac("sha256", `zc-referral-ip:${secret}`).update(value).digest("hex");
}

/** Delai maximal entre le clic sur le lien et le premier lancement de l'application. */
export const IP_MATCH_WINDOW_MS = 2 * 60 * 60_000;

/**
 * Installation sans code transmis (iPhone, ou Android sans referrer) : on cherche les clics
 * recents de la meme IP et de la meme plateforme. On n'attribue que si un seul commercial
 * correspond : en Cote d'Ivoire, beaucoup d'abonnes mobiles partagent une IP (CGNAT), et une
 * installation non attribuee vaut mieux qu'une installation attribuee au mauvais commercial.
 */
export async function matchReferralByIp(input: { ip: string | null | undefined; platform: string; at?: Date }) {
  const hash = ipHash(input.ip);
  if (!hash) return null;
  const at = input.at ?? new Date();
  const clicks = await prisma.appReferralClick.findMany({
    where: { ipHash: hash, platform: input.platform, createdAt: { gte: new Date(at.getTime() - IP_MATCH_WINDOW_MS), lte: at } },
    select: { referralId: true },
    take: 50,
  });
  const referralIds = new Set(clicks.map((click) => click.referralId));
  if (referralIds.size !== 1) return null;
  return prisma.appReferralCode.findUnique({ where: { id: [...referralIds][0] }, select: { id: true, code: true } });
}

/** L'identifiant brut de l'appareil n'est jamais stocke. */
export function deviceHash(platform: string, deviceId: string) {
  return sha256(`zc-device:${platform}:${deviceId}`);
}

// ---------- Codes ----------

export async function findReferralByCode(value: unknown) {
  const code = normalizeReferralCode(value);
  if (!code) return null;
  return prisma.appReferralCode.findUnique({
    where: { code },
    select: { id: true, code: true, userId: true, user: { select: { name: true, role: true } } },
  });
}

/** Code du commercial, cree a la premiere demande (3 lettres du nom + chiffres). */
export async function getOrCreateReferralCode(user: { id: string; name: string }) {
  const existing = await prisma.appReferralCode.findUnique({ where: { userId: user.id } });
  if (existing) return existing;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = referralCodeCandidate(user.name, attempt < 6 ? 2 : 3);
    try {
      return await prisma.appReferralCode.create({ data: { userId: user.id, code } });
    } catch (error) {
      // Code deja pris (ou creation concurrente pour ce commercial) : on relit puis on reessaie.
      const again = await prisma.appReferralCode.findUnique({ where: { userId: user.id } });
      if (again) return again;
      if (attempt === 11) throw error;
    }
  }
  throw new Error("Impossible de creer le code.");
}

export async function createMissingReferralCodes() {
  const users = await prisma.user.findMany({
    where: { role: { in: REFERRAL_OWNER_ROLES as never[] }, appReferralCode: null },
    select: { id: true, name: true },
  });
  for (const user of users) await getOrCreateReferralCode(user);
  return users.length;
}

// ---------- Clics ----------

export async function recordReferralClick(input: {
  referralId: string;
  platform: ReferralPlatform;
  ip: string | null;
  userAgent: string | null;
}) {
  const day = new Date().toISOString().slice(0, 10);
  const visitorHash = input.ip || input.userAgent
    ? sha256(`zc-visit:${day}:${input.ip || ""}:${input.userAgent || ""}`)
    : null;
  await prisma.appReferralClick.create({
    data: { referralId: input.referralId, platform: input.platform, visitorHash, ipHash: ipHash(input.ip) },
  });
}

// ---------- Installations ----------

export type InstallInput = {
  deviceId: string;
  platform: "android" | "ios";
  appVersion?: string | null;
  installReferrer?: string | null;
  /** IP de la requete du premier lancement (rapprochement avec un clic recent). */
  ip?: string | null;
};

/**
 * Premier lancement de l'application. Une seule ligne par appareil : une reinstallation ne
 * cree rien et ne change pas le commercial deja attribue.
 */
export async function recordAppInstall(input: InstallInput) {
  const hash = deviceHash(input.platform, input.deviceId);
  const existing = await prisma.appInstall.findUnique({
    where: { deviceHash: hash },
    select: { id: true, referral: { select: { code: true } } },
  });
  if (existing) return { created: false, code: existing.referral?.code ?? null };

  const fromReferrer = await findReferralByCode(codeFromInstallReferrer(input.installReferrer));
  const fromIp = fromReferrer ? null : await matchReferralByIp({ ip: input.ip, platform: input.platform }).catch(() => null);
  const referral = fromReferrer ?? fromIp;
  try {
    await prisma.appInstall.create({
      data: {
        deviceHash: hash,
        platform: input.platform,
        appVersion: input.appVersion || null,
        referralId: referral?.id ?? null,
        source: fromReferrer ? "install_referrer" : fromIp ? "ip_match" : null,
        attributedAt: referral ? new Date() : null,
      },
    });
  } catch {
    // Deux premiers lancements simultanes : la premiere ligne gagne.
    return { created: false, code: null };
  }
  return { created: true, code: referral?.code ?? null };
}

/**
 * Compte client cree depuis l'application. Le code conseiller saisi (solution iPhone, ou
 * Android sans lien) n'attribue l'appareil que s'il n'a pas deja un commercial.
 */
export async function recordAppSignup(input: {
  customerUserId: string;
  deviceId?: string | null;
  platform?: "android" | "ios" | null;
  advisorCode?: string | null;
}) {
  const referral = input.advisorCode ? await findReferralByCode(input.advisorCode) : null;
  const now = new Date();
  const platform = input.platform || "android";
  const hash = input.deviceId ? deviceHash(platform, input.deviceId) : `account:${input.customerUserId}`;

  const install = await prisma.appInstall.findUnique({ where: { deviceHash: hash } });
  if (!install) {
    // Application d'avant le suivi, ou appareil inconnu : la ligne porte au moins le compte.
    await prisma.appInstall.create({
      data: {
        deviceHash: hash,
        platform,
        referralId: referral?.id ?? null,
        source: referral ? "advisor_code" : null,
        attributedAt: referral ? now : null,
        customerUserId: input.customerUserId,
        signedUpAt: now,
      },
    }).catch(() => undefined);
    return { code: referral?.code ?? null };
  }

  const attribute = !install.referralId && referral;
  await prisma.appInstall.update({
    where: { id: install.id },
    data: {
      ...(install.customerUserId ? {} : { customerUserId: input.customerUserId, signedUpAt: now }),
      ...(attribute ? { referralId: referral.id, source: "advisor_code", attributedAt: now } : {}),
    },
  });
  return { code: attribute ? referral.code : null };
}

// ---------- Statistiques ----------

export type ReferralStatsRow = {
  userId: string;
  name: string;
  code: string | null;
  clicks: number;
  visitors: number;
  installs: number;
  installsFromLink: number;
  installsFromIp: number;
  installsFromCode: number;
  signups: number;
  firstOrders: number;
  firstOrdersAmount: number;
};

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function dayStart(value?: string) {
  if (!value || !DAY_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function phoneVariants(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("225") && digits.length === 13 ? digits.slice(3) : digits;
  return [local, `225${local}`, `+225${local}`, `+225 ${local}`];
}

export async function loadReferralStats(filters: { from?: string; to?: string; userId?: string }) {
  const start = dayStart(filters.from);
  const end = dayStart(filters.to);
  if (end) end.setUTCDate(end.getUTCDate() + 1);
  const range = start || end ? { ...(start ? { gte: start } : {}), ...(end ? { lt: end } : {}) } : undefined;
  const inRange = (date: Date) => (!start || date >= start) && (!end || date < end);

  const users = await prisma.user.findMany({
    where: filters.userId
      ? { id: filters.userId }
      : { OR: [{ role: { in: REFERRAL_OWNER_ROLES as never[] } }, { appReferralCode: { isNot: null } }] },
    select: { id: true, name: true, appReferralCode: { select: { id: true, code: true } } },
    orderBy: { name: "asc" },
  });
  const referralIds = users.flatMap((user) => (user.appReferralCode ? [user.appReferralCode.id] : []));

  const [clicks, visitors, installs, signups, buyers, organicInstalls] = await Promise.all([
    prisma.appReferralClick.groupBy({
      by: ["referralId"],
      where: { referralId: { in: referralIds }, ...(range ? { createdAt: range } : {}) },
      _count: { _all: true },
    }),
    prisma.appReferralClick.groupBy({
      by: ["referralId", "visitorHash"],
      where: { referralId: { in: referralIds }, ...(range ? { createdAt: range } : {}) },
    }),
    prisma.appInstall.groupBy({
      by: ["referralId", "source"],
      where: { referralId: { in: referralIds }, ...(range ? { createdAt: range } : {}) },
      _count: { _all: true },
    }),
    prisma.appInstall.groupBy({
      by: ["referralId"],
      where: { referralId: { in: referralIds }, signedUpAt: range ?? { not: null } },
      _count: { _all: true },
    }),
    prisma.appInstall.findMany({
      where: { referralId: { in: referralIds }, customerUserId: { not: null } },
      select: { referralId: true, customerUserId: true, createdAt: true },
      take: 20000,
    }),
    filters.userId
      ? Promise.resolve(null)
      : prisma.appInstall.count({ where: { referralId: null, signedUpAt: null, ...(range ? { createdAt: range } : {}) } }),
  ]);

  // Premiere commande passee avec le numero du compte, apres l'installation.
  const customers = buyers.length
    ? await prisma.user.findMany({
      where: { id: { in: buyers.map((row) => row.customerUserId as string) } },
      select: { id: true, phone: true },
    })
    : [];
  const phoneOf = new Map(customers.map((customer) => [customer.id, customer.phone]));
  const firstOrders = new Map<string, { count: number; amount: number }>();
  for (const buyer of buyers) {
    const phone = phoneOf.get(buyer.customerUserId as string);
    if (!phone || !buyer.referralId) continue;
    const order = await prisma.order.findFirst({
      where: { deletedAt: null, status: { not: "CANCELLED" }, customerPhone: { in: phoneVariants(phone) }, createdAt: { gte: buyer.createdAt } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true, total: true, deliveryFee: true, discount: true },
    });
    if (!order || !inRange(order.createdAt)) continue;
    const entry = firstOrders.get(buyer.referralId) || { count: 0, amount: 0 };
    entry.count += 1;
    entry.amount += Math.max(0, order.total + Number(order.deliveryFee || 0) - Number(order.discount || 0));
    firstOrders.set(buyer.referralId, entry);
  }

  const rows: ReferralStatsRow[] = users.map((user) => {
    const id = user.appReferralCode?.id;
    const installRows = installs.filter((row) => row.referralId === id);
    const countSource = (source: string) => installRows.filter((row) => row.source === source).reduce((sum, row) => sum + row._count._all, 0);
    const total = installRows.reduce((sum, row) => sum + row._count._all, 0);
    return {
      userId: user.id,
      name: user.name.trim(),
      code: user.appReferralCode?.code ?? null,
      clicks: clicks.find((row) => row.referralId === id)?._count._all ?? 0,
      visitors: visitors.filter((row) => row.referralId === id).length,
      installs: total,
      installsFromLink: countSource("install_referrer"),
      installsFromIp: countSource("ip_match"),
      installsFromCode: countSource("advisor_code"),
      signups: signups.find((row) => row.referralId === id)?._count._all ?? 0,
      firstOrders: firstOrders.get(id ?? "")?.count ?? 0,
      firstOrdersAmount: firstOrders.get(id ?? "")?.amount ?? 0,
    };
  });

  return { rows, organicInstalls };
}
