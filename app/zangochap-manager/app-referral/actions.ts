"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/modules/auth/actions";
import { createMissingReferralCodes } from "@/modules/app-referral/referral.server";

/** Admin : cree le lien des commerciaux qui n'en ont pas encore. */
export async function createMissingReferralCodesAction() {
  const session = await getSession();
  const role = String(session?.role || "").toLowerCase();
  if (!session || !["admin", "developer"].includes(role)) return;
  await createMissingReferralCodes();
  revalidatePath("/zangochap-manager/app-referral");
}
