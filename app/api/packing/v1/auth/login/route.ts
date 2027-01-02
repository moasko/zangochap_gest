import type { NextRequest } from "next/server";

import { handle, json, preflight, rateLimit } from "@/modules/mobile-api/http";
import { loginPacker } from "@/modules/packing-app/auth";
import { riderLoginSchema } from "@/modules/rider-app/auth";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

export function POST(request: NextRequest) {
  return handle(async () => {
    rateLimit(request, "packing-login", 10, 15 * 60_000);
    return json(await loginPacker(riderLoginSchema.parse(await request.json())));
  });
}
