"use client";

import * as React from "react";
import {
  ColumnDef,
  ExpandedState,
  PaginationState,
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable
} from "@tanstack/react-table";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Card, CardContent, CardHeader } from "@/frontend/components/ui/card";
import { useDebouncedValue } from "@/backend/services/debounce-service";
import { cn } from "@/backend/services/classname-service";

type DataTableProps<TData> = {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  searchPlaceholder?: string;
  searchMinLength?: number;
  searchSpaceInsensitive?: boolean;
  getSearchText?: (row: TData) => string;
  toolbarLeft?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  toolbarFiltersFirst?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
  tableClassName?: string;
  compact?: boolean;
  renderSubRow?: (row: TData) => React.ReactNode;
  getRowCanExpand?: (row: TData) => boolean;
  getGroupKey?: (row: TData) => string | null | undefined;
  renderGroupHeader?: (groupKey: string) => React.ReactNode;
  getRowClassName?: (row: TData) => string;
  enableRowSelection?: boolean;
  getRowId?: (row: TData) => string;
  selectedIds?: Set<string>;
  onSelectedIdsChange?: (ids: Set<string>) => void;
};

function stringifyRowValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(stringifyRowValue).join(" ");
  if (typeof value === "object") return Object.values(value as Record<string, unknown>).map(stringifyRowValue).join(" ");
  return "";
}

