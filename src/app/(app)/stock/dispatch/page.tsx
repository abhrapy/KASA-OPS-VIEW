"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/backend/services/permissions-service";

export default function Page() {
  const router = useRouter();
  const permissions = usePermissions();
  useEffect(() => {
    if (permissions.loading) return;
    if (permissions.canView("dispatch_coordinator")) router.replace("/stock/dispatch/coordinators");
    else if (permissions.canView("dispatch_warehouse")) router.replace("/stock/dispatch/warehouse");
    else if (permissions.canView("dispatch_accounts")) router.replace("/stock/dispatch/accounts");
    else if (permissions.canView("dispatch")) router.replace("/stock/dispatch/log");
  }, [permissions, router]);
  return <div className="py-8 text-sm text-muted-foreground">Opening dispatch workspace...</div>;
}
