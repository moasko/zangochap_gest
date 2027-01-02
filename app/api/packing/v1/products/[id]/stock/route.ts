import type { NextRequest } from "next/server";

import { handle, json, preflight } from "@/modules/mobile-api/http";
import { getProductStock, productStockSchema, updateProductStock } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

type Context = { params: Promise<{ id: string }> };

/** Stock de toutes les variantes d'un produit. */
export function GET(_request: NextRequest, { params }: Context) {
  return handle(async () => json(await getProductStock((await params).id)));
}

/** Quantités, emplacements, photos de variante et seuil d'alerte. */
export function POST(request: NextRequest, { params }: Context) {
  return handle(async () => json(await updateProductStock((await params).id, productStockSchema.parse(await request.json()))));
}
