import { handle, json, preflight } from "@/modules/mobile-api/http";
import { requirePacker } from "@/modules/packing-app/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

export function GET() {
  return handle(async () => {
    const packer = await requirePacker();
    return json({ id: packer.id, name: packer.name, email: packer.email, initials: packer.initials });
  });
}
