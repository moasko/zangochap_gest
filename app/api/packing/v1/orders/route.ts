import type { NextRequest } from "next/server";

import { handle, json, preflight } from "@/modules/mobile-api/http";
import { listPackingOrders, listSchema } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Commandes à emballer et emballées sur une période (même file que la page web). */
export function GET(request: NextRequest) {
  return handle(async () => json(await listPackingOrders(listSchema.parse(Object.fromEntries(request.nextUrl.searchParams)))));
}
