"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";
import { useAuthSession } from "@/backend/services/auth-session-service";
import { PERMISSION_MODULES, type PermissionModule } from "@/backend/services/permission-module-service";

export const MODULES = PERMISSION_MODULES;
export type { PermissionModule } from "@/backend/services/permission-module-service";

export const MODULE_LABELS = Object.fromEntries(MODULES.map((module) => [module.key, module.label])) as Record<PermissionModule, string>;

export const ROUTE_MODULES: Readonly<Record<string, readonly PermissionModule[]>> = {
  "/products": ["product_master"],
  "/stock/production": ["production"],
  "/stock/po-planning": ["po_planning"],
  "/stock/manual-po": ["manual_po"],
  "/stock/po-cart": ["po_cart", "production"],
  "/stock/blocks": ["stock_blocking"],
  "/stock/dispatch": ["dispatch_coordinator", "dispatch_accounts", "dispatch_warehouse", "dispatch"],
  "/stock/dispatch/coordinators": ["dispatch_coordinator"],
  "/stock/dispatch/accounts": ["dispatch_accounts"],
  "/stock/dispatch/warehouse": ["dispatch_warehouse"],
  "/stock/dispatch/log": ["dispatch"],
};

export function routeModulesFor(pathname: string) {
  return Object.entries(ROUTE_MODULES)
    .filter(([route]) => pathname === route || pathname.startsWith(`${route}/`))
    .sort(([left], [right]) => right.length - left.length)[0]?.[1];
}

type AppUserRow = {
  is_admin: boolean;
  is_active: boolean;
  display_name: string | null;
};

type PermissionRow = {
  module: PermissionModule;
  can_view: boolean;
  can_edit: boolean;
};

type PermissionState = {
  isAdmin: boolean;
  isActive: boolean;
  permissions: Record<PermissionModule, { canView: boolean; canEdit: boolean }>;
};

function createEmptyPermissions() {
  return Object.fromEntries(
    MODULES.map((module) => [
      module.key,
      {
        canView: false,
        canEdit: false
      }
    ])
  ) as PermissionState["permissions"];
}

export function usePermissions() {
  const { user, loading: authLoading } = useAuthSession();
  const query = useQuery({
    queryKey: ["permissions", user?.id ?? "anonymous"] as const,
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) {
        return {
          appUser: null as AppUserRow | null,
          permissions: [] as PermissionRow[]
        };
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session?.access_token) throw new Error("Your sign-in session is not ready. Please retry.");

      const [appUserResult, permissionsResult] = await Promise.all([
        supabase.from("app_users").select("is_admin,is_active,display_name").eq("id", user.id).maybeSingle(),
        supabase.from("user_permissions").select("module,can_view,can_edit").eq("user_id", user.id)
      ]);

      if (appUserResult.error) throw appUserResult.error;
      if (permissionsResult.error) throw permissionsResult.error;
      if (!appUserResult.data) throw new Error("Your user profile could not be loaded. Please retry.");

      return {
        appUser: appUserResult.data as AppUserRow,
        permissions: (permissionsResult.data ?? []) as PermissionRow[]
      };
    }
  });

  const state = React.useMemo<PermissionState>(() => {
    const permissions = createEmptyPermissions();
    const appUser = query.data?.appUser ?? null;
    const isAdmin = Boolean(appUser?.is_admin);
    const isActive = appUser ? Boolean(appUser.is_active) : true;

    if (isAdmin) {
      for (const permissionModule of MODULES) {
        permissions[permissionModule.key] = {
          canView: true,
          canEdit: true
        };
      }
      return { isAdmin, isActive, permissions };
    }

    for (const row of query.data?.permissions ?? []) {
      permissions[row.module] = {
        canView: Boolean(row.can_view || row.can_edit),
        canEdit: Boolean(row.can_edit)
      };
    }

    return {
      isAdmin,
      isActive,
      permissions
    };
  }, [query.data]);

  return {
    loading: authLoading || query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isAdmin: state.isAdmin,
    isActive: state.isActive,
    displayName: query.data?.appUser?.display_name ?? null,
    canView: (module: PermissionModule) => state.permissions[module]?.canView ?? false,
    canEdit: (module: PermissionModule) => state.permissions[module]?.canEdit ?? false
  };
}
