"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Factory,
  Home,
  LogOut,
  Package,
  ReceiptText,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserCircle2,
  Warehouse
} from "lucide-react";
import { supabase } from "@/backend/services/supabase-client-service";
import { cn } from "@/backend/services/classname-service";
import { usePermissions, type PermissionModule } from "@/backend/services/permissions-service";
import { ThemeToggle } from "@/frontend/components/layout/theme-toggle";
import { NotificationBell } from "@/frontend/features/notifications/notification-bell";
import { NotificationDismissalProvider } from "@/frontend/features/notifications/notification-dismissal-context";

type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  built: boolean;
  modules?: readonly PermissionModule[];
  adminOnly?: boolean;
};

const navGroups: Array<{
  label: string;
  items: NavItem[];
}> = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", description: "See stock, production, and dispatch activity at a glance.", icon: Home, built: true },
      { href: "/assistant", label: "Stock Assistant", description: "Ask read only questions about stock, prices, and production.", icon: Sparkles, built: true }
    ]
  },
  {
    label: "Product Management",
    items: [{ href: "/products", label: "Product Master", description: "Manage products, SKUs, sizes, and pricing.", icon: Package, built: true, modules: ["product_master"] }]
  },
  {
    label: "Inventory",
    items: [
      { href: "/stock", label: "Live Stock", description: "Review on-hand and available quantities across warehouses.", icon: Boxes, built: true },
      { href: "/stock/po-planning", label: "PO Planning", description: "Review stock coverage and prepare suggested purchase quantities.", icon: ClipboardCheck, built: true, modules: ["po_planning"] },
      { href: "/stock/manual-po", label: "Manual PO", description: "Enter factory order quantities directly by product and size.", icon: ClipboardList, built: true, modules: ["manual_po"] },
      { href: "/stock/po-cart", label: "PO Cart", description: "Select products, prepare PO drafts, preview slips, and confirm them for Production.", icon: ClipboardCheck, built: true, modules: ["po_cart", "production"] },
      { href: "/stock/production", label: "Production", description: "Track confirmed factory POs and pending production quantities.", icon: Factory, built: true, modules: ["production"] },
      { href: "/stock/blocks", label: "Stock Blocking", description: "Reserve stock for orders and review blocked quantities.", icon: ShieldAlert, built: true, modules: ["stock_blocking"] }
    ]
  },
  {
    label: "Dispatch",
    items: [
      { href: "/stock/dispatch/coordinators", label: "Dispatch", description: "Create customer orders and coordinate their dispatch workflow.", icon: Truck, built: true, modules: ["dispatch_coordinator"] },
      { href: "/stock/dispatch/warehouse", label: "Warehouse", description: "Review, pack, and dispatch orders; receive incoming transfers.", icon: Warehouse, built: true, modules: ["dispatch_warehouse"] },
      { href: "/stock/dispatch/accounts", label: "Finance", description: "Review dispatch documents and manage finance approval.", icon: ReceiptText, built: true, modules: ["dispatch_accounts"] },
      { href: "/stock/dispatch/log", label: "Dispatch Log", description: "Search dispatch history and review completed orders.", icon: ClipboardList, built: true, modules: ["dispatch"] }
    ]
  },
  {
    label: "Reports",
    items: [{ href: "#", label: "Reports", description: "Reporting pages are not available yet.", icon: BarChart3, built: false, modules: ["reports"] }]
  },
  {
    label: "Administration",
    items: [
      { href: "/users", label: "Users", description: "Manage user accounts and module access.", icon: ShieldAlert, built: true, adminOnly: true },
      { href: "/assistant/access", label: "Assistant Access", description: "Set assistant role defaults and user-specific visibility.", icon: Sparkles, built: true, adminOnly: true },
      { href: "/warehouses", label: "Warehouse Management", description: "Manage warehouse locations and settings.", icon: Building2, built: true, adminOnly: true },
      { href: "/approval-management", label: "Approval Management", description: "Configure approval requirements for operational workflows.", icon: ShieldCheck, built: true, adminOnly: true }
    ]
  }
];

