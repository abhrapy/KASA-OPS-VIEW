"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import type { Database } from "@/backend/types/database-types";

export type DispatchDestinationType = Database["public"]["Tables"]["dispatch_destination_presets"]["Row"]["destination_type"];
export type DispatchDestinationPreset = Database["public"]["Tables"]["dispatch_destination_presets"]["Row"];

const queryKey = (type: DispatchDestinationType, includeAddress: boolean) => ["dispatch-destination-presets", type, includeAddress ? "with-address" : "name-city"] as const;

export function useDispatchDestinationPresetsQuery(type: DispatchDestinationType, enabled = true, includeAddress = true) {
  return useQuery({
    queryKey: queryKey(type, includeAddress),
    enabled,
    queryFn: async () => {
      const { data, error } = includeAddress
        ? await supabase.from("dispatch_destination_presets").select("*").eq("destination_type", type).eq("active", true).order("name")
        : await supabase.from("dispatch_destination_presets").select("id,destination_type,name,city,active,created_by,created_at,updated_at").eq("destination_type", type).eq("active", true).order("name");
      if (error) throw error;
      return (data ?? []) as unknown as DispatchDestinationPreset[];
    }
  });
}

export function useCreateDispatchDestinationPresetMutation(type: DispatchDestinationType) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Pick<DispatchDestinationPreset, "name" | "city" | "full_address">) => {
      const { data, error } = await supabase
        .from("dispatch_destination_presets")
        .insert({ ...input, destination_type: type })
        .select("*")
        .single();
      if (error) throw error;
      return data as DispatchDestinationPreset;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dispatch-destination-presets", type] });
    }
  });
}
