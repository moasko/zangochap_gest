// T-033 : lien court d'un commercial (https://zangochap.in/app/<CODE>).
// Enregistre le clic puis envoie vers le store : Android vers Google Play avec le code
// dans « referrer » (relu par l'application), iPhone et ordinateur vers /downloads, qui
// affiche le code conseiller a saisir a l'inscription.

import { NextResponse, type NextRequest } from "next/server";
import { findReferralByCode, recordReferralClick } from "@/modules/app-referral/referral.server";
import { isBotUserAgent, platformFromUserAgent, playStoreUrl } from "@/modules/app-referral/referral";

export const dynamic = "force-dynamic";

function redirect(url: string | URL) {
  const response = NextResponse.redirect(url, 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}

// Derriere le proxy, request.url peut porter l'adresse interne du conteneur.
function publicOrigin(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return new URL(request.url).origin;
  const protocol = request.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const userAgent = request.headers.get("user-agent");
  const platform = platformFromUserAgent(userAgent);

  let referral: Awaited<ReturnType<typeof findReferralByCode>> = null;
  try {
    referral = await findReferralByCode(code);
    if (referral && !isBotUserAgent(userAgent)) {
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
      await recordReferralClick({ referralId: referral.id, platform, ip, userAgent });
    }
  } catch (error) {
    // Le client doit toujours arriver sur le store, meme si l'enregistrement echoue.
    console.error("[app-referral] clic non enregistre :", error instanceof Error ? error.message : error);
  }

  if (platform === "android") return redirect(playStoreUrl(referral?.code));
  const target = new URL("/downloads", publicOrigin(request));
  if (referral) target.searchParams.set("conseiller", referral.code);
  return redirect(target);
}
