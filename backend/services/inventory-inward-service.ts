"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import { fetchAllInventoryPages } from "@/backend/services/inventory-pagination-service";
import { inventoryKeys as keys, invalidateInventoryQueries as invalidateInventory, MAX_INVENTORY_QUERY_ROWS } from "@/backend/services/inventory-query-shared-service";
import type { CreateInwardResult, TxnRow } from "@/backend/services/inventory-query-shared-service";
import type { Database, Json } from "@/backend/types/database-types";

export function useInwardQuery() {
  return useQuery({
    queryKey: keys.inwards,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("stock_transactions")
        .select("*", { count: includeExactCount ? "exact" : undefined })
        .in("txn_type", ["INWARD", "OPENING"])
        .order("txn_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(start, end))).sort((left, right) =>
          right.txn_date.localeCompare(left.txn_date)
          || right.created_at.localeCompare(left.created_at)
          || right.id.localeCompare(left.id)) as TxnRow[]
  });
}


export function useCreateInwardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_inward"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_inward", payload);
      if (error) throw error;
      return data as Json as CreateInwardResult;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useCreateInwardBulkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_inward_bulk_for_warehouse"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_inward_bulk_for_warehouse", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useFactoryInwardReviewsQuery() {
  return useQuery({
    queryKey: keys.factoryInwardReviews,
    queryFn: async () => {
      const { data, error } = await supabase.from("factory_inward_reviews").select("*").eq("status", "PENDING").order("submitted_at", { ascending: true }).limit(MAX_INVENTORY_QUERY_ROWS);
      if (error) throw error;
      const reviews = data ?? [];
      const orderIds = [...new Set(reviews.flatMap((review) => review.dispatch_order_id ? [review.dispatch_order_id] : []))];
      if (orderIds.length === 0) return reviews.map((review) => ({ ...review, source_warehouse_id: null }));

      const { data: orders, error: ordersError } = await supabase
        .from("dispatch_orders")
        .select("id, source_warehouse_id")
        .in("id", orderIds);
      if (ordersError) throw ordersError;
      const sourceWarehouseByOrder = new Map((orders ?? []).map((order) => [order.id, order.source_warehouse_id]));
      return reviews.map((review) => ({
        ...review,
        source_warehouse_id: review.dispatch_order_id ? sourceWarehouseByOrder.get(review.dispatch_order_id) ?? null : null
      }));
    }
  });
}

export function useSubmitFactoryInwardReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["submit_factory_inward_for_review"]["Args"]) => {
      const { data, error } = await supabase.rpc("submit_factory_inward_for_review", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.factoryInwardReviews });
      await queryClient.invalidateQueries({ queryKey: keys.productionBatchAvailability });
    }
  });
}

export function useSubmitFactoryTransferReceiptReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["submit_factory_transfer_receipt_for_review"]["Args"]) => {
      const { data, error } = await supabase.rpc("submit_factory_transfer_receipt_for_review", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.factoryInwardReviews, refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders-open-gsq-returns"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-receipt-reviews"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-fulfillment-legs"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: keys.productionPoDispatchHistory, refetchType: "active" });
    }
  });
}

export function useApproveFactoryInwardReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["approve_factory_inward_review"]["Args"]) => {
      const { data, error } = await supabase.rpc("approve_factory_inward_review", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
      await queryClient.invalidateQueries({ queryKey: keys.factoryInwardReviews });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders-open-gsq-returns"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-receipt-issues"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-receipt-reviews"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-receipt-lines"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-skus"] });
      await queryClient.invalidateQueries({ queryKey: ["production-purchase-order-events"] });
      await queryClient.invalidateQueries({ queryKey: keys.productionPoDispatchHistory, refetchType: "active" });
    }
  });
}

export function useRejectFactoryInwardReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["reject_factory_inward_review"]["Args"]) => {
      const { data, error } = await supabase.rpc("reject_factory_inward_review", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.factoryInwardReviews, refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-orders"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: ["dispatch-order-receipt-reviews"], refetchType: "active" });
      await queryClient.invalidateQueries({ queryKey: keys.productionPoDispatchHistory, refetchType: "active" });
    }
  });
}
