"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import { fetchAllInventoryPages } from "@/backend/services/inventory-pagination-service";
import { inventoryKeys as keys, invalidateInventoryQueries as invalidateInventory, MAX_INVENTORY_QUERY_ROWS } from "@/backend/services/inventory-query-shared-service";
import type { CsvImportArgs, TxnRow } from "@/backend/services/inventory-query-shared-service";
import type { Database, Json } from "@/backend/types/database-types";
import type { CsvImportResult } from "@/backend/services/csv-import-service";
import type { TransferReceiptReviewHistoryRow } from "@/backend/services/dispatch-receipt-history-service";

export function useProductionBatchesQuery() {
  return useQuery({
    queryKey: keys.productionBatches,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
      .from("production_batches")
      .select("*", { count: includeExactCount ? "exact" : undefined })
      .order("id", { ascending: true })
      .range(start, end))).sort((left, right) => {
        const expectedDateOrder = (left.expected_date ?? "9999-12-31").localeCompare(right.expected_date ?? "9999-12-31");
        return expectedDateOrder || left.created_at.localeCompare(right.created_at) || left.id.localeCompare(right.id);
      })
  });
}

export function useProductionPurchaseOrdersQuery() {
  return useQuery({
    queryKey: ["production-purchase-orders"],
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
      .from("production_purchase_orders")
      .select("*", { count: includeExactCount ? "exact" : undefined })
      .order("id", { ascending: true })
      .range(start, end))).sort((left, right) => right.created_at.localeCompare(left.created_at) || left.id.localeCompare(right.id))
  });
}

export function useProductionPurchaseOrderEventsQuery() {
  return useQuery({
    queryKey: ["production-purchase-order-events"],
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
      .from("production_purchase_order_events")
      .select("*", { count: includeExactCount ? "exact" : undefined })
      .order("id", { ascending: true })
      .range(start, end))).sort((left, right) => right.event_at.localeCompare(left.event_at) || right.id.localeCompare(left.id))
  });
}

export function useProductionPurchaseOrderSkusQuery() {
  return useQuery({
    queryKey: ["production-purchase-order-skus"],
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
      .from("production_purchase_order_skus")
      .select("*", { count: includeExactCount ? "exact" : undefined })
      .order("production_po_id", { ascending: true })
      .order("kasa_sku_code", { ascending: true })
      .range(start, end))).sort((left, right) => left.kasa_sku_code.localeCompare(right.kasa_sku_code) || left.production_po_id.localeCompare(right.production_po_id))
  });
}

function useFactoryPurchaseOrderSkuMutation<T extends "close_factory_purchase_order_sku" | "cancel_factory_purchase_order_sku">(rpc: T) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"][T]["Args"]) => {
      const { data, error } = await supabase.rpc(rpc, payload as never);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-skus"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-events"] });
    }
  });
}

export function useCloseFactoryPurchaseOrderSkuMutation() {
  return useFactoryPurchaseOrderSkuMutation("close_factory_purchase_order_sku");
}

export function useCancelFactoryPurchaseOrderSkuMutation() {
  return useFactoryPurchaseOrderSkuMutation("cancel_factory_purchase_order_sku");
}

export function useReleaseFactoryPurchaseOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["release_factory_purchase_order"]["Args"]) => {
      const { data, error } = await supabase.rpc("release_factory_purchase_order", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
      await queryClient.invalidateQueries({ queryKey: keys.productionBatchAvailability });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-skus"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-events"] });
    }
  });
}

export function useCloseFactoryPurchaseOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["close_factory_purchase_order"]["Args"]) => {
      const { data, error } = await supabase.rpc("close_factory_purchase_order", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-events"] });
    }
  });
}

export function useCancelFactoryPurchaseOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["cancel_factory_purchase_order"]["Args"]) => {
      const { data, error } = await supabase.rpc("cancel_factory_purchase_order", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-events"] });
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}

export function useDispatchFactoryPurchaseOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["dispatch_factory_purchase_order"]["Args"]) => {
      const { data, error } = await supabase.rpc("dispatch_factory_purchase_order", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-events"] });
    }
  });
}

export function useProductionBatchAvailabilityQuery() {
  return useQuery({
    queryKey: keys.productionBatchAvailability,
    queryFn: async () => {
      const { data, error } = await supabase.from("production_batch_availability").select("*").order("product_id").limit(MAX_INVENTORY_QUERY_ROWS);
      if (error) throw error;
      return data ?? [];
    }
  });
}


