"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/backend/services/supabase-client-service";
import { invalidateInventoryQueries, inventoryKeys } from "@/backend/services/inventory-query-service";
import { fetchAllInventoryPages } from "@/backend/services/inventory-pagination-service";
import { compressImageForUpload } from "@/backend/services/image-compression-service";
import type { Database, Json } from "@/backend/types/database-types";

type Order = Database["public"]["Tables"]["dispatch_orders"]["Row"];
type Item = Database["public"]["Tables"]["dispatch_order_items"]["Row"];
type Document = Database["public"]["Tables"]["dispatch_order_documents"]["Row"];
type Event = Database["public"]["Tables"]["dispatch_order_events"]["Row"];
type FactoryInwardReview = Database["public"]["Tables"]["factory_inward_reviews"]["Row"];
type StockBlock = Database["public"]["Tables"]["stock_blocks"]["Row"];
export type StockBlockEvent = Database["public"]["Tables"]["stock_block_events"]["Row"];
type Product = Database["public"]["Tables"]["product_master"]["Row"];
type Issue = Database["public"]["Tables"]["dispatch_order_issues"]["Row"];
type IssueMessage = Database["public"]["Tables"]["dispatch_order_issue_messages"]["Row"];
const MAX_DISPATCH_QUERY_ROWS = 1000;

function requireCompleteRows<T>(data: T[] | null, label: string) {
  if ((data?.length ?? 0) > MAX_DISPATCH_QUERY_ROWS) {
    throw new Error(`${label} exceeds the display limit. Narrow the filters and try again.`);
  }
  return data ?? [];
}

export type DispatchOrderIssue = Issue & { order: Pick<Order, "id" | "order_no" | "partner" | "customer_name" | "requested_at" | "status">; messages: IssueMessage[] };

export type DispatchOrderWithRelations = Order & {
  items: Array<Item & { product: Product | null; item_documents?: Array<{ item_id: string; document_id: string; created_at: string }> }>;
  documents: Document[];
};

export type DispatchOrderGsqHolding = Database["public"]["Functions"]["get_dispatch_order_gsq_holdings"]["Returns"][number];
export type DispatchOrderFulfillmentLegLine = Database["public"]["Functions"]["get_dispatch_order_fulfillment_legs"]["Returns"][number];
export type DispatchOrderShipmentRow = Database["public"]["Functions"]["get_dispatch_order_shipment_rows"]["Returns"][number];
export type DispatchOrderReceiptLine = Database["public"]["Functions"]["get_dispatch_order_receipt_lines"]["Returns"][number];

export function useDispatchOrderShipmentRowsQuery(orderIds: string[]) {
  const stableOrderIds = useMemo(() => [...new Set(orderIds)].sort(), [orderIds]);
  return useQuery({
    queryKey: ["dispatch-order-shipment-rows", stableOrderIds],
    enabled: stableOrderIds.length > 0,
    queryFn: async () => {
      if (!stableOrderIds.length) return [] as DispatchOrderShipmentRow[];
      const { data, error } = await supabase.rpc("get_dispatch_order_shipment_rows", { p_order_ids: stableOrderIds });
      if (error?.code === "PGRST202" || error?.code === "42883") return [] as DispatchOrderShipmentRow[];
      if (error) throw error;
      return data ?? [];
    }
  });
}

export function useDispatchOrderFulfillmentLegsQuery(orderId: string | null) {
  return useQuery({
    queryKey: ["dispatch-order-fulfillment-legs", orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      if (!orderId) return [] as DispatchOrderFulfillmentLegLine[];
      const { data, error } = await supabase.rpc("get_dispatch_order_fulfillment_legs", { p_order_id: orderId });
      if (error) throw error;
      return data ?? [];
    }
  });
}

export function useDispatchOrderReceiptLinesQuery(orderId: string | null) {
  return useQuery({
    queryKey: ["dispatch-order-receipt-lines", orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      if (!orderId) return [] as DispatchOrderReceiptLine[];
      const { data, error } = await supabase.rpc("get_dispatch_order_receipt_lines", { p_order_id: orderId });
      if (error) throw error;
      return data ?? [];
    }
  });
}

