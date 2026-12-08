"use client";

import * as React from "react";
import { ChevronDown, Search } from "lucide-react";
import type { Database } from "@/backend/types/database-types";
import { canonicalizeSizeLabel } from "@/backend/services/size-service";
import { cn } from "@/backend/services/classname-service";
import { Input } from "@/frontend/components/ui/input";

type Product = Database["public"]["Tables"]["product_master"]["Row"];

export function ProductMasterVariantPicker({ options, onSelect, placeholder = "Search product name, SKU, or size" }: { options: Product[]; onSelect: (product: Product) => void; placeholder?: string }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const results = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return options.filter((product) => !needle || [product.product_name, product.kasa_sku_code, product.style, product.color, product.size].filter(Boolean).join(" ").toLowerCase().includes(needle)).slice(0, 12);
  }, [options, query]);

  return <div className="relative">
    <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className={cn("flex h-10 w-full items-center justify-between rounded-xl border border-input bg-input-bg px-3 text-left text-sm", open ? "border-primary ring-2 ring-ring/30" : "")}>
      <span className={cn("truncate", open ? "text-foreground" : "text-subtle")}>Add SKU size from Product Master</span><ChevronDown aria-hidden="true" className="h-4 w-4 text-subtle" />
    </button>
    {open ? <div className="absolute z-20 mt-2 w-full rounded-xl border border-border bg-elevated p-2 shadow-soft">
      <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" /><Input autoFocus className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} aria-label="Search Product Master variants" /></div>
      <div className="mt-2 max-h-64 overflow-y-auto" role="listbox" aria-label="Product Master variants">
        {results.length ? results.map((product) => <button key={product.id} type="button" role="option" aria-selected="false" onClick={() => { onSelect(product); setOpen(false); setQuery(""); }} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
          <span className="block truncate text-sm font-medium text-foreground">{product.product_name}</span><span className="block text-xs text-muted-foreground">{canonicalizeSizeLabel(product.size)} · {product.kasa_sku_code}</span>
        </button>) : <p className="px-3 py-6 text-sm text-muted-foreground">No matching variants.</p>}
      </div>
    </div> : null}
  </div>;
}