export function useProductionBlockAllocationsQuery() {
  return useQuery({
    queryKey: keys.productionBlockAllocations,
    queryFn: async () => {
      const allocations = await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("stock_block_production_allocations_view")
        .select("*", { count: includeExactCount ? "exact" : undefined })
        .order("allocation_id", { ascending: true })
        .range(start, end));
      const consumedBlockIds = Array.from(new Set(
        allocations.filter((allocation) => allocation.allocation_status === "CONSUMED").map((allocation) => allocation.block_id)
      ));
      let dispatches: Array<Pick<TxnRow, "block_id" | "qty" | "ref_no" | "dispatched_to" | "destination_location">> = [];
      if (consumedBlockIds.length) {
        dispatches = await fetchAllInventoryPages((start, end, includeExactCount) => supabase
          .from("stock_transactions")
          .select("id, block_id, qty, ref_no, dispatched_to, destination_location", { count: includeExactCount ? "exact" : undefined })
          .in("block_id", consumedBlockIds)
          .eq("location", "PRODUCTION")
          .eq("txn_type", "DISPATCH")
          .eq("status", "COMPLETED")
          .order("id", { ascending: true })
          .range(start, end));
      }
      const blockIds = Array.from(new Set(allocations.map((allocation) => allocation.block_id)));
      let events: Database["public"]["Tables"]["stock_block_events"]["Row"][] = [];
      if (blockIds.length) {
        events = await fetchAllInventoryPages((start, end, includeExactCount) => supabase
          .from("stock_block_events")
          .select("*", { count: includeExactCount ? "exact" : undefined })
          .in("block_id", blockIds)
          .order("id", { ascending: true })
          .range(start, end));
      }
      return { allocations, dispatches, events };
    }
  });
}

export function useProductionDispatchAllocationsQuery() {
  return useQuery({
    queryKey: keys.productionDispatchAllocations,
    queryFn: async () => {
      const orderAllocations = await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("dispatch_order_production_allocations")
        .select("id, created_at, production_batch_id, qty, allocation_status, order_id", { count: includeExactCount ? "exact" : undefined })
        .in("allocation_status", ["RESERVED", "DISPATCHED"])
        .order("id", { ascending: true })
        .range(start, end));
      const orderIds = Array.from(new Set(orderAllocations.map((allocation) => allocation.order_id)));
      const movementByOrderId = new Map<string, Pick<TxnRow, "dispatch_order_id" | "ref_no" | "dispatched_to" | "destination_location">>();
      if (orderIds.length) {
        const movements = await fetchAllInventoryPages((start, end, includeExactCount) => supabase
          .from("stock_transactions")
          .select("id, dispatch_order_id, ref_no, dispatched_to, destination_location", { count: includeExactCount ? "exact" : undefined })
          .in("dispatch_order_id", orderIds)
          .eq("location", "PRODUCTION")
          .eq("txn_type", "DISPATCH")
          .eq("status", "COMPLETED")
          .order("id", { ascending: true })
          .range(start, end));
        for (const movement of movements) {
          if (movement.dispatch_order_id) movementByOrderId.set(movement.dispatch_order_id, movement);
        }
      }
      return orderAllocations.sort((left, right) => right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id)).map((allocation) => {
        const movement = movementByOrderId.get(allocation.order_id);
        return {
          order_id: allocation.order_id,
          production_batch_id: allocation.production_batch_id,
          qty: allocation.qty,
          allocation_status: allocation.allocation_status,
          orderNo: movement?.ref_no ?? null,
          destination: movement?.dispatched_to ?? movement?.destination_location ?? "Factory dispatch order"
        };
      });
    }
  });
}

export type ProductionPoDispatchHistoryRow = {
  id: string;
  order_id: string;
  production_po_id: string;
  production_batch_id: string;
  product_id: string;
  qty: number;
  allocation_status: "RESERVED" | "DISPATCHED" | "CANCELLED";
  created_at: string;
  dispatched_at: string | null;
  cancelled_at: string | null;
  order: {
    order_no: string;
    events: Array<{ id: string; to_status: string; actor_label: string; note: string | null; created_at: string }> | null;
    receipt_reviews: TransferReceiptReviewHistoryRow[] | null;
  } | null;
};

