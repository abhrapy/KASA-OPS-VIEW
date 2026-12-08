"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import { fetchAllInventoryPages } from "@/backend/services/inventory-pagination-service";
import { inventoryKeys as keys, invalidateInventoryQueries as invalidateInventory } from "@/backend/services/inventory-query-shared-service";
import type { BlockRow, BlockWithHistory, DispatchOrderRow, TxnRow } from "@/backend/services/inventory-query-shared-service";
import type { Database, Json } from "@/backend/types/database-types";

export function useBlocksQuery() {
  return useQuery({
    queryKey: keys.blocks,
    queryFn: async () => (await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("stock_blocks")
        .select("*, transactions:stock_transactions!stock_transactions_block_id_fkey(*), events:stock_block_events(*), dispatch_order:dispatch_orders!stock_blocks_dispatch_order_id_fkey(order_no,status,requested_at,requested_by_label), production_allocations:stock_block_production_allocations(id,qty,released_at,consumed_at,batch:production_batches(po_no,expected_date))", { count: includeExactCount ? "exact" : undefined })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(start, end))).sort((left, right) =>
          right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id)) as unknown as BlockWithHistory[]
  });
}

export function useStockBlockEventsQuery(blockIds: string[], enabled = true) {
  const normalizedBlockIds = [...new Set(blockIds)].sort();
  return useQuery({
    queryKey: [...keys.blocks, "events", normalizedBlockIds],
    enabled: enabled && normalizedBlockIds.length > 0,
    refetchOnMount: "always",
    queryFn: async () => {
      if (!normalizedBlockIds.length) return [];
      return await fetchAllInventoryPages((start, end, includeExactCount) => supabase
        .from("stock_block_events")
        .select("*", { count: includeExactCount ? "exact" : undefined })
        .in("block_id", normalizedBlockIds)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(start, end)) as Database["public"]["Tables"]["stock_block_events"]["Row"][];
    }
  });
}


export function useCreateBlockMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_block"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_block", payload);
      if (error) throw error;
      return data as BlockRow;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useCreateBlockBulkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_block_bulk_for_warehouse"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_block_bulk_for_warehouse", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useCreateProductionBlockBulkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["create_production_block_bulk"]["Args"]) => {
      const { data, error } = await supabase.rpc("create_production_block_bulk", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => { await invalidateInventory(queryClient); }
  });
}

export function useReleaseBlockMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["release_block"]["Args"]) => {
      const { data, error } = await supabase.rpc("release_block", payload);
      if (error) throw error;
      return data as BlockRow;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useReleaseBlocksBulkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["release_blocks_bulk"]["Args"]) => {
      const { data, error } = await supabase.rpc("release_blocks_bulk", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useMakeBlocksPermanentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["make_blocks_permanent"]["Args"]) => {
      const { data, error } = await supabase.rpc("make_blocks_permanent", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => { await invalidateInventory(queryClient); }
  });
}

export function useRevertBlockToTemporaryMutation() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async (payload: Database["public"]["Functions"]["revert_block_to_temporary"]["Args"]) => { const { data, error } = await supabase.rpc("revert_block_to_temporary", payload); if (error) throw error; return data; }, onSuccess: async () => { await invalidateInventory(queryClient); } });
}

export function useUpdateBlockGroupQuantitiesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["update_block_group_quantities_for_warehouse"]["Args"]) => {
      const { data, error } = await supabase.rpc("update_block_group_quantities_for_warehouse", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => { await invalidateInventory(queryClient); }
  });
}

export function useUpdateProductionBlockGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["update_production_block_group"]["Args"]) => {
      const { data, error } = await supabase.rpc("update_production_block_group", payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => { await invalidateInventory(queryClient); }
  });
}

export function useCancelManualBlocksMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["cancel_manual_blocks"]["Args"]) => {
      const { data, error } = await supabase.rpc("cancel_manual_blocks", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => { await invalidateInventory(queryClient); }
  });
}

export function useCreateDispatchOrderFromBlocksMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["edit_block_matrix_into_order"]["Args"]) => {
      const { data, error } = await supabase.rpc("edit_block_matrix_into_order", payload);
      if (error) throw error;
      return data as unknown as {
        client_order: DispatchOrderRow;
        transfer_order: DispatchOrderRow | null;
        item_links: Json;
      };
    },
    onSuccess: async () => { await invalidateInventory(queryClient); await queryClient.invalidateQueries({ queryKey: ["dispatch-orders"] }); }
  });
}

export function useUpdateBlockQuantityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["update_block_quantity"]["Args"]) => {
      const { data, error } = await supabase.rpc("update_block_quantity", payload);
      if (error) throw error;
      return data as BlockRow;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useConvertBlockToDispatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["convert_block_to_dispatch"]["Args"]) => {
      const { data, error } = await supabase.rpc("convert_block_to_dispatch", payload);
      if (error) throw error;
      return data as TxnRow;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}

export function useConvertBlocksBulkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Functions"]["convert_blocks_bulk"]["Args"]) => {
      const { data, error } = await supabase.rpc("convert_blocks_bulk", payload);
      if (error) throw error;
      return data as Json;
    },
    onSuccess: async () => {
      await invalidateInventory(queryClient);
    }
  });
}
