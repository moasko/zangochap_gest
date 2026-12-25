import { requirePageRole } from "@/lib/page-access";
import { getWarehouses } from "@/modules/logistics/warehouses";
import WarehouseClient from "./WarehouseClient";

export const dynamic = "force-dynamic";

export default async function WarehousesPage() {
  await requirePageRole(["admin", "stock"]);
  const warehouses = await getWarehouses();

  return <WarehouseClient initialWarehouses={warehouses} />;
}