export function useProductionPoDispatchHistoryQuery() {
  return useQuery({
    queryKey: keys.productionPoDispatchHistory,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("dispatch_order_production_allocations")
        .select("id,order_id,production_po_id,production_batch_id,product_id,qty,allocation_status,created_at,dispatched_at,cancelled_at,order:dispatch_orders!inner(order_no,events:dispatch_order_events(id,to_status,actor_label,note,created_at),receipt_reviews:factory_inward_reviews!factory_inward_reviews_dispatch_order_id_fkey(id,status,rows,submitted_by,submitted_at,approved_by,approved_at,rejected_by,rejected_at,remarks,rejection_remarks))", { count: includeExactCount ? "exact" : undefined })
        .order("id", { ascending: true })
        .range(start, end)))
      .sort((left, right) => right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id)) as unknown as ProductionPoDispatchHistoryRow[]
  });
}


export function useImportProductionBatchesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CsvImportArgs) => {
      const { data, error } = await supabase.rpc("import_production_batches", payload);
      if (error) throw error;
      return data as Json as CsvImportResult;
    },
    onSuccess: async (data, variables) => {
      if (!variables.p_validate_only && data.success && data.inserted > 0) {
        await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
        await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
      }
    }
  });
}

export function useCreateProductionBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      p_product_id: string;
      p_qty_original: number;
      p_expected_date?: string | null;
      p_po_no?: string | null;
      p_created_by?: string | null;
      p_remarks?: string | null;
    }) => {
      const { data, error } = await supabase.rpc("create_production_batches", {
        p_rows: [
          {
            product_id: payload.p_product_id,
            qty_original: payload.p_qty_original,
            qty_remaining: payload.p_qty_original,
            expected_date: payload.p_expected_date ?? null,
            po_no: payload.p_po_no ?? null,
            created_by: payload.p_created_by ?? null,
            remarks: payload.p_remarks ?? null,
            status: "PENDING"
          }
        ],
        p_created_by: payload.p_created_by ?? null
      });
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}

export function useCreateProductionBatchesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: Array<{
        product_id: string;
        qty_original: number;
        qty_remaining?: number;
        expected_date?: string | null;
        po_no?: string | null;
        created_by?: string | null;
        remarks?: string | null;
        status?: Database["public"]["Tables"]["production_batches"]["Row"]["status"];
      }>
    ) => {
      const { data, error } = await supabase.rpc("create_production_batches", {
        p_rows: payload,
        p_created_by: payload[0]?.created_by ?? null
      });
      if (error) throw error;
      if (!data || typeof data !== "object") {
        throw new Error("create_production_batches returned no result; apply the PO Planning create-batches migration and reload PostgREST");
      }
      return data as Json;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}

export function useUpdateProductionBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: string; expected_date?: string | null; po_no?: string | null; remarks?: string | null }) => {
      const { data, error } = await supabase.rpc("update_production_group", {
        p_batch_ids: [payload.id],
        p_expected_date: payload.expected_date ?? null,
        p_po_no: payload.po_no ?? null,
        p_remarks: payload.remarks ?? null,
        p_qty_rows: [],
        p_updated_by: ""
      });
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}

export function useUpdateProductionBatchesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { ids: string[]; expected_date?: string | null; po_no?: string | null; remarks?: string | null }) => {
      const { data, error } = await supabase.rpc("update_production_group", {
        p_batch_ids: payload.ids,
        p_expected_date: payload.expected_date ?? null,
        p_po_no: payload.po_no ?? null,
        p_remarks: payload.remarks ?? null,
        p_qty_rows: [],
        p_updated_by: ""
      });
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}

export function useUpdateProductionGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["update_production_group"]["Args"]) => {
      const { data, error } = await supabase.rpc("update_production_group", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}


export function useCancelProductionBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: string; cancelled_by: string; remarks?: string | null }) => {
      const { data, error } = await supabase.rpc("cancel_production_batches", {
        p_batch_ids: [payload.id],
        p_cancelled_by: payload.cancelled_by,
        p_remarks: payload.remarks ?? null
      });
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}

export function useCancelProductionBatchesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { ids: string[]; cancelled_by: string; remarks?: string | null }) => {
      const { data, error } = await supabase.rpc("cancel_production_batches", {
        p_batch_ids: payload.ids,
        p_cancelled_by: payload.cancelled_by,
        p_remarks: payload.remarks ?? null
      });
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.productionBatches });
      await queryClient.invalidateQueries({ queryKey: keys.stockSummary });
    }
  });
}