export function useDispatchOrdersWithOpenGsqReturnsQuery(warehouseId: string | null) {
  return useQuery({
    queryKey: ["dispatch-orders-open-gsq-returns", warehouseId],
    enabled: Boolean(warehouseId),
    queryFn: async () => {
      if (!warehouseId) return [] as string[];
      const { data, error } = await supabase.rpc("get_dispatch_orders_with_open_gsq_returns", { p_warehouse_id: warehouseId });
      if (error) throw error;
      return (data ?? []).map((row) => row.order_id);
    }
  });
}

export function useSubmitViaGsqReturnReceiptMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["submit_via_gsq_return_receipt_for_review"]["Args"]) => {
      const { data, error } = await supabase.rpc("submit_via_gsq_return_receipt_for_review", payload);
      if (error) throw error;
      return data;
    },
    onSettled: async (_data, _error, payload) => {
      await invalidateOrders(queryClient, payload.p_order_id, true);
      await queryClient.invalidateQueries({ queryKey: ["factory-inward-reviews"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-fulfillment-legs", payload.p_order_id], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-receipt-lines", payload.p_order_id], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders-open-gsq-returns"], refetchType: "active" });
    }
  });
}

export function useDispatchOrderGsqHoldingsQuery(orderId: string | null) {
  return useQuery({
    queryKey: ["dispatch-order-gsq-holdings", orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      if (!orderId) return [] as DispatchOrderGsqHolding[];
      const { data, error } = await supabase.rpc("get_dispatch_order_gsq_holdings", { p_order_id: orderId });
      if (error) throw error;
      return data ?? [];
    }
  });
}

type GeneratedReceiveRefillArgs = Database["public"]["Functions"]["receive_refill_order"]["Args"];
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type OrdinaryReceiveRefillArgs = DistributiveOmit<GeneratedReceiveRefillArgs, "p_destination_warehouse_id" | "p_receipt_id">;
type LinkedReceiveRefillArgs = DistributiveOmit<GeneratedReceiveRefillArgs, "p_destination_warehouse_id" | "p_receipt_id"> & {
  p_destination_warehouse_id: string;
  p_receipt_id: string;
};
export type ReceiveRefillArgs = OrdinaryReceiveRefillArgs | LinkedReceiveRefillArgs;

export type DispatchOrderAuditSummary = Pick<Order,
  | "id"
  | "order_no"
  | "status"
  | "current_location"
  | "source_warehouse"
  | "dispatch_to_type"
  | "dispatch_by"
  | "partner"
  | "customer_name"
  | "requested_at"
  | "requested_by_label"
>;

export type DispatchOrderBlockAudit = StockBlock & { events: StockBlockEvent[] };

export const dispatchOrderKeys = {
  all: ["dispatch-orders"] as const,
  auditSearch: (filters: { search: string; placedBy: string[]; from: string; to: string }) => ["dispatch-order-audit-search", filters] as const,
  auditDetail: (orderId: string) => ["dispatch-order-audit-detail", orderId] as const,
  auditCoordinators: ["dispatch-order-audit-coordinators"] as const,
  events: (orderId: string) => ["dispatch-order-events", orderId] as const,
  receiptReviews: (orderId: string) => ["dispatch-order-receipt-reviews", orderId] as const,
  cleanup: (orderId: string) => ["dispatch-order-document-cleanup", orderId] as const,
  blocks: (orderId: string) => ["dispatch-order-blocks", orderId] as const
  ,issues: (orderId: string) => ["dispatch-order-issues", orderId] as const
  ,issueSearch: (filters: { search: string; from: string; to: string }) => ["dispatch-order-issue-search", filters] as const
};

