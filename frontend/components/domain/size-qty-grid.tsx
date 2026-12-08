"use client";

import * as React from "react";
import { Input } from "@/frontend/components/ui/input";
import { cn } from "@/backend/services/classname-service";
import { formatSizeLabel, isCollapsedApparelSize, sizeRank, sortSizes } from "@/backend/services/size-service";
import { SizeColumnsToggle } from "@/frontend/components/domain/size-column-toggle";

export type SizeQtyItem = {
  /** Stable key for rows that can contain the same product more than once. */
  valueKey?: string;
  product_id: string;
  size: string | null;
  available?: number | null;
  originalQty?: number | null;
  maxQty?: number | null;
  remainingQty?: number | null;
  minimumQty?: number | null;
};

export function SizeQtyGrid({
  items,
  values,
  onChange,
  showAvailability = false,
  showOriginal = false,
  originalLabel = "Orig",
  maxByAvailability = false,
  showZeroValue = false,
  renderExtra,
  className
}: {
  items: SizeQtyItem[];
  values: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
  showAvailability?: boolean;
  showOriginal?: boolean;
  originalLabel?: string;
  maxByAvailability?: boolean;
  showZeroValue?: boolean;
  renderExtra?: (item: SizeQtyItem) => React.ReactNode;
  className?: string;
}) {
  const [showAdditionalSizes, setShowAdditionalSizes] = React.useState(false);
  const additionalSizesId = React.useId();
  const sizeOrder = React.useMemo(() => new Map(sortSizes(items.map((item) => item.size)).map((size, index) => [size, index])), [items]);
  const orderedItems = React.useMemo(() => [...items].sort((left, right) =>
    (sizeOrder.get(formatSizeLabel(left.size)) ?? sizeRank(left.size)) - (sizeOrder.get(formatSizeLabel(right.size)) ?? sizeRank(right.size))
  ), [items, sizeOrder]);
  const additionalSizeCount = orderedItems.filter((item) => isCollapsedApparelSize(item.size)).length;
  const visibleItems = showAdditionalSizes ? orderedItems : orderedItems.filter((item) => !isCollapsedApparelSize(item.size));
  const total = React.useMemo(() => Object.values(values).reduce((sum, value) => sum + Number(value || 0), 0), [values]);

  return (
    <div className={cn("space-y-3", className)}>
      {additionalSizeCount ? <div className="flex justify-end"><SizeColumnsToggle expanded={showAdditionalSizes} controlsId={additionalSizesId} onToggle={() => setShowAdditionalSizes((current) => !current)} /></div> : null}
      <div id={additionalSizesId} className={cn("grid gap-3 sm:grid-cols-2", showOriginal ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
        {visibleItems.map((item) => {
          const valueKey = item.valueKey ?? item.product_id;
          const value = Number(values[valueKey] ?? 0);
          const minimum = typeof item.minimumQty === "number" ? item.minimumQty : 0;
          const availability = typeof item.available === "number" ? item.available : 0;
          const limit = maxByAvailability ? (typeof item.maxQty === "number" ? item.maxQty : availability) : undefined;
          const nextValue = Number.isNaN(value) ? 0 : Math.max(minimum, value);
          const displayValue = nextValue === 0 && !(showZeroValue && Object.hasOwn(values, valueKey)) ? "" : nextValue;

          return (
            <div key={valueKey} className="rounded-2xl border border-border bg-card p-3 shadow-soft">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">{formatSizeLabel(item.size)}</div>
              <div className="mt-2">
                <Input
                  name={`size-qty-${valueKey}`}
                  type="number"
                  min={minimum}
                  value={displayValue}
                  className="w-full"
                  onChange={(event) => {
                    const nextValue = event.target.value === "" ? 0 : Number(event.target.value);
                    const normalizedValue = Number.isNaN(nextValue) ? minimum : Math.max(minimum, nextValue);
                    onChange({
                      ...values,
                      [valueKey]: normalizedValue
                    });
                  }}
                />
                <div className="mt-2 text-xs text-muted-foreground">
                  {showAvailability ? <div>Available {availability}</div> : null}
                  {showOriginal ? <div>{originalLabel} {item.originalQty ?? 0}</div> : null}
                  {limit !== undefined && nextValue > limit ? <div role="alert" className="mt-1 font-medium text-destructive">Quantity exceeds limit ({limit})</div> : null}
                </div>
                {renderExtra?.(item)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between rounded-xl border border-border bg-muted px-3 py-2 text-sm">
        <span className="text-muted-foreground">Total Qty</span>
        <span className="font-semibold text-foreground">{total}</span>
      </div>
    </div>
  );
}


