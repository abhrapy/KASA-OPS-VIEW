"use client";

import type React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";

export function FormDrawer({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  width = "w-[560px]",
  closeOnBackdrop = true
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
  closeOnBackdrop?: boolean;
}) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-40 bg-black/40 dark:bg-black/60" onMouseDown={closeOnBackdrop ? (event) => { if (event.target === event.currentTarget) onClose(); } : undefined}>
      <div className="absolute inset-y-0 right-0 flex h-full justify-end p-2 md:p-4" onMouseDown={closeOnBackdrop ? (event) => { if (event.target === event.currentTarget) onClose(); } : undefined}>
        <div className={`flex h-full ${width} max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-border bg-elevated shadow-soft`}>
          <div className="flex items-start justify-between border-b border-border px-5 py-4">
            <div>
              <div className="text-lg font-semibold text-foreground">{title}</div>
              {description ? <div className="mt-1 text-sm text-muted-foreground">{description}</div> : null}
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-9 w-9 px-0">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? <div className="border-t border-border px-5 py-4">{footer}</div> : null}
        </div>
      </div>
    </div>,
    document.body
  );
}