export function useDispatchOrderAuditSearchQuery(filters: { search: string; placedBy: string[]; from: string; to: string }, enabled: boolean) {
  const collapsedSearch = filters.search.trim().replace(/\s+/g, " ").toLowerCase();
  const normalizedFilters = { ...filters, search: collapsedSearch.replace(/\s/g, "").length >= 3 ? collapsedSearch : "", placedBy: [...filters.placedBy].sort() };
  return useQuery({
    queryKey: dispatchOrderKeys.auditSearch(normalizedFilters),
    enabled,
    queryFn: async () => {
      const searchField = async (field?: "order_no" | "partner" | "customer_name") => {
        let query = supabase.from("dispatch_orders")
          .select("id, order_no, status, current_location, source_warehouse, dispatch_to_type, dispatch_by, partner, customer_name, requested_at, requested_by_label")
          .order("requested_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(MAX_DISPATCH_QUERY_ROWS + 1);
        if (normalizedFilters.search && field) query = query.ilike(field, `%${normalizedFilters.search}%`);
        if (normalizedFilters.placedBy.length) query = query.in("requested_by_label", normalizedFilters.placedBy);
        if (normalizedFilters.from) query = query.gte("requested_at", `${normalizedFilters.from}T00:00:00.000Z`);
        if (normalizedFilters.to) { const dayAfterTo = new Date(`${normalizedFilters.to}T00:00:00.000Z`); dayAfterTo.setUTCDate(dayAfterTo.getUTCDate() + 1); query = query.lt("requested_at", dayAfterTo.toISOString()); }
        const { data, error } = await query;
        if (error) throw error;
        return requireCompleteRows(data, "Dispatch order search") as DispatchOrderAuditSummary[];
      };
      if (!normalizedFilters.search) return searchField();
      const [byNumber, byPartner, byCustomer] = await Promise.all([searchField("order_no"), searchField("partner"), searchField("customer_name")]);
      return Array.from(new Map([...byNumber, ...byPartner, ...byCustomer].map((order) => [order.id, order])).values()).sort((a, b) => b.requested_at.localeCompare(a.requested_at));
    }
  });
}

export function useDispatchOrderAuditCoordinatorOptionsQuery() {
  return useQuery({
    queryKey: dispatchOrderKeys.auditCoordinators,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dispatch_orders")
        .select("requested_by_label")
        .not("requested_by_label", "is", null)
        .limit(MAX_DISPATCH_QUERY_ROWS + 1);
      if (error) throw error;
      return Array.from(new Set(requireCompleteRows(data, "Executive options").map((row) => row.requested_by_label).filter((label): label is string => Boolean(label)))).sort();
    }
  });
}

export function useDispatchOrderAuditDetailQuery(orderId: string | null) {
  return useQuery({
    queryKey: dispatchOrderKeys.auditDetail(orderId ?? "none"),
    enabled: Boolean(orderId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dispatch_orders")
        .select("*, items:dispatch_order_items(*, product:product_master(*), item_documents:dispatch_order_item_documents(*)), documents:dispatch_order_documents(*)")
        .eq("id", orderId!)
        .single();
      if (error) throw error;
      return data as unknown as DispatchOrderWithRelations;
    }
  });
}

async function invalidateOrders(queryClient: ReturnType<typeof useQueryClient>, orderId?: string, stockMoved = false) {
  // Invalidate and explicitly refetch active queues so a successful action is
  // reflected immediately in Warehouse/Coordinator/Finance tabs instead of
  // waiting for the next focus or polling cycle.
  await queryClient.invalidateQueries({ queryKey: dispatchOrderKeys.all, refetchType: "active" });
  await queryClient.invalidateQueries({ queryKey: ["dispatch-order-shipment-rows"], refetchType: "active" });
  await queryClient.invalidateQueries({ queryKey: inventoryKeys.productionPoDispatchHistory, refetchType: "active" });
  if (orderId) {
    await queryClient.invalidateQueries({ queryKey: dispatchOrderKeys.auditDetail(orderId), refetchType: "active" });
    await queryClient.invalidateQueries({ queryKey: dispatchOrderKeys.cleanup(orderId), refetchType: "active" });
    await queryClient.invalidateQueries({ queryKey: dispatchOrderKeys.events(orderId), refetchType: "active" });
    await queryClient.invalidateQueries({ queryKey: dispatchOrderKeys.receiptReviews(orderId), refetchType: "active" });
    await queryClient.invalidateQueries({ queryKey: dispatchOrderKeys.blocks(orderId), refetchType: "active" });
  }
  if (stockMoved) await invalidateInventoryQueries(queryClient);
}

