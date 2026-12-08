"use client";

import type React from "react";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell } from "@/frontend/components/layout/app-shell";
import { Button } from "@/frontend/components/ui/button";
import { supabase } from "@/backend/services/supabase-client-service";
import { useAuthSession } from "@/backend/services/auth-session-service";
import { routeModulesFor, usePermissions } from "@/backend/services/permissions-service";

export function AppSessionShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuthSession();
  const permissions = usePermissions();
  const routeModules = routeModulesFor(pathname);
  const isAdminOnlyRoute = pathname === "/users" || pathname === "/warehouses" || pathname === "/approval-management" || pathname === "/assistant/access";

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, router, user]);

  useEffect(() => {
    if (loading || permissions.loading || permissions.isError || !user) return;

    if (!permissions.isActive) {
      void supabase.auth.signOut();
      router.replace("/login");
      return;
    }

    if (isAdminOnlyRoute && !permissions.isAdmin) {
      router.replace("/dashboard");
      return;
    }

    if (routeModules && !routeModules.some((module) => permissions.canView(module))) {
      const parentModules = routeModulesFor("/stock/dispatch") ?? [];
      router.replace(pathname.startsWith("/stock/dispatch") && parentModules.some((module) => permissions.canView(module)) ? "/stock/dispatch" : "/dashboard");
    }
  }, [isAdminOnlyRoute, loading, pathname, permissions, routeModules, router, user]);

  if (loading || permissions.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Checking session...
      </div>
    );
  }

  if (permissions.isError) {
    const message = permissions.error instanceof Error ? permissions.error.message : "Unable to load your permissions.";
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md space-y-3 rounded-xl border border-border bg-card p-5 text-center shadow-sm">
          <h1 className="font-semibold text-foreground">Permissions unavailable</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
          <Button onClick={() => void permissions.refetch()}>Retry</Button>
        </div>
      </div>
    );
  }

  if (
    !user ||
    (isAdminOnlyRoute && !permissions.isAdmin) ||
    (routeModules && !routeModules.some((module) => permissions.canView(module)))
  ) return null;

  return <AppShell userEmail={user.email}>{children}</AppShell>;
}


