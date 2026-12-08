import type { Database } from "@/backend/types/database-types";

type Location = Database["public"]["Enums"]["stock_location"];
type DispatchRouteTarget = Database["public"]["Enums"]["dispatch_route_target"];
type DispatchOrder = Database["public"]["Tables"]["dispatch_orders"]["Row"];
type WarehouseLabel = Pick<Database["public"]["Tables"]["warehouses"]["Row"], "id" | "name">;
export const LOCATION_LABELS: Record<Location, string> = { KASA: "Esteem", GSQ: "GSQ", BRAND: "Brand", FACTORY: "Factory", FACTORY_JJ: "Factory JJ", FACTORY_TURTLE: "Factory Turtle", FACTORY_PEPE: "Factory Pepe", PRODUCTION: "Production" };
export const locationLabel = (location: Location | string) => LOCATION_LABELS[location as Location] ?? location;
export const dispatchByLabel = (dispatchBy: Database["public"]["Enums"]["dispatch_by"] | null) => dispatchBy === "INVOICE" ? "Invoice" : dispatchBy === "CHALLAN" ? "Challan" : dispatchBy === "CLIENT_INVOICE" ? "Client Invoice" : "-";
export const dispatchToLabel = (target: DispatchRouteTarget | null) =>
  target === "GSQ" ? "GSQ" : target === "ESTEEM" ? "Esteem" : target === "SELF_PICKUP" ? "Self Pick Up" : target === "MANUAL" ? "Manual" : "-";
export function routeSummary(
  order: Pick<DispatchOrder, "source_warehouse" | "source_warehouse_id" | "destination_warehouse_id" | "current_location" | "partner" | "gsq_challan_no" | "received_gsq_at" | "dispatch_to_type" | "order_type">,
  warehouses: readonly WarehouseLabel[] = []
) {
  const warehouseName = (id: string | null) => warehouses.find((warehouse) => warehouse.id === id)?.name;
  const sourceName = warehouseName(order.source_warehouse_id) ?? locationLabel(order.source_warehouse);
  const destinationName = warehouseName(order.destination_warehouse_id) ?? order.partner ?? "Destination warehouse";
  if (order.order_type === "TRANSFER" && order.source_warehouse_id && order.destination_warehouse_id) {
    return `${sourceName} -> ${destinationName} (Warehouse Transfer)`;
  }
  const isTransfer = order.dispatch_to_type === "ESTEEM" || (order.order_type === "TRANSFER" && order.source_warehouse !== "KASA");
  if (order.source_warehouse !== "KASA" && order.source_warehouse !== "GSQ") {
    return isTransfer
      ? `${sourceName} -> ${destinationName} (Warehouse Refill)`
      : `${sourceName} -> ${order.partner}`;
  }
  if (order.source_warehouse === "GSQ") return `GSQ -> ${order.partner}`;
  const viaGsq = Boolean(order.gsq_challan_no || order.received_gsq_at);
  if (!viaGsq) return `Esteem -> ${order.partner}`;
  if (order.current_location === "GSQ") return `Esteem -> GSQ -> ${order.partner}`;
  // On the way to GSQ (or at rest at Esteem awaiting dispatch): the GSQ path is one-directional.
  return `Esteem -> GSQ`;
}
