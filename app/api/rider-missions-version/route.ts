import { NextResponse } from "next/server";
import { getSession } from "@/modules/auth/actions";
import { riderOrdersVersion } from "@/modules/rider-app/orders";

export const dynamic = "force-dynamic";

// Interroge toutes les 10 s par l'espace livreur web : la page complete n'est rechargee
// que si cette empreinte change.
export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  try {
    return NextResponse.json({ version: await riderOrdersVersion(user) });
  } catch {
    return NextResponse.json({ error: "Missions indisponibles" }, { status: 503 });
  }
}
