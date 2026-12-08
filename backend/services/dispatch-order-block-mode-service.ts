import type { Database } from "@/backend/types/database-types";
import { supabase } from "@/backend/services/supabase-client-service";

export type MixedBlockModeDispatchArgs =
  Database["public"]["Functions"]["dispatch_order_from_mixed_stock_blocks_with_mode"]["Args"];

/** Create one block-backed Self Pick Up or Via GSQ order through its atomic RPC. */
export async function createMixedBlockModeDispatchOrder(payload: MixedBlockModeDispatchArgs) {
  const { data, error } = await supabase.rpc(
    "dispatch_order_from_mixed_stock_blocks_with_mode",
    payload,
  );
  if (error) throw error;
  return data;
}
