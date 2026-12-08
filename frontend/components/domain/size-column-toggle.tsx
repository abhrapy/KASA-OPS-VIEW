"use client";

import * as React from "react";
import { Button } from "@/frontend/components/ui/button";
import { getSizeColumnGroups, sortSizes } from "@/backend/services/size-service";

export function useSizeColumns(observedSizes: Array<string | null | undefined>) {
  const [showAdditionalSizes, setShowAdditionalSizes] = React.useState(false);
  const groups = React.useMemo(() => getSizeColumnGroups(observedSizes), [observedSizes]);
  const sizeColumns = React.useMemo(
    () => showAdditionalSizes ? sortSizes([...groups.primary, ...groups.additional]) : groups.primary,
    [groups.additional, groups.primary, showAdditionalSizes]
  );

  return {
    sizeColumns,
    showAdditionalSizes,
    setShowAdditionalSizes,
    additionalSizeCount: groups.additional.length,
    hasAdditionalSizes: groups.additional.length > 0
  };
}

export function SizeColumnsToggle({ expanded, onToggle, className, controlsId }: { expanded: boolean; onToggle: () => void; className?: string; controlsId?: string }) {
  return (
    <Button type="button" variant="outline" size="sm" aria-expanded={expanded} aria-controls={controlsId} onClick={onToggle} className={className}>
      {expanded ? "Hide 2XS and 5XL-7XL" : "Show 2XS and 5XL-7XL"}
    </Button>
  );
}
