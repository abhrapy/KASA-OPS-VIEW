import type { Database, Json } from "@/backend/types/database-types";
import type { StockSummaryRow } from "@/backend/services/product-group-service";
import type { ProductionPoDispatchHistoryRow, useProductionBlockAllocationsQuery } from "@/backend/services/inventory-query-service";
import { buildTransferReceiptHistoryEvents, transferReceiptHistoryLabel } from "@/backend/services/dispatch-receipt-history-service";
import { canonicalizeSizeLabel } from "@/backend/services/size-service";

type ProductionBatch = Database["public"]["Tables"]["production_batches"]["Row"];
type ProductionEvent = Database["public"]["Tables"]["production_purchase_order_events"]["Row"];
type HistoryCell = { ordered: number; pending: number; removed: number; received: number; dispatched: number; blocked: number; reserved: number };
type HistoryActivity = { id: string; event_type: string; event_at: string; actor: string | null; remarks: string | null; details: Json };
export type HistoryRow = {
  key: string;
  po_id: string;
  po_no: string;
  expected_date: string | null;
  product_name: string;
  sku: string;
  brand: string;
  factory: string;
  category: string | null;
  color: string | null;
  status: string;
  sizes: string[];
  cells: Record<string, HistoryCell>;
  activity: HistoryActivity[];
  closure_remark: string | null;
};

function detailsOf(event: Pick<HistoryActivity, "details">) {
  return event.details && typeof event.details === "object" && !Array.isArray(event.details)
    ? event.details as Record<string, Json>
    : {};
}

function numberOf(details: Record<string, Json>, key: string) {
  const value = details[key];
  return typeof value === "number" ? value : 0;
}

export function productionHistoryChangeSummary(details: Json) {
  const values = detailsOf({ details });
  const changes: string[] = [];
  for (const [key, label] of [["expected_date", "Expected date"], ["po_no", "PO number"], ["remarks", "Remarks"]] as const) {
    const before = values[`${key}_before`];
    const after = values[`${key}_after`];
    if (before === after) continue;
    const display = (value: Json | undefined) => value === null || value === undefined || value === "" ? "(empty)" : String(value);
    changes.push(`${label}: ${display(before)} → ${display(after)}`);
  }
  return changes.join(" · ");
}

