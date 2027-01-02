import type { NextRequest } from "next/server";

import { handle, json, preflight, rateLimit } from "@/modules/mobile-api/http";
import { listMedia, mediaUploadSchema, uploadMedia } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Galerie d'images pour les photos de variante. */
export function GET(request: NextRequest) {
  return handle(async () => json(await listMedia(request.nextUrl.searchParams.get("search") ?? "")));
}

export function POST(request: NextRequest) {
  return handle(async () => {
    rateLimit(request, "packing-media", 30, 10 * 60_000);
    return json(await uploadMedia(mediaUploadSchema.parse(await request.json())), { status: 201 });
  });
}
