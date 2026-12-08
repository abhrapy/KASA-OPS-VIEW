export const PERMISSION_MODULE_KEYS = [
  "product_master",
  "production",
  "po_planning",
  "manual_po",
  "po_cart",
  "stock_blocking",
  "dispatch",
  "dispatch_coordinator",
  "dispatch_accounts",
  "dispatch_warehouse",
  "reports"
] as const;

export type PermissionModule = (typeof PERMISSION_MODULE_KEYS)[number];

export const PERMISSION_MODULES: ReadonlyArray<{ key: PermissionModule; label: string }> = [
  { key: "product_master", label: "Product Master" },
  { key: "production", label: "Production" },
  { key: "po_planning", label: "PO Planning" },
  { key: "manual_po", label: "Manual PO" },
  { key: "po_cart", label: "PO Cart" },
  { key: "stock_blocking", label: "Stock Blocking" },
  { key: "dispatch", label: "Dispatch Log" },
  { key: "dispatch_coordinator", label: "Dispatch - Executive" },
  { key: "dispatch_accounts", label: "Dispatch - Accounts" },
  { key: "dispatch_warehouse", label: "Dispatch - Warehouse" },
  { key: "reports", label: "Reports" }
];

export const DISPATCH_ORDER_MODULES = ["dispatch_coordinator", "dispatch_accounts", "dispatch_warehouse"] as const;
export const DISPATCH_MODULES = [...DISPATCH_ORDER_MODULES, "dispatch"] as const;
