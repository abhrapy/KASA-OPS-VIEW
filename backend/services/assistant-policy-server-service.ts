import "server-only";

import type { AdminClient } from "@/backend/services/supabase-admin-service";

export const ASSISTANT_ROLES = [
  "admin",
  "manager",
  "assistant_manager",
  "senior_executive",
  "executive",
  "non_employee"
] as const;

export type AssistantRole = (typeof ASSISTANT_ROLES)[number];

export const ASSISTANT_PRICE_FIELDS = [
  "can_view_mrp",
  "can_view_factory_to_brand_price",
  "can_view_brand_to_kasa_price",
  "can_view_db_price",
  "can_view_db_to_reseller_price"
] as const;

type AssistantRolePolicy = {
  role_key: AssistantRole;
  all_warehouses: boolean;
  allowed_warehouse_ids: string[];
  can_view_pending_production: boolean;
  can_view_mrp: boolean;
  can_view_factory_to_brand_price: boolean;
  can_view_brand_to_kasa_price: boolean;
  can_view_db_price: boolean;
  can_view_db_to_reseller_price: boolean;
};

type AssistantUserPolicy = {
  user_id: string;
  role_key: AssistantRole;
  all_warehouses: boolean | null;
  allowed_warehouse_ids: string[] | null;
  can_view_pending_production: boolean | null;
  can_view_mrp: boolean | null;
  can_view_factory_to_brand_price: boolean | null;
  can_view_brand_to_kasa_price: boolean | null;
  can_view_db_price: boolean | null;
  can_view_db_to_reseller_price: boolean | null;
};

export type AssistantVisibleWarehouse = {
  id: string;
  name: string;
  code: string;
  stockLocation: string | null;
  isPhysical: boolean;
};

export type AssistantAccess = {
  role: AssistantRole;
  allWarehouses: boolean;
  allowedWarehouseIds: string[];
  warehouses: AssistantVisibleWarehouse[];
  canViewPendingProduction: boolean;
  canViewMrp: boolean;
  canViewFactoryToBrandPrice: boolean;
  canViewBrandToKasaPrice: boolean;
  canViewDbPrice: boolean;
  canViewDbToResellerPrice: boolean;
};

function effective<T>(override: T | null | undefined, roleDefault: T): T {
  return override === null || override === undefined ? roleDefault : override;
}

export async function resolveAssistantAccess(
  client: AdminClient,
  userId: string
): Promise<AssistantAccess | null> {
  const { data: userPolicy, error: userPolicyError } = await client
    .from("assistant_user_policies")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (userPolicyError) throw userPolicyError;
  if (!userPolicy) return null;

  const { data: rolePolicy, error: rolePolicyError } = await client
    .from("assistant_role_policies")
    .select("*")
    .eq("role_key", userPolicy.role_key)
    .maybeSingle();

  if (rolePolicyError) throw rolePolicyError;
  if (!rolePolicy) return null;

  const policy = rolePolicy as AssistantRolePolicy;
  const overrides = userPolicy as AssistantUserPolicy;
  const allWarehouses = effective(overrides.all_warehouses, policy.all_warehouses);
  const allowedWarehouseIds = allWarehouses
    ? []
    : effective(overrides.allowed_warehouse_ids, policy.allowed_warehouse_ids);

  let warehouseQuery = client
    .from("warehouses")
    .select("id,name,code,stock_location,is_physical")
    .eq("active", true)
    .order("sort_order", { ascending: true });

  if (!allWarehouses) {
    if (allowedWarehouseIds.length === 0) {
      return {
        role: userPolicy.role_key,
        allWarehouses: false,
        allowedWarehouseIds: [],
        warehouses: [],
        canViewPendingProduction: effective(overrides.can_view_pending_production, policy.can_view_pending_production),
        canViewMrp: effective(overrides.can_view_mrp, policy.can_view_mrp),
        canViewFactoryToBrandPrice: effective(overrides.can_view_factory_to_brand_price, policy.can_view_factory_to_brand_price),
        canViewBrandToKasaPrice: effective(overrides.can_view_brand_to_kasa_price, policy.can_view_brand_to_kasa_price),
        canViewDbPrice: effective(overrides.can_view_db_price, policy.can_view_db_price),
        canViewDbToResellerPrice: effective(overrides.can_view_db_to_reseller_price, policy.can_view_db_to_reseller_price)
      };
    }
    warehouseQuery = warehouseQuery.in("id", allowedWarehouseIds);
  }

  const { data: warehouses, error: warehouseError } = await warehouseQuery;
  if (warehouseError) throw warehouseError;

  const visibleWarehouses = (warehouses ?? []).map((warehouse) => ({
    id: warehouse.id,
    name: warehouse.name,
    code: warehouse.code,
    stockLocation: warehouse.stock_location,
    isPhysical: warehouse.is_physical
  }));

  return {
    role: userPolicy.role_key,
    allWarehouses,
    allowedWarehouseIds: visibleWarehouses.map((warehouse) => warehouse.id),
    warehouses: visibleWarehouses,
    canViewPendingProduction: effective(overrides.can_view_pending_production, policy.can_view_pending_production),
    canViewMrp: effective(overrides.can_view_mrp, policy.can_view_mrp),
    canViewFactoryToBrandPrice: effective(overrides.can_view_factory_to_brand_price, policy.can_view_factory_to_brand_price),
    canViewBrandToKasaPrice: effective(overrides.can_view_brand_to_kasa_price, policy.can_view_brand_to_kasa_price),
    canViewDbPrice: effective(overrides.can_view_db_price, policy.can_view_db_price),
    canViewDbToResellerPrice: effective(overrides.can_view_db_to_reseller_price, policy.can_view_db_to_reseller_price)
  };
}
