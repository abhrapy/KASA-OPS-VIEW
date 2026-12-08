"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import type { Database } from "@/backend/types/database-types";

export type DispatchWorkflowPolicy = Database["public"]["Tables"]["dispatch_workflow_policies"]["Row"];

export const dispatchWorkflowPolicyKeys = {
  all: ["dispatch-workflow-policies"] as const
};

/** Shared with dispatch creation so a rollout change refreshes every open form. */
export const viaGsqFeatureFlagKeys = {
  enabled: ["via-gsq-enabled"] as const
};

export function useViaGsqEnabledQuery() {
  return useQuery({
    queryKey: viaGsqFeatureFlagKeys.enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_via_gsq_enabled");
      if (error) throw error;
      return Boolean(data);
    }
  });
}

export function useSetViaGsqEnabledMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data, error } = await supabase.rpc("set_via_gsq_enabled", { p_enabled: enabled });
      if (error) throw error;
      return data;
    },
    onSuccess: async (flag) => {
      queryClient.setQueryData(viaGsqFeatureFlagKeys.enabled, flag.enabled);
      await queryClient.invalidateQueries({ queryKey: viaGsqFeatureFlagKeys.enabled });
    }
  });
}

export function useDispatchWorkflowPoliciesQuery() {
  return useQuery({
    queryKey: dispatchWorkflowPolicyKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dispatch_workflow_policies")
        .select("*")
        .order("flow_name");
      if (error) throw error;
      return (data ?? []) as DispatchWorkflowPolicy[];
    }
  });
}

export function useUpdateDispatchWorkflowPolicyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (policy: Pick<DispatchWorkflowPolicy, "flow_key" | "coordinator_approval_required" | "finance_review_required" | "packing_list_required">) => {
      const { data, error } = await supabase.rpc("update_dispatch_workflow_policy", {
        p_flow_key: policy.flow_key,
        p_coordinator_approval_required: policy.coordinator_approval_required,
        p_finance_document_required: policy.finance_review_required,
        p_packing_list_required: policy.packing_list_required
      });
      if (error) throw error;
      return data as DispatchWorkflowPolicy;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: dispatchWorkflowPolicyKeys.all });
    }
  });
}