export function buildHistoryRows(
  batches: ProductionBatch[],
  summaryRows: StockSummaryRow[],
  purchaseOrders: Database["public"]["Tables"]["production_purchase_orders"]["Row"][],
  skuLines: Database["public"]["Tables"]["production_purchase_order_skus"]["Row"][],
  events: ProductionEvent[],
  blockAllocations: NonNullable<ReturnType<typeof useProductionBlockAllocationsQuery>["data"]>,
  dispatchAllocations: ProductionPoDispatchHistoryRow[]
): HistoryRow[] {
  const products = new Map(summaryRows.map((product) => [product.product_id, product]));
  const firstSkuByPo = new Map<string, string>();
  for (const line of skuLines) {
    if (!firstSkuByPo.has(line.production_po_id)) firstSkuByPo.set(line.production_po_id, line.kasa_sku_code);
  }
  const rows: HistoryRow[] = [];

  for (const line of skuLines) {
    const purchaseOrder = purchaseOrders.find((order) => order.id === line.production_po_id);
    const skuBatches = batches.filter((batch) => batch.production_po_id === line.production_po_id && products.get(batch.product_id)?.kasa_sku_code === line.kasa_sku_code);
    const skuProducts = summaryRows.filter((product) => product.kasa_sku_code === line.kasa_sku_code
      && (!purchaseOrder?.brand || product.brand.trim().toLowerCase() === purchaseOrder.brand.trim().toLowerCase()));
    const batchIds = new Set(skuBatches.map((batch) => batch.id));
    const productIds = new Set([...skuBatches.map((batch) => batch.product_id), ...skuProducts.map((product) => product.product_id)]);
    const skuEvents = events.filter((event) => {
      if (event.production_po_id !== line.production_po_id) return false;
      const details = detailsOf(event);
      return details.kasa_sku_code === line.kasa_sku_code
        || (typeof details.batch_id === "string" && batchIds.has(details.batch_id))
        || (typeof details.product_id === "string" && productIds.has(details.product_id))
        || (Array.isArray(details.items) && details.items.some((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) return false;
          const itemDetails = item as Record<string, Json>;
          return (typeof itemDetails.product_id === "string" && productIds.has(itemDetails.product_id))
            || (typeof itemDetails.batch_id === "string" && batchIds.has(itemDetails.batch_id));
        }));
    });
    const poEvents = firstSkuByPo.get(line.production_po_id) === line.kasa_sku_code
      ? events.filter((event) => {
        if (event.production_po_id !== line.production_po_id) return false;
        const details = detailsOf(event);
        return typeof details.kasa_sku_code !== "string"
          && typeof details.batch_id !== "string"
          && typeof details.product_id !== "string"
          && !Array.isArray(details.items);
      })
      : [];
    const lineEvents = [...skuEvents, ...poEvents].filter((event) => {
      if (event.event_type !== "PRODUCTION_QUANTITY_CONSUMED") return true;
      const details = detailsOf(event);
      const batchId = details.batch_id;
      const productId = details.product_id;
      const qty = numberOf(details, "qty_moved");
      if (typeof batchId !== "string" || typeof productId !== "string" || qty <= 0) return true;

      // A factory dispatch logs both the batch quantity trigger and the linked
      // order event in the same transaction. Keep the order event as the
      // operator-facing journey row and avoid showing the trigger twice.
      return !skuEvents.some((candidate) => {
        if (candidate.event_type !== "FACTORY_DISPATCHED" || candidate.event_at !== event.event_at) return false;
        const items = detailsOf(candidate).items;
        return Array.isArray(items) && items.some((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) return false;
          const dispatchedItem = item as Record<string, Json>;
          return dispatchedItem.batch_id === batchId
            && dispatchedItem.product_id === productId
            && dispatchedItem.qty === qty;
        });
      });
    }).map((event) => {
      if (event.event_type !== "FACTORY_DISPATCHED") return event;
      const details = detailsOf(event);
      if (!Array.isArray(details.items)) return event;
      const qty = details.items.reduce<number>((sum, item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return sum;
        const dispatchedItem = item as Record<string, Json>;
        return typeof dispatchedItem.product_id === "string" && productIds.has(dispatchedItem.product_id)
          && typeof dispatchedItem.qty === "number" ? sum + dispatchedItem.qty : sum;
      }, 0);
      return qty > 0 ? { ...event, details: { ...details, qty } } : event;
    });
    const cells: Record<string, HistoryCell> = {};
    const expectedDate = skuBatches.map((batch) => batch.expected_date).filter((value): value is string => Boolean(value)).sort().at(-1)
      ?? purchaseOrder?.expected_date ?? null;

    for (const product of skuProducts) {
      const size = canonicalizeSizeLabel(product.size) || "NA";
      cells[size] ??= { ordered: 0, pending: 0, removed: 0, received: 0, dispatched: 0, blocked: 0, reserved: 0 };
    }

    for (const batch of skuBatches) {
      const product = products.get(batch.product_id);
      const size = canonicalizeSizeLabel(product?.size) || "NA";
      const cell = cells[size] ??= { ordered: 0, pending: 0, removed: 0, received: 0, dispatched: 0, blocked: 0, reserved: 0 };
      cell.pending += batch.status === "PENDING" ? batch.qty_remaining : 0;
      for (const event of skuEvents) {
        const details = detailsOf(event);
        if (details.batch_id !== batch.id && details.product_id !== batch.product_id) continue;
        if (event.event_type === "BATCH_QUANTITY_CORRECTED") {
          cell.removed += Math.max(0, numberOf(details, "qty_original_before") - numberOf(details, "qty_original_after"));
        } else if (event.event_type === "BATCH_STATUS_CHANGED" && details.status_after === "CANCELLED") {
          cell.removed += numberOf(details, "qty_remaining_before");
        }
      }
      cell.ordered += batch.qty_original;
    }

    for (const event of skuEvents) {
      if (event.event_type !== "RECEIVED_TO_WAREHOUSE") continue;
      const details = detailsOf(event);
      if (typeof details.product_id !== "string") continue;
      const product = products.get(details.product_id);
      const size = canonicalizeSizeLabel(product?.size) || "NA";
      const cell = cells[size] ??= { ordered: 0, pending: 0, removed: 0, received: 0, dispatched: 0, blocked: 0, reserved: 0 };
      cell.received += numberOf(details, "qty");
    }

    for (const event of skuEvents) {
      if (event.event_type !== "DISPATCHED_FROM_FACTORY") continue;
      const productId = detailsOf(event).product_id;
      if (typeof productId !== "string") continue;
      const product = products.get(productId);
      const size = canonicalizeSizeLabel(product?.size) || "NA";
      const cell = cells[size] ??= { ordered: 0, pending: 0, removed: 0, received: 0, dispatched: 0, blocked: 0, reserved: 0 };
      cell.dispatched += numberOf(detailsOf(event), "qty");
    }

    const allRelevantBlockAllocations = blockAllocations.allocations.filter((allocation) => allocation.po_no === purchaseOrder?.po_no && productIds.has(allocation.product_id));
    const relevantAllocations = allRelevantBlockAllocations.filter((allocation) => allocation.allocation_status === "ACTIVE");
    for (const allocation of relevantAllocations) {
      const product = products.get(allocation.product_id);
      const size = canonicalizeSizeLabel(product?.size) || "NA";
      const cell = cells[size] ??= { ordered: 0, pending: 0, removed: 0, received: 0, dispatched: 0, blocked: 0, reserved: 0 };
      cell.blocked += allocation.qty;
    }
    const relevantBlockIds = new Set(allRelevantBlockAllocations.map((allocation) => allocation.block_id));
    const blockActivity: HistoryActivity[] = blockAllocations.events
      .filter((event) => relevantBlockIds.has(event.block_id))
      .map((event) => ({
        id: event.id,
        event_type: `STOCK BLOCK · ${event.event_type.replaceAll("_", " ")}`,
        event_at: event.created_at,
        actor: event.actor_label,
        remarks: event.remarks,
        details: {
          block_id: event.block_id,
          product_id: event.product_id,
          old_qty: event.old_qty ?? 0,
          new_qty: event.new_qty ?? 0,
        },
      }));

    const relevantDispatches = dispatchAllocations.filter((allocation) => allocation.production_po_id === line.production_po_id && productIds.has(allocation.product_id));
    const dispatchActivity: HistoryActivity[] = [];
    const seenOrderEvents = new Set<string>();
    const seenReceiptReviewEvents = new Set<string>();
    const orderQuantity = new Map<string, number>();
    for (const allocation of relevantDispatches) {
      orderQuantity.set(allocation.order_id, (orderQuantity.get(allocation.order_id) ?? 0) + allocation.qty);
      const product = products.get(allocation.product_id);
      const size = canonicalizeSizeLabel(product?.size) || "NA";
      const cell = cells[size] ??= { ordered: 0, pending: 0, removed: 0, received: 0, dispatched: 0, blocked: 0, reserved: 0 };
      if (allocation.allocation_status === "RESERVED") cell.reserved += allocation.qty;
      dispatchActivity.push({ id: `${allocation.id}:reserved`, event_type: "FACTORY DISPATCH ORDER RESERVED", event_at: allocation.created_at, actor: null, remarks: allocation.order?.order_no ? `Order ${allocation.order.order_no}` : null, details: { qty: allocation.qty } });
      if (allocation.cancelled_at) dispatchActivity.push({ id: `${allocation.id}:cancelled`, event_type: "FACTORY DISPATCH RESERVATION CANCELLED", event_at: allocation.cancelled_at, actor: null, remarks: allocation.order?.order_no ? `Order ${allocation.order.order_no}` : null, details: { qty: allocation.qty } });
    }
    for (const allocation of relevantDispatches) {
      for (const event of allocation.order?.events ?? []) {
        if (seenOrderEvents.has(event.id)) continue;
        seenOrderEvents.add(event.id);
        const orderQty = orderQuantity.get(allocation.order_id) ?? allocation.qty;
        const orderLabel = allocation.order?.order_no ? `Order ${allocation.order.order_no}` : "Factory dispatch order";
        dispatchActivity.push({ id: event.id, event_type: `DISPATCH ORDER · ${event.to_status.replaceAll("_", " ")}`, event_at: event.created_at, actor: event.actor_label, remarks: event.note ? `${orderLabel} · ${event.note}` : orderLabel, details: { qty: orderQty } });
      }
      const receiptEvents = buildTransferReceiptHistoryEvents(allocation.order?.receipt_reviews ?? [], new Set([allocation.product_id]));
      for (const event of receiptEvents) {
        if (seenReceiptReviewEvents.has(event.id)) continue;
        seenReceiptReviewEvents.add(event.id);
        const orderLabel = allocation.order?.order_no ? `Order ${allocation.order.order_no}` : "Factory transfer order";
        dispatchActivity.push({
          id: event.id,
          event_type: `TRANSFER RECEIPT · ${transferReceiptHistoryLabel(event.event_type).toUpperCase()}`,
          event_at: event.event_at,
          actor: event.actor,
          remarks: [orderLabel, event.remarks].filter(Boolean).join(" · "),
          details: { qty: event.qty },
        });
      }
    }

    const product = skuBatches[0] ? products.get(skuBatches[0].product_id) : skuProducts[0];
    rows.push({
      key: `${line.production_po_id}|${line.kasa_sku_code}`,
      po_id: line.production_po_id,
      po_no: purchaseOrder?.po_no ?? skuBatches[0]?.po_no ?? "PO number not recorded",
      expected_date: expectedDate,
      product_name: product?.product_name ?? line.kasa_sku_code,
      sku: line.kasa_sku_code,
      brand: product?.brand ?? purchaseOrder?.brand ?? "-",
      factory: product?.brand ? `Factory ${product.brand}` : purchaseOrder?.brand ? `Factory ${purchaseOrder.brand}` : "Factory not mapped",
      category: product?.category ?? null,
      color: product?.color ?? null,
      status: line.status,
      sizes: Object.keys(cells),
      cells,
      activity: [...lineEvents, ...blockActivity, ...dispatchActivity].sort((left, right) => right.event_at.localeCompare(left.event_at)),
      closure_remark: line.closure_remark
    });
  }
  return rows.sort((left, right) => [left.po_no, left.product_name, left.sku].join("|").localeCompare([right.po_no, right.product_name, right.sku].join("|")));
}