export function useDispatchOrdersQuery(enabled = true) {
  return useQuery({
    queryKey: dispatchOrderKeys.all,
    enabled,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dispatch_orders")
        .select("*, items:dispatch_order_items(*, product:product_master(*), item_documents:dispatch_order_item_documents(*)), documents:dispatch_order_documents(*)")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(MAX_DISPATCH_QUERY_ROWS + 1);
      if (error) throw error;
      return requireCompleteRows(data, "Dispatch orders") as unknown as DispatchOrderWithRelations[];
    }
  });
}

export function useDispatchOrderEventsQuery(orderId: string | null) {
  return useQuery({
    queryKey: dispatchOrderKeys.events(orderId ?? "none"),
    enabled: Boolean(orderId),
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
      .from("dispatch_order_events")
      .select("*", { count: includeExactCount ? "exact" : undefined })
      .eq("order_id", orderId!)
      .order("created_at")
      .order("id")
      .range(start, end))).sort((left, right) =>
        left.created_at.localeCompare(right.created_at) || left.id.localeCompare(right.id)) as Event[]
  });
}

export function useDispatchOrderReceiptReviewsQuery(orderId: string | null) {
  return useQuery({
    queryKey: dispatchOrderKeys.receiptReviews(orderId ?? "none"),
    enabled: Boolean(orderId),
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
      .from("factory_inward_reviews")
      .select("*", { count: includeExactCount ? "exact" : undefined })
      .eq("dispatch_order_id", orderId!)
      .order("submitted_at")
      .order("id")
      .range(start, end))).sort((left, right) =>
        left.submitted_at.localeCompare(right.submitted_at) || left.id.localeCompare(right.id)) as FactoryInwardReview[]
  });
}

export function useDispatchOrderBlocksQuery(orderId: string | null) {
  return useQuery({
    queryKey: dispatchOrderKeys.blocks(orderId ?? "none"),
    enabled: Boolean(orderId),
    queryFn: async () => {
      const { data: items, error: itemError } = await supabase
        .from("dispatch_order_items")
        .select("block_id, gsq_block_id")
        .eq("order_id", orderId!);
      if (itemError) throw itemError;
      const blockIds = Array.from(new Set((items ?? []).flatMap((item) => [item.block_id, item.gsq_block_id]).filter((id): id is string => Boolean(id))));
      if (!blockIds.length) return [] as DispatchOrderBlockAudit[];
      const { data, error } = await supabase
        .from("stock_blocks")
        .select("*, events:stock_block_events(*)")
        .in("id", blockIds)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as DispatchOrderBlockAudit[];
    }
  });
}

