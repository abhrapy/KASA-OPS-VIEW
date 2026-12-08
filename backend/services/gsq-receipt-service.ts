export type GsqReceiptItem = {
  id: string;
  product_id: string;
  qty: number;
  received_qty: number | null;
};

export type GsqReceiptRow = {
  item_id: string;
  product_id: string;
  qty: number;
};

export type GsqTransferRoute = {
  status?: string | null;
  order_mode?: string | null;
  order_type: string | null;
  source_warehouse: string | null;
  dispatch_to_type: string | null;
  destination_warehouse_id: string | null;
  items?: Pick<GsqReceiptItem, "qty" | "received_qty">[];
};

export function initialGsqReceiptQuantities(items: Pick<GsqReceiptItem, "id">[]) {
  return Object.fromEntries(items.map((item) => [item.id, 0]));
}

export function isKasaToGsqTransfer(order: GsqTransferRoute, gsqWarehouseId: string | null | undefined) {
  return order.order_type === "TRANSFER" && order.source_warehouse === "KASA" && (
    order.dispatch_to_type === "GSQ"
    || (order.dispatch_to_type === "ESTEEM" && Boolean(gsqWarehouseId) && order.destination_warehouse_id === gsqWarehouseId)
  );
}

/** A partial receipt keeps the order in transit, so the same receipt action must remain available. */
export function canRecordGsqReceipt(order: GsqTransferRoute, gsqWarehouseId: string | null | undefined) {
  const viaGsqCustomerOrder = order.order_mode === "VIA_GSQ"
    && ((order.order_type === "TRANSFER" && order.dispatch_to_type === "ESTEEM")
      || order.order_type === "CLIENT_DISPATCH")
    && Boolean(gsqWarehouseId) && order.destination_warehouse_id === gsqWarehouseId;
  return (isKasaToGsqTransfer(order, gsqWarehouseId) || viaGsqCustomerOrder)
    && (order.status === "DISPATCHED_FROM_SOURCE" || order.status === "CHALLAN_DISPATCHED_TO_GSQ")
    && (order.items?.some((item) => item.qty > (item.received_qty ?? 0)) ?? true);
}

/** Build per-receipt actual quantities, including zero rows to record shortages. */
export function buildGsqReceiptRows(
  items: GsqReceiptItem[],
  enteredByItemId: Record<string, number>,
): GsqReceiptRow[] {
  if (!items.length) throw new Error("This GSQ transfer has no order items");
  return items.map((item) => {
    const remaining = item.qty - (item.received_qty ?? 0);
    if (!Object.hasOwn(enteredByItemId, item.id)) {
      throw new Error(`Enter the actual received quantity for ${item.product_id}`);
    }
    const actual = Number(enteredByItemId[item.id]);
    if (!Number.isInteger(actual) || actual < 0 || actual > remaining) {
      throw new Error(`Received quantity for ${item.product_id} must be a whole number between 0 and ${remaining}`);
    }
    return { item_id: item.id, product_id: item.product_id, qty: actual };
  });
}
