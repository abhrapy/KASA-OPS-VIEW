"use client";

import type React from "react";
import { cn } from "@/backend/services/classname-service";

export function Field({
  label,
  children,
  error,
  className,
  required = false
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">{label}{required ? <span className="ml-1 text-rose-600">*</span> : null}</div>
      {children}
      {error ? <div className="text-xs text-rose-600">{error}</div> : null}
    </label>
  );
}


