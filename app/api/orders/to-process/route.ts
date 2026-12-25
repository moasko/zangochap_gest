import { NextResponse } from "next/server";
import { hasRole, ORDER_STAFF_ROLES } from "@/lib/page-access";
import { getSession } from "@/modules/auth/actions";
import { getToProcessOrders } from "@/modules/orders/actions/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    if (!hasRole(user, ORDER_STAFF_ROLES)) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });

    const orders = await getToProcessOrders(user);
    return NextResponse.json({ orders: JSON.parse(JSON.stringify(orders)) });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur de chargement" }, { status: 500 });
  }
}
