import type { NextRequest } from "next/server";

import { handle, json, preflight } from "@/modules/mobile-api/http";
import { proposeAlternative, alternativeSchema } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Article de remplacement proposé au client par le commercial. */
export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => json(await proposeAlternative((await params).id, alternativeSchema.parse(await request.json()))));
}
