"use client";

import * as React from "react";
import { ChevronDown, Search } from "lucide-react";
import { Input } from "@/frontend/components/ui/input";
import { cn } from "@/backend/services/classname-service";
import { locationLabel } from "@/backend/services/location-label-service";
import { formatSizeLabel } from "@/backend/services/size-service";
import type { Database } from "@/backend/types/database-types";

type StockSummaryRow = Database["public"]["Views"]["stock_summary"]["Row"];
type StockLocation = Database["public"]["Enums"]["stock_location"];

const FACTORY_LOCATIONS: StockLocation[] = ["FACTORY", "FACTORY_JJ", "FACTORY_TURTLE", "FACTORY_PEPE"];

export function getLocationAvailability(option: StockSummaryRow, location?: StockLocation) {
  if (location === "BRAND") return option.brand_available;
  if (location && FACTORY_LOCATIONS.includes(location)) return option.factory_available;
  if (location === "PRODUCTION") return option.production_available;
  if (location === "GSQ") return option.gsq_available;
  return option.kasa_available;
}

export function getLocationSoH(option: StockSummaryRow, location?: StockLocation) {
  if (location === "BRAND") return option.brand_soh;
  if (location && FACTORY_LOCATIONS.includes(location)) return option.factory_soh;
  if (location === "PRODUCTION") return option.production_soh;
  if (location === "GSQ") return option.gsq_soh;
  return option.kasa_soh;
}

export function getLabel(option: StockSummaryRow) {
  const base = option.product_name || option.kasa_sku_code;
  return option.size ? `${base} | ${formatSizeLabel(option.size)}` : base;
}

export function ProductPicker({
  options,
  value,
  onChange,
  location,
  placeholder = "Search product..."
}: {
  options: StockSummaryRow[];
  value?: string;
  onChange: (productId: string) => void;
  location?: StockLocation;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const selected = options.find((option) => option.product_id === value);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((item) =>
      [item.product_name, item.kasa_sku_code, item.esteem_sku_code, item.brand_sku_code, item.brand, item.category, item.style, item.color, item.size]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [options, query]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-xl border border-input bg-input-bg px-3 text-left text-sm text-foreground",
          open ? "border-primary ring-2 ring-ring/30" : ""
        )}
      >
        <span className={cn("truncate", selected ? "text-foreground" : "text-subtle")}>
          {selected
            ? `${getLabel(selected)} | ${locationLabel(location ?? "KASA")} Available ${getLocationAvailability(selected, location)} | SOH ${getLocationSoH(selected, location)}`
            : placeholder}
        </span>
        <ChevronDown className="h-4 w-4 text-subtle" />
      </button>
      {open ? (
        <div className="absolute z-20 mt-2 w-full rounded-xl border border-border bg-elevated p-2 shadow-soft">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <Input className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} />
          </div>
          <div className="mt-2 max-h-64 overflow-y-auto">
            {filtered.length ? (
              filtered.map((item) => {
                const availability = getLocationAvailability(item, location);
                const soh = getLocationSoH(item, location);
                return (
                  <button
                    key={item.product_id}
                    type="button"
                    onClick={() => {
                      onChange(item.product_id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-muted"
                  >
                    <div>
                      <div className="text-sm font-medium text-foreground">{getLabel(item)}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.kasa_sku_code}
                        {item.brand ? ` | ${item.brand}` : ""}
                        {item.category ? ` | ${item.category}` : ""}
                        {item.color ? ` | ${item.color}` : ""}
                      </div>
                    </div>
                    <div className="text-right text-xs font-semibold text-primary">
                      <div>Available {availability}</div>
                      <div className="text-[11px] text-muted-foreground">SOH {soh}</div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-6 text-sm text-muted-foreground">No products found.</div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