export function useDispatchOrderIssuesQuery(orderId: string | null) {
  return useQuery({
    queryKey: dispatchOrderKeys.issues(orderId ?? "none"), enabled: Boolean(orderId),
    queryFn: async () => {
      const { data, error } = await supabase.from("dispatch_order_issues").select("*, messages:dispatch_order_issue_messages(*)").eq("order_id", orderId!).order("opened_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Array<Issue & { messages: IssueMessage[] }>;
    }
  });
}

export function useDispatchOrderIssueSearchQuery(filters: { search: string; from: string; to: string }, enabled: boolean) {
  const collapsedSearch = filters.search.trim().replace(/\s+/g, " ").toLowerCase();
  const normalized = { ...filters, search: collapsedSearch.replace(/\s/g, "").length >= 3 ? collapsedSearch : "" };
  return useQuery({
    queryKey: dispatchOrderKeys.issueSearch(normalized), enabled,
    queryFn: async () => {
      const searchRelatedField = async (field?: "order_no" | "partner" | "customer_name") => {
        let query = supabase.from("dispatch_order_issues").select("*, order:dispatch_orders!inner(id, order_no, partner, customer_name, requested_at, status), messages:dispatch_order_issue_messages(*)").order("opened_at", { ascending: false }).order("id", { ascending: false }).limit(MAX_DISPATCH_QUERY_ROWS + 1);
        if (normalized.from) query = query.gte("opened_at", `${normalized.from}T00:00:00.000Z`);
        if (normalized.to) { const end = new Date(`${normalized.to}T00:00:00.000Z`); end.setUTCDate(end.getUTCDate() + 1); query = query.lt("opened_at", end.toISOString()); }
        if (field) query = query.filter(`order.${field}`, "ilike", `%${normalized.search}%`);
        const { data, error } = await query;
        if (error) throw error;
        return requireCompleteRows(data, "Dispatch issue search") as unknown as DispatchOrderIssue[];
      };
      if (!normalized.search) return searchRelatedField();
      const [byNumber, byPartner, byCustomer] = await Promise.all([searchRelatedField("order_no"), searchRelatedField("partner"), searchRelatedField("customer_name")]);
      return Array.from(new Map([...byNumber, ...byPartner, ...byCustomer].map((issue) => [issue.id, issue])).values()).sort((a, b) => b.opened_at.localeCompare(a.opened_at));
    }
  });
}

export type DispatchReceiptIssueFilter = "OPEN" | "DISPUTED" | "RESOLVED" | "LOSS_CLOSED";
export type DispatchReceiptIssue = Database["public"]["Tables"]["dispatch_receipt_issues"]["Row"] & {
  events: Database["public"]["Tables"]["dispatch_receipt_issue_events"]["Row"][];
  order: Pick<Order, "order_no" | "partner"> | null;
  item: { product: Pick<Product, "product_name" | "color" | "size"> | null } | null;
};

export function useDispatchReceiptIssuesQuery(warehouseId: string | null, filter: DispatchReceiptIssueFilter, enabled: boolean) {
  return useQuery({
    queryKey: ["dispatch-receipt-issues", warehouseId, filter],
    enabled: enabled && Boolean(warehouseId),
    queryFn: async () => {
      let query = supabase.from("dispatch_receipt_issues").select("*, order:dispatch_orders(order_no, partner), item:dispatch_order_items(product:product_master(product_name, color, size))").eq("warehouse_id", warehouseId!).order("created_at", { ascending: false });
      if (filter === "OPEN") query = query.is("resolved_at", null).is("closed_as_loss_at", null).is("disputed_at", null);
      if (filter === "DISPUTED") query = query.not("disputed_at", "is", null).is("resolved_at", null).is("closed_as_loss_at", null);
      if (filter === "RESOLVED") query = query.not("resolved_at", "is", null);
      if (filter === "LOSS_CLOSED") query = query.not("closed_as_loss_at", "is", null);
      const { data, error } = await query;
      if (error) throw error;
      const issues = requireCompleteRows(data, "Receipt issue history");
      if (!issues.length) return [] as DispatchReceiptIssue[];
      const { data: events, error: eventsError } = await supabase.from("dispatch_receipt_issue_events").select("*").in("issue_id", issues.map((issue) => issue.id)).order("created_at");
      if (eventsError) throw eventsError;
      return issues.map((issue) => ({ ...issue, events: (events ?? []).filter((event) => event.issue_id === issue.id) })) as unknown as DispatchReceiptIssue[];
    }
  });
}

function useOrderRpc<Name extends keyof Database["public"]["Functions"]>(name: Name, stockMoved: boolean | ((variables: Database["public"]["Functions"][Name]["Args"]) => boolean) = false, onSuccess?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"][Name]["Args"]) => {
      const { data, error } = await supabase.rpc(name, payload as never);
      if (error) throw error;
      return data as Database["public"]["Functions"][Name]["Returns"];
    },
    onSuccess,
    onSettled: async (_result, _error, variables) => {
      const orderId = "p_order_id" in variables ? String(variables.p_order_id) : undefined;
      await invalidateOrders(queryClient, orderId, typeof stockMoved === "function" ? stockMoved(variables) : stockMoved);
      if (name === "dispatch_via_gsq_to_client" || name === "return_via_gsq_to_source") {
        await queryClient.invalidateQueries({ queryKey: ["dispatch-order-gsq-holdings", orderId], refetchType: "active" });
        await queryClient.invalidateQueries({ queryKey: ["dispatch-order-fulfillment-legs", orderId], refetchType: "active" });
        await queryClient.invalidateQueries({ queryKey: ["dispatch-orders-open-gsq-returns"], refetchType: "active" });
      }
      if (name === "raise_dispatch_receipt_issue_dispute" || name === "close_dispatch_receipt_issue_as_loss" || name === "reopen_dispatch_receipt_issue"
        || name === "receive_dispatch_order_at_gsq" || name === "submit_dispatch_transfer_receipt_for_review") {
        await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
      }
    }
  });
}

