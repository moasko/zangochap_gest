// T-033 : premier lancement de l'application (une fois par appareil).
// L'application envoie son identifiant d'appareil et, sur Android, la chaine Install Referrer
// de Google Play, qui porte le code du commercial quand le client est venu par son lien.
// Sans code (iPhone), le serveur rapproche l'IP d'un clic recent sur un lien de commercial.

import type { NextRequest } from "next/server";
import { z } from "zod";

import { recordAppInstall } from "@/modules/app-referral/referral.server";
import { handle, json, preflight, rateLimit } from "@/modules/mobile-api/http";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

const installSchema = z.object({
  deviceId: z.string().trim().min(8).max(128),
  platform: z.enum(["android", "ios"]),
  appVersion: z.string().trim().max(30).nullish(),
  installReferrer: z.string().trim().max(500).nullish(),
});

export function POST(request: NextRequest) {
  return handle(async () => {
    rateLimit(request, "app-install", 20, 60 * 60_000);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
    const result = await recordAppInstall({ ...installSchema.parse(await request.json()), ip });
    return json({ ok: true, created: result.created, advisorCode: result.code });
  });
}
