import { useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/backend/types/database-types";

export type ProductRow = Database["public"]["Tables"]["product_master"]["Row"];
export type ProductInsert = Database["public"]["Tables"]["product_master"]["Insert"];
export type BlockRow = Database["public"]["Tables"]["stock_blocks"]["Row"];
export type TxnRow = Database["public"]["Tables"]["stock_transactions"]["Row"];
export type DispatchOrderRow = Database["public"]["Tables"]["dispatch_orders"]["Row"];
export type StockRow = Database["public"]["Views"]["current_stock"]["Row"];
export type StockSummaryRow = Database["public"]["Views"]["stock_summary"]["Row"];
export type WarehouseStockRow = Database["public"]["Views"]["warehouse_stock"]["Row"];
export type CsvImportArgs = Database["public"]["Functions"]["import_opening_stock"]["Args"];
export type ReconcileLocationStockArgs = Database["public"]["Functions"]["reconcile_location_stock"]["Args"];

export type InwardBatchConsumption = {
  batch_id: string;
  qty_consumed: number;
  qty_remaining: number;
  status: string;
  expected_date: string | null;
};

export type CreateInwardResult = {
  transaction: TxnRow;
  consumed_batches: InwardBatchConsumption[];
};

export type BlockWithHistory = BlockRow & {
  transactions: TxnRow[];
  events: Database["public"]["Tables"]["stock_block_events"]["Row"][];
  dispatch_order: Pick<DispatchOrderRow, "order_no" | "status" | "requested_at" | "requested_by_label"> | null;
  production_allocations?: Array<{
    qty: number;
    released_at: string | null;
    consumed_at: string | null;
    batch: { po_no: string | null; expected_date: string | null } | null;
  }>;
};

export const inventoryKeys = {
  products: ["products"] as const,
  currentStock: ["current-stock"] as const,
  stockSummary: ["stock-summary"] as const,
  warehouseStock: ["warehouse-stock"] as const,
  blocks: ["blocks"] as const,
  transactions: ["transactions"] as const,
  inwards: ["inwards"] as const,
  dispatches: ["dispatches"] as const,
  transit: ["transit"] as const,
  blockLinkedTransit: ["block-linked-transit"] as const,
  ordinaryEsteemInbound: (warehouseIds: string[]) => ["ordinary-esteem-inbound", warehouseIds] as const,
  productionBatches: ["production-batches"] as const,
  productionBatchAvailability: ["production-batch-availability"] as const,
  productionBlockAllocations: ["production-block-allocations"] as const,
  productionDispatchAllocations: ["production-dispatch-allocations"] as const,
  productionPoDispatchHistory: ["production-po-dispatch-history"] as const,
  factoryInwardReviews: ["factory-inward-reviews"] as const
};

export const INVENTORY_QUERY_TIMEOUT_MS = 15_000;
export const MAX_INVENTORY_QUERY_ROWS = 5000;

export function inventoryRequestSignal(signal: AbortSignal) {
  return AbortSignal.any([signal, AbortSignal.timeout(INVENTORY_QUERY_TIMEOUT_MS)]);
}

export async function invalidateInventoryQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.currentStock });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.stockSummary });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.warehouseStock });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.products });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.blocks });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.transactions });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.inwards });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.dispatches });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.transit });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.blockLinkedTransit });
  await queryClient.invalidateQueries({ queryKey: ["ordinary-esteem-inbound"] });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.productionBatches });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.productionBatchAvailability });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.productionBlockAllocations });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.productionDispatchAllocations });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.productionPoDispatchHistory });
}

export function requireCompleteInventoryRows<T>(data: T[] | null, label: string) {
  if ((data?.length ?? 0) > MAX_INVENTORY_QUERY_ROWS) {
    throw new Error(`${label} exceeds the display limit. Narrow the view and try again.`);
  }
  return data ?? [];
}