export function useCreateDispatchOrderMutation() { return useOrderRpc("create_dispatch_order_for_warehouse_idempotent", true); }
export function useCreateDispatchOrderWithModeMutation() { return useOrderRpc("create_dispatch_order_with_mode", true); }
export function useCreateDispatchOrderFromStockBlocksMutation() { return useOrderRpc("dispatch_order_from_stock_blocks", true); }
export function useCreateDispatchOrderFromMixedStockBlocksMutation() { return useOrderRpc("dispatch_order_from_mixed_stock_blocks", true); }
export function useCreateBlockBackedEsteemTransferMutation() { return useOrderRpc("dispatch_order_from_mixed_stock_blocks_to_esteem", true); }
export function useCancelDispatchOrderMutation() { return useOrderRpc("cancel_dispatch_order", true); }
export function useRequestDispatchInvoiceMutation() { return useOrderRpc("request_dispatch_invoice"); }
export function useRequestDispatchCoordinatorApprovalMutation() { return useOrderRpc("request_dispatch_coordinator_approval"); }
export function useRejectDispatchOrderToWarehouseMutation() { return useOrderRpc("reject_dispatch_order_to_warehouse"); }
export function useSubmitDispatchTransferReceiptReviewMutation() { return useOrderRpc("submit_dispatch_transfer_receipt_for_review"); }
export function useSubmitDispatchTransferZeroReceiptReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["submit_dispatch_transfer_zero_receipt_for_review"]["Args"]) => {
      const { data, error } = await supabase.rpc("submit_dispatch_transfer_zero_receipt_for_review", payload);
      if (error) throw error;
      return data;
    },
    onSettled: async (_result, _error, payload) => {
      await invalidateOrders(queryClient, payload.p_order_id, true);
      await queryClient.invalidateQueries({ queryKey: ["factory-inward-reviews"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
    }
  });
}
export function useSubmitDispatchShipmentReceiptMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["submit_dispatch_shipment_receipt"]["Args"]) => {
      const { data, error } = await supabase.rpc("submit_dispatch_shipment_receipt", payload);
      if (error) throw error;
      return data;
    },
    onSettled: async (_result, _error, payload) => {
      await invalidateOrders(queryClient, payload.p_order_id, true);
      await queryClient.invalidateQueries({ queryKey: ["factory-inward-reviews"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-fulfillment-legs", payload.p_order_id], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders-open-gsq-returns"], refetchType: "active" });
    }
  });
}
export function useDispatchOrderTransferFinalMutation(onSuccess?: () => void) { return useOrderRpc("dispatch_order_transfer_final", true, onSuccess); }
export function useDispatchViaGsqToClientMutation() { return useOrderRpc("dispatch_via_gsq_to_client", true); }
export function useReturnViaGsqToSourceMutation() { return useOrderRpc("return_via_gsq_to_source", true); }
export function useReportDispatchOrderShortageMutation() { return useOrderRpc("report_dispatch_order_shortage"); }
export function useResolveDispatchOrderShortageMutation() { return useOrderRpc("resolve_dispatch_order_shortage"); }
export function useRaiseDispatchReceiptIssueDisputeMutation() { return useOrderRpc("raise_dispatch_receipt_issue_dispute"); }
export function useCloseDispatchReceiptIssueAsLossMutation() { return useOrderRpc("close_dispatch_receipt_issue_as_loss"); }
export function useReopenDispatchReceiptIssueMutation() { return useOrderRpc("reopen_dispatch_receipt_issue"); }

