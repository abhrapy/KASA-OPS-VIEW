"use client";

import * as React from "react";
import { ChevronDown, Search } from "lucide-react";
import { Input } from "@/frontend/components/ui/input";
import { Select } from "@/frontend/components/ui/select";
import { cn } from "@/backend/services/classname-service";
import { locationLabel } from "@/backend/services/location-label-service";
import type { StyleGroup } from "@/backend/services/product-group-service";
import { getLocationAvailability, getLocationSoH } from "@/frontend/components/domain/product-picker";
import type { Database } from "@/backend/types/database-types";

type StockLocation = Database["public"]["Enums"]["stock_location"];

function getGroupAvailability(group: StyleGroup, location?: StockLocation, availabilityFor?: (variant: StyleGroup["variants"][number]) => number) {
  return group.variants.reduce((sum, variant) => sum + Number(availabilityFor ? availabilityFor(variant) : getLocationAvailability(variant, location)), 0);
}

function getGroupSoH(group: StyleGroup, location?: StockLocation) {
  return group.variants.reduce((sum, variant) => sum + Number(getLocationSoH(variant, location)), 0);
}

function getGroupLabel(group: StyleGroup) {
  return `${group.product_name} | ${group.kasa_sku_code}`;
}

function getPickerCategory(category: string | null | undefined) {
  const value = category?.trim();
  if (!value) return null;
  const normalized = value.toLowerCase();
  return normalized === "jacket" || normalized === "hoodie" ? "Jacket" : value;
}

function getGroupSubLabel(group: StyleGroup) {
  return [group.brand, getPickerCategory(group.category), group.style, group.color].filter(Boolean).join(" | ");
}

export function StylePicker({
  options,
  value,
  onChange,
  location,
  availabilityFor,
  availabilityLabel = "Available",
  placeholder = "Search style..."
}: {
  options: StyleGroup[];
  value?: string;
  onChange: (styleKey: string) => void;
  location?: StockLocation;
  availabilityFor?: (variant: StyleGroup["variants"][number]) => number;
  availabilityLabel?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [brandFilter, setBrandFilter] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const selected = options.find((option) => option.key === value);
  const brands = React.useMemo(() => Array.from(new Set(options.map((option) => option.brand).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [options]);
  const categories = React.useMemo(
    () => Array.from(new Set(options.map((option) => getPickerCategory(option.category)).filter((category): category is string => Boolean(category)))).sort((a, b) => a.localeCompare(b)),
    [options]
  );

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return options.filter((item) =>
      (!brandFilter || item.brand === brandFilter)
      && (!categoryFilter || getPickerCategory(item.category) === categoryFilter)
      && (!needle || [item.product_name, item.kasa_sku_code, item.brand, item.category, item.style, item.color].filter(Boolean).join(" ").toLowerCase().includes(needle))
    );
  }, [options, query, brandFilter, categoryFilter]);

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
            ? `${getGroupLabel(selected)} | ${locationLabel(location ?? "KASA")} ${availabilityLabel} ${getGroupAvailability(selected, location, availabilityFor)} | SOH ${getGroupSoH(selected, location)}`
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
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Select aria-label="Filter styles by brand" value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}>
              <option value="">All brands</option>
              {brands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
            </Select>
            <Select aria-label="Filter styles by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </Select>
          </div>
          <div className="mt-2 max-h-64 overflow-y-auto">
            {filtered.length ? (
              filtered.map((item) => {
                const availability = getGroupAvailability(item, location, availabilityFor);
                const soh = getGroupSoH(item, location);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onChange(item.key);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-muted"
                  >
                    <div>
                      <div className="text-sm font-medium text-foreground">{getGroupLabel(item)}</div>
                      <div className="text-xs text-muted-foreground">{getGroupSubLabel(item)}</div>
                    </div>
                    <div className="text-right text-xs font-semibold text-primary">
                      <div>{availabilityLabel} {availability}</div>
                      <div className="text-[11px] text-muted-foreground">SOH {soh}</div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-6 text-sm text-muted-foreground">No styles found.</div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

