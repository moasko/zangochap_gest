import type { NextRequest } from "next/server";

import { handle, json, preflight } from "@/modules/mobile-api/http";
import { setPackingStatus, orderStatusSchema } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Colis prêt, incomplet, indisponible, ou emballage annulé. */
export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => json(await setPackingStatus((await params).id, orderStatusSchema.parse(await request.json()))));
}
