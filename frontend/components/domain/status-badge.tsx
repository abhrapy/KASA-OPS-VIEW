import { cn } from "@/backend/services/classname-service";

const emerald =
  "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/40";
const amber = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40";
const indigo = "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/40";
const sky = "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/40";
const cyan = "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/40";
const violet = "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/40";
const rose = "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/40";
const orange = "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/40";
const slate = "bg-muted text-muted-foreground border-border dark:bg-muted dark:text-muted-foreground dark:border-border";

const statusClasses: Record<string, string> = {
  ACTIVE: emerald,
  COMPLETED: emerald,
  RELEASED: amber,
  CONVERTED: indigo,
  PENDING: amber,
  RECEIVED: emerald,
  IN_TRANSIT: cyan,
  CANCELLED: rose,
  IN_STOCK: emerald,
  LOW: amber,
  OUT: rose,
  TEMPORARY: sky,
  PERMANENT: violet,
  KASA: indigo,
  BRAND: cyan,
  FACTORY: violet,
  PRODUCTION: orange,
  GSQ: cyan,
  REQUESTED: amber,
  AWAITING_STOCK: amber,
  CHALLAN_DISPATCHED_TO_GSQ: cyan,
  IN_TRANSIT_TO_ESTEEM: cyan,
  DISPATCHED_FROM_SOURCE: cyan,
  RECEIVED_AT_ESTEEM: emerald,
  RECEIVED_AT_GSQ: emerald,
  INVOICE_REQUESTED: orange,
  READY_TO_DISPATCH: indigo,
  DISPATCHED: emerald,
  INWARD: indigo,
  INWARD_PHYSICAL: slate,
  DISPATCH: sky,
  BLOCK: violet,
  RELEASE: slate,
  OPENING: emerald,
  BILL: slate,
  CHALLAN: slate
  ,HEALTHY: emerald
  ,SOFT_WARNING: sky
  ,AVAILABLE_STOCK_WARNING: amber
  ,HARD_WARNING: orange
  ,SUPER_HARD_WARNING: rose
  ,NOT_CONFIGURED: slate
  ,SIZE_CUT_ISSUE: amber
  ,CRITICAL_SIZE_CUT_ISSUE: orange
  ,STOCK_REPLENISHMENT_NEEDED: rose
};

const statusLabels: Record<string, string> = {
  COMPLETED: "Posted",
  REQUESTED: "Warehouse Action Pending",
  AWAITING_STOCK: "Awaiting Stock",
  INVOICE_REQUESTED: "Finance Action Pending",
  READY_TO_DISPATCH: "Dispatch Pending",
  DISPATCHED: "Dispatched",
  KASA: "KASA",
  GSQ: "GSQ",
  BRAND: "Brand",
  FACTORY: "Factory",
  PRODUCTION: "Production",
  CHALLAN_DISPATCHED_TO_GSQ: "Dispatched to GSQ",
  IN_TRANSIT_TO_ESTEEM: "In Transit to KASA Warehouse",
  RECEIVED_AT_GSQ: "Received at GSQ",
  DISPATCHED_FROM_SOURCE: "Dispatched from Source",
  RECEIVED_AT_ESTEEM: "Received at Warehouse"
  ,SOFT_WARNING: "Soft Warning"
  ,AVAILABLE_STOCK_WARNING: "Available Stock Warning"
  ,HARD_WARNING: "Hard Warning"
  ,SUPER_HARD_WARNING: "Super Hard Warning"
  ,NOT_CONFIGURED: "Not Configured"
  ,SIZE_CUT_ISSUE: "Size Cut Issue"
  ,CRITICAL_SIZE_CUT_ISSUE: "Critical Size Cut Issue"
  ,STOCK_REPLENISHMENT_NEEDED: "Stock Replenishment Needed"
};

export function statusLabel(status: string) {
  return statusLabels[status] ?? status.replaceAll("_", " ");
}

export function StatusBadge({
  status,
  className,
  label,
  compact = false
}: {
  status: string;
  className?: string;
  label?: string;
  compact?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full border font-semibold uppercase tracking-wide whitespace-nowrap leading-none text-center align-middle",
        compact ? "h-6 px-2 text-[11px]" : "h-7 px-3 text-xs",
        statusClasses[status] ?? slate,
        className
      )}
    >
      {label ?? statusLabel(status)}
    </span>
  );
}