function useIssueRpc<Name extends "create_dispatch_order_issue" | "post_dispatch_order_issue_message">(name: Name) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async (payload: Database["public"]["Functions"][Name]["Args"]) => {
    const { data, error } = await supabase.rpc(name, payload as never); if (error) throw error; return data;
  }, onSettled: async () => {
    await queryClient.invalidateQueries({ queryKey: ["dispatch-order-issues"] });
    await queryClient.invalidateQueries({ queryKey: ["dispatch-order-issue-search"] });
  } });
}
export function useCreateDispatchOrderIssueMutation() { return useIssueRpc("create_dispatch_order_issue"); }
export function usePostDispatchOrderIssueMessageMutation() { return useIssueRpc("post_dispatch_order_issue_message"); }
export function useUpdateDispatchOrderMutation() { return useOrderRpc("update_dispatch_order", (variables) => Boolean(variables.p_items)); }
export function useChangeDispatchOrderModeMutation() { return useOrderRpc("change_dispatch_order_mode"); }
export function useUpdateDispatchOrderBillingMutation() { return useOrderRpc("update_dispatch_order_billing"); }
export function useSetDispatchOrderPaymentStatusMutation() { return useOrderRpc("set_dispatch_order_payment_status"); }
export function useUpdateDispatchOrderDeliveryMutation() { return useOrderRpc("update_dispatch_order_delivery"); }
export function useReceiveRefillAtEsteemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ReceiveRefillArgs) => {
      const { data, error } = await supabase.rpc("receive_refill_order", payload as never);
      if (error) throw error;
      return data as Database["public"]["Functions"]["receive_refill_order"]["Returns"];
    },
    onSettled: async (_result, _error, variables) => {
      await invalidateOrders(queryClient, variables.p_order_id, true);
      await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
    }
  });
}
export function useSetOrderMailSentMutation() { return useOrderRpc("set_dispatch_order_mail_sent"); }
export function useSetOrderPaidMutation() { return useOrderRpc("set_dispatch_order_paid"); }
export function useUndoDispatchOrderStepMutation() { return useOrderRpc("undo_dispatch_order_step", true); }
export function useDispatchOrderDepartMutation() { return useOrderRpc("dispatch_order_depart", true); }
export function useDispatchOrderArriveMutation() { return useOrderRpc("dispatch_order_arrive", true); }
export function useReceiveDispatchOrderAtGsqMutation() { return useOrderRpc("receive_dispatch_order_at_gsq", true); }
export function useAcknowledgeDispatchOrderFlagMutation() { return useOrderRpc("acknowledge_dispatch_order_flag"); }
export function useReviewDispatchOrderCorrectionMutation() { return useOrderRpc("review_dispatch_order_correction"); }
export function useDispatchOrderFinalMutation() { return useOrderRpc("dispatch_order_final", true); }

const allowedMimeTypes = new Set([
  "application/pdf", "image/jpeg", "image/png", "text/csv", "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]);

function safeFileName(fileName: string) {
  return fileName.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "document";
}

export function useUploadOrderDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ order, docType, file, attachmentLabel, documentOwnerRole }: { order: Pick<Order, "id" | "order_no">; docType: Database["public"]["Enums"]["dispatch_doc_type"]; file: File; attachmentLabel?: string; documentOwnerRole?: "WAREHOUSE" | "FINANCE" | "COORDINATOR" }) => {
      if (!allowedMimeTypes.has(file.type)) throw new Error("This document type is not supported");
      const uploadFile = await compressImageForUpload(file);
      const path = `${order.order_no}/${docType}-${Date.now()}-${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const { error: uploadError } = await supabase.storage.from("dispatch-docs").upload(path, uploadFile, { contentType: uploadFile.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data, error } = await supabase.rpc("attach_dispatch_order_document", {
        p_order_id: order.id, p_doc_type: docType, p_storage_path: path, p_file_name: file.name, p_mime_type: uploadFile.type, p_file_size_bytes: uploadFile.size,
        p_attachment_label: attachmentLabel ?? null, p_document_owner_role: documentOwnerRole ?? null
      });
      if (error) {
        await supabase.storage.from("dispatch-docs").remove([path]);
        throw error;
      }
      return data as Document;
    },
    onSettled: async (_result, _error, variables) => { await invalidateOrders(queryClient, variables?.order.id); }
  });
}

export function useUploadStyleBillingProofMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ order, productIds, file }: { order: Pick<Order, "id" | "order_no">; productIds: string[]; file: File }) => {
      if (file.type !== "image/jpeg" && file.type !== "image/png") throw new Error("Attach a JPG or PNG screenshot");
      if (!productIds.length) throw new Error("Select at least one size for this style");
      const uploadFile = await compressImageForUpload(file);
      const path = `${order.order_no}/BILLING_PROOF-${Date.now()}-${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const { error: uploadError } = await supabase.storage.from("dispatch-docs").upload(path, uploadFile, { contentType: uploadFile.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data, error } = await supabase.rpc("attach_dispatch_order_style_billing_proof", {
        p_order_id: order.id, p_product_ids: productIds, p_storage_path: path,
        p_file_name: file.name, p_mime_type: uploadFile.type, p_file_size_bytes: uploadFile.size
      });
      if (error) {
        await supabase.storage.from("dispatch-docs").remove([path]);
        throw error;
      }
      return data as Document;
    },
    onSettled: async (_result, _error, variables) => { await invalidateOrders(queryClient, variables?.order.id); }
  });
}

export function useDeleteDispatchOrderDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (document: Document) => {
      const { error } = await supabase.rpc("delete_dispatch_order_document", { p_document_id: document.id });
      if (error) throw error;
      await cleanUpOrderDocument(document.order_id, document.storage_path);
    },
    onSettled: async (_result, _error, document) => { if (document) await invalidateOrders(queryClient, document.order_id); }
  });
}

async function cleanUpOrderDocument(orderId: string, storagePath: string) {
  const { error: storageError } = await supabase.storage.from("dispatch-docs").remove([storagePath]);
  const { error: completionError } = await supabase.rpc("complete_dispatch_order_document_cleanup_for_path", {
    p_order_id: orderId,
    p_storage_path: storagePath,
    p_error: storageError?.message ?? null
  });
  if (storageError || completionError) {
    throw new Error(`Attachment removed from the order; file cleanup is pending. ${storageError?.message ?? completionError?.message}`);
  }
}

export function usePendingOrderDocumentCleanupQuery(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: dispatchOrderKeys.cleanup(orderId),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("dispatch_order_document_cleanup")
        .select("*").eq("order_id", orderId).is("completed_at", null).order("requested_at");
      if (error) throw error;
      return data ?? [];
    }
  });
}

export function useRetryOrderDocumentCleanupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cleanup: Database["public"]["Tables"]["dispatch_order_document_cleanup"]["Row"]) => {
      await cleanUpOrderDocument(cleanup.order_id, cleanup.storage_path);
    },
    onSettled: async (_result, _error, cleanup) => {
      if (cleanup) await invalidateOrders(queryClient, cleanup.order_id);
    }
  });
}

export async function getOrderDocumentUrl(path: string) {
  const { data, error } = await supabase.storage.from("dispatch-docs").createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export type DispatchOrderItemPayload = { product_id: string; qty: number; source_po_no?: string | null };
export function orderItemsJson(items: DispatchOrderItemPayload[]): Json { return items as Json; }

export function useRequestDispatchFinanceWithoutCoordinatorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data, error } = await supabase.rpc("request_dispatch_finance_without_coordinator", {
        p_order_id: orderId
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (_data, orderId) => {
      await invalidateOrders(queryClient, orderId);
    }
  });
}

export function useSubmitDirectDispatchReceiptForReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      p_order_id: string;
      p_flow_key: "GSQ_TRANSFER_RECEIPT" | "DIRECT_REFILL_RECEIPT";
      p_receipt_id: string | null;
      p_rows: Json;
      p_receipt_payload: Json;
      p_remarks?: string | null;
    }) => {
      const { data, error } = await supabase.rpc("submit_direct_dispatch_receipt_for_review", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async (_data, payload) => {
      await queryClient.invalidateQueries({ queryKey: ["factory-inward-reviews"] });
      await invalidateOrders(queryClient, payload.p_order_id);
    }
  });
}
