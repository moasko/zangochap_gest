import type { NextRequest } from "next/server";

import { handle, json, preflight } from "@/modules/mobile-api/http";
import { getLiveChanges, liveSchema } from "@/modules/packing-app/live";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Ce qui a changé depuis le dernier passage, et qui prépare quoi. */
export function GET(request: NextRequest) {
  return handle(async () => json(await getLiveChanges(liveSchema.parse(Object.fromEntries(request.nextUrl.searchParams)))));
}
