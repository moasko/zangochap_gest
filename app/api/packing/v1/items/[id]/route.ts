import type { NextRequest } from "next/server";

import { handle, json, preflight } from "@/modules/mobile-api/http";
import { setItemPacking, itemSchema } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Article emballé, pas emballé ou remis en attente. */
export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => json(await setItemPacking((await params).id, itemSchema.parse(await request.json()))));
}
