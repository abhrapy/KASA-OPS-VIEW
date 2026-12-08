"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import { fetchAllInventoryPages } from "@/backend/services/inventory-pagination-service";
import { inventoryKeys as keys, invalidateInventoryQueries as invalidateInventory } from "@/backend/services/inventory-query-shared-service";
import type { TxnRow } from "@/backend/services/inventory-query-shared-service";
import type { Database, Json } from "@/backend/types/database-types";

export function useDispatchQuery() {
  return useQuery({
    queryKey: keys.dispatches,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("stock_transactions")
        .select("*", { count: includeExactCount ? "exact" : undefined })
        .eq("txn_type", "DISPATCH")
        .order("txn_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(start, end))).sort((left, right) =>
          right.txn_date.localeCompare(left.txn_date)
          || right.created_at.localeCompare(left.created_at)
          || right.id.localeCompare(left.id)) as TxnRow[]
  });
}

export function useInTransitQuery() {
  return useQuery({
    queryKey: keys.transit,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("stock_transactions")
        .select("*", { count: includeExactCount ? "exact" : undefined })
        .eq("txn_type", "DISPATCH")
        .eq("status", "COMPLETED")
        .not("transit_status", "is", null)
        .is("dispatch_order_id", null)
        .or("destination_location.is.null,destination_location.eq.KASA")
        .order("expected_date", { ascending: true, nullsFirst: false })
        .order("txn_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(start, end))).sort((left, right) =>
          (left.expected_date ?? "9999-12-31").localeCompare(right.expected_date ?? "9999-12-31")
          || right.txn_date.localeCompare(left.txn_date)
          || right.created_at.localeCompare(left.created_at)
          || right.id.localeCompare(left.id)) as TxnRow[]
  });
}

export function useBlockLinkedTransitQuery() {
  return useQuery({
    queryKey: keys.blockLinkedTransit,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("block_linked_in_transit_to_esteem")
        .select("*", { count: includeExactCount ? "exact" : undefined })
        .order("expected_date", { ascending: true, nullsFirst: false })
        .order("transfer_order_no")
        .order("product_id")
        .range(start, end))).sort((left, right) =>
          (left.expected_date ?? "9999-12-31").localeCompare(right.expected_date ?? "9999-12-31")
          || left.transfer_order_no.localeCompare(right.transfer_order_no)
          || left.product_id.localeCompare(right.product_id))
  });
}

export function useOrdinaryEsteemInboundQuery(warehouseIds: string[]) {
  const normalizedWarehouseIds = [...new Set(warehouseIds)].sort();
  return useQuery({
    queryKey: keys.ordinaryEsteemInbound(normalizedWarehouseIds),
    enabled: normalizedWarehouseIds.length > 0,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("ordinary_in_transit_to_esteem")
        .select("order_id, order_no, source_warehouse, source_warehouse_id, destination_warehouse_id, expected_date, product_id, qty, received_qty, item_id, source_block_qty", { count: includeExactCount ? "exact" : undefined })
        .in("destination_warehouse_id", normalizedWarehouseIds)
        .order("expected_date", { ascending: true, nullsFirst: false })
        .order("order_no")
        .order("item_id")
        .range(start, end))).sort((left, right) =>
          (left.expected_date ?? "9999-12-31").localeCompare(right.expected_date ?? "9999-12-31")
          || left.order_no.localeCompare(right.order_no)
          || left.item_id.localeCompare(right.item_id))
  });
}


export function useCreateDispatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_dispatch"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_dispatch", payload);
      if (error) throw error;
      return data as TxnRow;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useCreateDispatchBulkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_dispatch_bulk"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_dispatch_bulk", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useSetDispatchMailSentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["set_dispatch_mail_sent"]["Args"]) => {
      const { data, error } = await supabase.rpc("set_dispatch_mail_sent", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useUpdateDispatchDetailsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["update_dispatch_details"]["Args"]) => {
      const { data, error } = await supabase.rpc("update_dispatch_details", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useSetDispatchPaidMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["set_dispatch_paid"]["Args"]) => {
      const { data, error } = await supabase.rpc("set_dispatch_paid", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useCancelDispatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["cancel_dispatch"]["Args"]) => {
      const { data, error } = await supabase.rpc("cancel_dispatch", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}
