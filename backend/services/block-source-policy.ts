import type { Database } from "@/backend/types/database-types";

type Warehouse = Database["public"]["Tables"]["warehouses"]["Row"];
type BlockSourceWarehouse = Pick<Warehouse, "id" | "name" | "active" | "is_physical" | "stock_location" | "code">;

/** Physical stock blocks use physical warehouse identities; Factory supply is blocked from pending PO batches. */
export function blockSourceWarehouses(warehouses: BlockSourceWarehouse[]) {
  return warehouses.filter((warehouse) =>
    warehouse.active
    && warehouse.is_physical
    && warehouse.stock_location !== null
    && warehouse.stock_location !== "FACTORY"
    && warehouse.stock_location !== "PRODUCTION"
    && warehouse.code !== "PRODUCTION"
  );
}