function SidebarItem({
  href,
  label,
  description,
  icon: Icon,
  active,
  disabled
}: {
  href: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  disabled?: boolean;
}) {
  const base = "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors";
  const enabled = active ? "bg-accent text-accent-foreground ring-1 ring-primary/40" : "text-muted-foreground hover:bg-muted hover:text-foreground";
  const disabledCls = "cursor-not-allowed text-subtle";
  const content = (
    <>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </>
  );

  if (disabled) {
    return <span className={cn(base, disabledCls)} title={description}>{content}</span>;
  }

  return (
    <Link className={cn(base, enabled)} href={href as never} title={description}>
      {content}
    </Link>
  );
}

function MobileNav({ groups }: { groups: Array<{ label: string; items: NavItem[] }> }) {
 const pathname = usePathname();
 const items = groups.flatMap((group) => group.items).filter((item) => item.built && item.href !== "#");

 return (
   <nav aria-label="Primary navigation" className="flex gap-1 overflow-x-auto border-b border-border bg-card px-3 py-2 md:hidden">
     {items.map((item) => {
       const Icon = item.icon;
       const active = pathname === item.href || (item.href !== "/stock" && pathname.startsWith(`${item.href}/`));
       return (
         <Link
           key={item.href}
           href={item.href as never}
           title={item.description}
           className={cn(
             "inline-flex shrink-0 items-center gap-2 rounded-control px-3 py-2 text-xs font-medium transition-colors duration-200",
             active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
           )}
         >
           <Icon className="h-3.5 w-3.5" />
           {item.label}
         </Link>
       );
     })}
   </nav>
 );
}

export function AppShell({
  children,
  userEmail
}: {
  children: React.ReactNode;
  userEmail?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const permissions = usePermissions();
  const isSidebarActive = (href: string) => {
    if (href === "/stock") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const visibleGroups = React.useMemo(
    () =>
      navGroups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => {
            if (item.adminOnly && !permissions.isAdmin) return false;
            if (item.modules && !item.modules.some((module) => permissions.canView(module))) return false;
            return true;
          })
        }))
        .filter((group) => group.items.length > 0),
    [permissions]
  );

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <NotificationDismissalProvider>
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main-content" className="sr-only z-[100] rounded-control bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
      <div className="flex w-full items-start">
        <aside className="hidden h-screen w-[var(--sidebar-width)] shrink-0 overflow-y-auto border-r border-border bg-card/90 px-4 py-5 backdrop-blur md:sticky md:top-0 md:block">
          <div className="mb-6 px-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card shadow-soft ring-1 ring-border dark:bg-[#F7F8FA]">
                <Image
                  src="/kasa_logo.png"
                  alt="KASA"
                  width={30}
                  height={30}
                  className="h-[30px] w-[30px] object-contain"
                />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">KASA Ops</div>
                <div className="mt-1 text-lg font-semibold text-foreground">Multi-location Control</div>
              </div>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">Stock, production, and dispatch</div>
          </div>
          <nav className="space-y-5">
            {visibleGroups.map((group) => (
              <div key={group.label}>
                <div className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-subtle">
                  {group.label}
                </div>
                <div className="space-y-1">
                  {group.items.map((item) => (
                    <SidebarItem
                      key={item.label}
                      href={item.href}
                      label={item.label}
                      description={item.description}
                      icon={item.icon}
                      active={item.href !== "#" && isSidebarActive(item.href)}
                      disabled={!item.built}
                    />
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border bg-card/80 px-4 py-3 backdrop-blur md:px-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">KASA Operations</div>
              <div className="text-base font-semibold text-foreground md:text-lg">Stock Ledger Console</div>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <NotificationBell />
              <ThemeToggle />
              <div className="flex min-w-0 items-center gap-2 rounded-full border border-border bg-muted px-2.5 py-1.5 text-xs font-medium text-muted-foreground sm:gap-3 sm:px-3">
                <UserCircle2 className="h-4 w-4" />
                <span className="hidden max-w-[220px] truncate sm:inline">{userEmail || "Signed in user"}</span>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex items-center gap-1 rounded-control border border-border bg-card px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground transition-colors duration-200 hover:bg-muted"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          </header>
          <MobileNav groups={visibleGroups} />
          <main id="main-content" className="mx-auto w-full max-w-workspace px-4 pb-8 pt-5 md:px-6 md:pb-8 md:pt-7">{children}</main>
        </div>
      </div>
    </div>
    </NotificationDismissalProvider>
  );
}