export function DataTable<TData>({
  columns,
  data,
  searchPlaceholder = "Search...",
  searchMinLength = 1,
  searchSpaceInsensitive = false,
  getSearchText,
  toolbarLeft,
  toolbarRight,
  toolbarFiltersFirst = false,
  emptyState,
  className,
  tableClassName,
  compact = false,
  renderSubRow,
  getRowCanExpand,
  getGroupKey,
  renderGroupHeader,
  getRowClassName,
  enableRowSelection = false,
  getRowId,
  selectedIds = new Set<string>(),
  onSelectedIdsChange
}: DataTableProps<TData>) {
  const [search, setSearch] = React.useState("");
  const [expanded, setExpanded] = React.useState<ExpandedState>({});
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const debouncedSearch = useDebouncedValue(search, 300);

  const filteredData = React.useMemo(() => {
    const normalize = (value: string) => {
      const trimmed = value.trim().toLocaleLowerCase();
      return searchSpaceInsensitive ? trimmed.replace(/\s+/g, "") : trimmed;
    };
    const needle = normalize(debouncedSearch);
    if (!needle || needle.length < searchMinLength) return data;
    return data.filter((row) => normalize(getSearchText?.(row) ?? stringifyRowValue(row)).includes(needle));
  }, [data, debouncedSearch, getSearchText, searchMinLength, searchSpaceInsensitive]);

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { expanded, pagination },
    onExpandedChange: setExpanded,
    onPaginationChange: setPagination,
    autoResetPageIndex: false,
    autoResetExpanded: false,
    getRowCanExpand: getRowCanExpand ? (row) => getRowCanExpand(row.original) : undefined,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getPaginationRowModel: getPaginationRowModel()
  });

  React.useEffect(() => {
    setPagination((current) => (current.pageIndex === 0 ? current : { ...current, pageIndex: 0 }));
  }, [debouncedSearch]);

  const pageCount = table.getPageCount();
  React.useEffect(() => {
    if (pageCount > 0 && pagination.pageIndex > pageCount - 1) {
      setPagination((current) => ({ ...current, pageIndex: pageCount - 1 }));
    }
  }, [pageCount, pagination.pageIndex]);

  const rows = table.getRowModel().rows;
  const hasExpansion = Boolean(renderSubRow || getRowCanExpand);
  const toggleSelected = (row: TData) => {
    if (!getRowId || !onSelectedIdsChange) return;
    const next = new Set(selectedIds); const id = getRowId(row);
    if (next.has(id)) next.delete(id); else next.add(id);
    onSelectedIdsChange(next);
  };
  const cellPadding = compact ? "px-2.5 py-2" : "px-4 py-3";
  const cellText = compact ? "text-xs" : "text-[13px]";
  const headerText = compact ? "text-[11px]" : "text-[13px]";
  const rowHeight = compact ? "h-9" : "h-11";

  return (
    <Card className={className}>
      <CardHeader>
        {toolbarFiltersFirst ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative min-w-[220px] max-w-sm flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                <Input name="table-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={searchPlaceholder} className="pl-9" />
                {searchMinLength > 1 && search.trim() && search.trim().replace(/\s/g, "").length < searchMinLength ? <div className="mt-1 text-xs text-muted-foreground">Enter at least {searchMinLength} characters to filter.</div> : null}
              </div>
              <div className="flex flex-nowrap items-center gap-2">{toolbarRight}</div>
            </div>
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto">{toolbarLeft}</div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] max-w-sm flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                <Input name="table-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={searchPlaceholder} className="pl-9" />
                {searchMinLength > 1 && search.trim() && search.trim().replace(/\s/g, "").length < searchMinLength ? <div className="mt-1 text-xs text-muted-foreground">Enter at least {searchMinLength} characters to filter.</div> : null}
              </div>
              {toolbarLeft}
            </div>
            <div className="flex flex-wrap items-center gap-2">{toolbarRight}</div>
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {rows.length ? (
          <>
            <div className="overflow-x-auto overflow-y-hidden">
              <table className={cn("w-full border-collapse text-sm", tableClassName)}>
                <thead className="sticky top-0 z-10 bg-table-header">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {hasExpansion ? <th className={cn("border-b border-border text-left font-semibold uppercase tracking-[0.12em] text-muted-foreground", cellPadding, headerText)} /> : null}
                      {enableRowSelection ? <th className={cn("border-b border-border", cellPadding)} /> : null}
                      {headerGroup.headers.map((header) => (
                        <th
                          key={header.id}
                          className={cn(
                            "border-b border-border align-middle text-left font-semibold uppercase tracking-[0.12em] text-muted-foreground",
                            cellPadding,
                            headerText,
                            (header.column.columnDef.meta as { className?: string; headerClassName?: string } | undefined)?.className,
                            (header.column.columnDef.meta as { headerClassName?: string } | undefined)?.headerClassName
                          )}
                        >
                          {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => {
                    const expandable = hasExpansion && row.getCanExpand();
                    const groupKey = getGroupKey?.(row.original) ?? null;
                    const previousGroupKey = rowIndex > 0 ? getGroupKey?.(rows[rowIndex - 1].original) ?? null : null;
                    return (
                      <React.Fragment key={row.id}>
                        {groupKey !== null && groupKey !== previousGroupKey && renderGroupHeader ? (
                          <tr className="border-b border-border bg-muted/70">
                            <th colSpan={row.getVisibleCells().length + (hasExpansion ? 1 : 0) + (enableRowSelection ? 1 : 0)} className={cn("px-4 py-2 text-left text-sm font-semibold text-foreground", cellPadding)}>
                              {renderGroupHeader(groupKey)}
                            </th>
                          </tr>
                        ) : null}
                        <tr className={cn("group border-b border-border hover:bg-row-hover", rowHeight, getRowClassName?.(row.original))}>
                          {hasExpansion ? (
                            <td className={cn("align-middle text-foreground", cellPadding, cellText)}>
                              {expandable ? (
                                <button
                                  type="button"
                                  onClick={row.getToggleExpandedHandler()}
                                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  <ChevronDown className={`h-4 w-4 transition-transform ${row.getIsExpanded() ? "rotate-180" : ""}`} />
                                </button>
                              ) : null}
                            </td>
                          ) : null}
                          {enableRowSelection ? <td className={cn("align-middle", cellPadding)}><button type="button" aria-label="Select row" onClick={() => toggleSelected(row.original)} className={cn("flex h-5 w-5 items-center justify-center rounded border", getRowId && selectedIds.has(getRowId(row.original)) ? "border-primary bg-primary text-primary-foreground" : "border-input text-transparent")}><Check className="h-3 w-3" /></button></td> : null}
                          {row.getVisibleCells().map((cell) => (
                            <td
                              key={cell.id}
                              className={cn(
                                "align-middle text-foreground",
                                cellPadding,
                                cellText,
                                (cell.column.columnDef.meta as { className?: string; cellClassName?: string } | undefined)?.className,
                                (cell.column.columnDef.meta as { cellClassName?: string } | undefined)?.cellClassName
                              )}
                            >
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                        {row.getIsExpanded() && renderSubRow ? (
                          <tr className="border-b border-border bg-muted/60">
                            <td colSpan={row.getVisibleCells().length + (hasExpansion ? 1 : 0) + (enableRowSelection ? 1 : 0)} className={cellPadding}>
                              {renderSubRow(row.original)}
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
              <div className="text-xs text-muted-foreground">
                Showing {rows.length} row{rows.length === 1 ? "" : "s"}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Prev
                </Button>
                <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                  Next
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex min-h-[160px] items-center px-4 py-6">
            <div className="w-full">{emptyState ?? <div className="text-sm text-muted-foreground">No rows found.</div>}</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}


