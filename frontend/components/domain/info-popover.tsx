"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { createPortal } from "react-dom";

export type InfoDetail = { label: string; value: React.ReactNode };

export function InfoPopover({ details, trigger, triggerClassName, triggerLabel = "Show details", openOnHover = false }: { details: InfoDetail[]; trigger?: React.ReactNode; triggerClassName?: string; triggerLabel?: string; openOnHover?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const hoverCloseTimeout = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = React.useState<{ top: number; left: number; maxHeight: number }>();
  const cancelHoverClose = () => { if (hoverCloseTimeout.current) clearTimeout(hoverCloseTimeout.current); };
  const scheduleHoverClose = () => { cancelHoverClose(); hoverCloseTimeout.current = setTimeout(() => setOpen(false), 180); };
  React.useEffect(() => () => { if (hoverCloseTimeout.current) clearTimeout(hoverCloseTimeout.current); }, []);
  React.useEffect(() => {
    const close = (event: PointerEvent) => { if (event.target instanceof Node && !triggerRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, []);
  React.useLayoutEffect(() => {
    if (!open) return setPosition(undefined);
    const update = () => { const rect = triggerRef.current?.getBoundingClientRect(); if (!rect) return; const margin = 12, width = 360, height = 360; const above = window.innerHeight - rect.bottom < height && rect.top > height; setPosition({ top: above ? Math.max(margin, rect.top - height - 8) : Math.min(window.innerHeight - height - margin, rect.bottom + 8), left: Math.max(margin, Math.min(window.innerWidth - width - margin, rect.left - width + rect.width)), maxHeight: above ? Math.max(220, rect.top - margin - 8) : Math.max(220, window.innerHeight - rect.bottom - margin - 8) }); };
    update(); window.addEventListener("resize", update); window.addEventListener("scroll", update, true);
    return () => { window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [open]);
  return <><button ref={triggerRef} type="button" aria-label={triggerLabel} title={openOnHover ? undefined : triggerLabel} className={triggerClassName ?? "inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm hover:bg-accent"} onClick={() => setOpen(value => !value)} onMouseEnter={openOnHover ? () => { cancelHoverClose(); setOpen(true); } : undefined} onMouseLeave={openOnHover ? scheduleHoverClose : undefined}>{trigger ?? <Info className="h-4 w-4" />}</button>{open && position && typeof document !== "undefined" ? createPortal(<div ref={panelRef} className="fixed z-[80] w-[360px] rounded-xl border border-border bg-background p-3 shadow-lg" style={{ top: position.top, left: position.left }} onMouseEnter={openOnHover ? cancelHoverClose : undefined} onMouseLeave={openOnHover ? scheduleHoverClose : undefined}><div className="space-y-3 overflow-y-auto text-xs" style={{ maxHeight: position.maxHeight }}>{details.map(detail => <div key={detail.label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-2"><span className="text-muted-foreground">{detail.label}</span><div className="min-w-0 break-words text-foreground [overflow-wrap:anywhere]">{detail.value}</div></div>)}</div></div>, document.body) : null}</>;
}
