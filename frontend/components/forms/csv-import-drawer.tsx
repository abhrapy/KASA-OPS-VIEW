"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Download, FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { FormDrawer } from "@/frontend/components/forms/form-drawer";
import type { Database, Json } from "@/backend/types/database-types";
import {
  CsvImportRowError,
  CsvImportResult,
  CsvReconciliationResult,
  CsvImportSpec,
  CsvRowRecord,
  downloadTemplate,
  parseCsv
} from "@/backend/services/csv-import-service";
import { cn } from "@/backend/services/classname-service";

type PreviewRow = {
  rowNumber: number;
  values: CsvRowRecord;
  errors: string[];
};

type RunImportArgs = {
  p_rows: Json;
  p_created_by: string | null;
  p_validate_only: boolean;
  p_location?: Database["public"]["Enums"]["stock_location"];
  p_report_ref?: string;
  p_report_date?: string;
  p_remarks?: string | null;
};

type CsvImportDrawerProps = {
  open: boolean;
  spec: CsvImportSpec;
  defaultCreatedBy: string;
  onClose: () => void;
  runImport: (payload: RunImportArgs) => Promise<CsvImportResult>;
};

function mapRowErrors(errors: CsvImportRowError[]) {
  const grouped = new Map<number, string[]>();
  for (const error of errors) {
    const current = grouped.get(error.row) ?? [];
    current.push(error.message);
    grouped.set(error.row, current);
  }
  return grouped;
}

export function CsvImportDrawer({
  open,
  spec,
  defaultCreatedBy,
  onClose,
  runImport
}: CsvImportDrawerProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = React.useState("");
  const [previewRows, setPreviewRows] = React.useState<PreviewRow[]>([]);
  const [fileErrors, setFileErrors] = React.useState<string[]>([]);
  const [serverErrors, setServerErrors] = React.useState<CsvImportRowError[]>([]);
  const [validatedRows, setValidatedRows] = React.useState<Record<string, unknown>[]>([]);
  const [parseBusy, setParseBusy] = React.useState(false);
  const [serverBusy, setServerBusy] = React.useState(false);
  const [importBusy, setImportBusy] = React.useState(false);
  const [reportRef, setReportRef] = React.useState("");
  const [reportDate, setReportDate] = React.useState("");
  const [reportRemarks, setReportRemarks] = React.useState("");
  const [reconciliationResults, setReconciliationResults] = React.useState<CsvReconciliationResult[]>([]);

  const resetState = React.useCallback(() => {
    setFileName("");
    setPreviewRows([]);
    setFileErrors([]);
    setServerErrors([]);
    setValidatedRows([]);
    setParseBusy(false);
    setServerBusy(false);
    setImportBusy(false);
    setReportRef("");
    setReportDate(new Date().toISOString().slice(0, 10));
    setReportRemarks("");
    setReconciliationResults([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  React.useEffect(() => {
    if (!open) {
      resetState();
    }
  }, [open, resetState]);

  const rowErrorMap = React.useMemo(() => {
    const grouped = new Map<number, string[]>();
    for (const row of previewRows) {
      if (!row.errors.length) continue;
      grouped.set(row.rowNumber, row.errors);
    }
    for (const [row, messages] of mapRowErrors(serverErrors)) {
      const current = grouped.get(row) ?? [];
      grouped.set(row, [...current, ...messages]);
    }
    return grouped;
  }, [previewRows, serverErrors]);

  const fileLevelServerErrors = serverErrors.filter((error) => error.row <= 0).map((error) => error.message);
  const rowLevelServerErrors = serverErrors.filter((error) => error.row > 0);
  const hasErrors = fileErrors.length > 0 || rowErrorMap.size > 0 || fileLevelServerErrors.length > 0;
  const reconciliationMetadataReady = !spec.reconciliation || (Boolean(reportRef.trim()) && Boolean(reportDate));
  const readyToImport = Boolean(defaultCreatedBy) && reconciliationMetadataReady && validatedRows.length > 0 && !hasErrors && !parseBusy && !serverBusy && !importBusy;

  const buildPayload = React.useCallback((validateOnly: boolean): RunImportArgs => ({
    p_rows: validatedRows as Json,
    p_created_by: defaultCreatedBy,
    p_validate_only: validateOnly,
    ...(spec.reconciliation ? {
      p_location: spec.reconciliation.location,
      p_report_ref: reportRef.trim(),
      p_report_date: reportDate,
      p_remarks: reportRemarks.trim() || null
    } : {})
  }), [defaultCreatedBy, reportDate, reportRef, reportRemarks, spec.reconciliation, validatedRows]);

  const syncPreviewRows = React.useCallback(
    async (rows: CsvRowRecord[], allowServerValidation: boolean) => {
      const nextPreviewRows: PreviewRow[] = [];
      const nextValidatedRows: Record<string, unknown>[] = [];

      rows.forEach((row, index) => {
        const parsed = spec.rowSchema.safeParse(row);
        if (parsed.success) {
          nextPreviewRows.push({
            rowNumber: index + 1,
            values: row,
            errors: []
          });
          nextValidatedRows.push(parsed.data);
          return;
        }

        const messages = parsed.error.issues.map((issue) => issue.message);
        nextPreviewRows.push({
          rowNumber: index + 1,
          values: row,
          errors: messages
        });
      });

      setPreviewRows(nextPreviewRows);
      setValidatedRows(nextValidatedRows);
      setServerErrors([]);
      setReconciliationResults([]);

      const hasClientErrors = nextPreviewRows.some((row) => row.errors.length > 0);
      if (hasClientErrors || !nextValidatedRows.length || !defaultCreatedBy || !allowServerValidation || (spec.reconciliation && (!reportRef.trim() || !reportDate))) {
        setServerBusy(false);
        return;
      }

      setServerBusy(true);
      try {
        const validation = await runImport({
          p_rows: nextValidatedRows as Json,
          p_created_by: defaultCreatedBy,
          p_validate_only: true,
          ...(spec.reconciliation ? {
            p_location: spec.reconciliation.location,
            p_report_ref: reportRef.trim(),
            p_report_date: reportDate,
            p_remarks: reportRemarks.trim() || null
          } : {})
        });

        if (!validation.success || validation.errors.length) {
          setServerErrors(validation.errors);
          return;
        }

        setValidatedRows(nextValidatedRows);
        setReconciliationResults(validation.results ?? []);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : `Failed to validate ${spec.title.toLowerCase()}`);
      } finally {
        setServerBusy(false);
      }
    },
    [defaultCreatedBy, reportDate, reportRef, reportRemarks, runImport, spec.reconciliation, spec.rowSchema, spec.title]
  );

  React.useEffect(() => {
    if (!spec.reconciliation || !previewRows.length) return;
    void syncPreviewRows(previewRows.map((row) => row.values), true);
    // Re-run the server preview when report metadata changes; the CSV rows themselves are unchanged.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportDate, reportRef, reportRemarks, spec.reconciliation, syncPreviewRows]);

  const handleFileChange = React.useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setParseBusy(true);
      setFileErrors([]);
      setServerErrors([]);
      setPreviewRows([]);
      setValidatedRows([]);
      setFileName(file.name);

      try {
        const parsed = await parseCsv(file, spec);
        const nextErrors = parsed.errors.map((error) => (error.row > 0 ? `Row ${error.row}: ${error.message}` : error.message));
        setFileErrors(nextErrors);
        await syncPreviewRows(parsed.rows, nextErrors.length === 0);
      } catch (error) {
        setFileErrors([error instanceof Error ? error.message : "Failed to read CSV"]);
      } finally {
        setParseBusy(false);
      }
    },
    [spec, syncPreviewRows]
  );

  const openFilePicker = React.useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImport = React.useCallback(async () => {
    if (!readyToImport || !defaultCreatedBy) return;

    setImportBusy(true);
    try {
      const result = await runImport(buildPayload(false));

      if (!result.success || result.errors.length) {
        setServerErrors(result.errors);
        return;
      }

      toast.success(`${spec.title} completed`, {
        description: `${result.inserted} row${result.inserted === 1 ? "" : "s"} imported.`
      });
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Failed to import ${spec.title.toLowerCase()}`);
    } finally {
      setImportBusy(false);
    }
  }, [buildPayload, defaultCreatedBy, onClose, readyToImport, runImport, spec.title]);

  const errorSummary = React.useMemo(() => {
    const rowCount = previewRows.length;
    const clientRowCount = previewRows.filter((row) => row.errors.length > 0).length;
    const serverRowCount = new Set(rowLevelServerErrors.map((error) => error.row)).size;
    const totalErrors = fileErrors.length + fileLevelServerErrors.length + rowErrorMap.size;

    return { rowCount, clientRowCount, serverRowCount, totalErrors };
  }, [fileErrors.length, fileLevelServerErrors.length, previewRows, rowErrorMap.size, rowLevelServerErrors]);

  return (
    <FormDrawer
      open={open}
      title={spec.title}
      description={spec.description}
      onClose={onClose}
      width="w-[860px]"
      footer={
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              {defaultCreatedBy ? (
                <>
                  Imported as <span className="font-medium text-foreground">{defaultCreatedBy}</span>
                </>
              ) : (
                "No session email available."
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose} type="button">
                Cancel
              </Button>
              <Button onClick={handleImport} disabled={!readyToImport || importBusy} type="button">
                {importBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Import {validatedRows.length} row{validatedRows.length === 1 ? "" : "s"}
              </Button>
            </div>
          </div>
          {hasErrors ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-medium">Fix the highlighted rows before importing.</div>
                  <div className="mt-1 text-xs text-rose-600">
                    {errorSummary.totalErrors > 0
                      ? `${errorSummary.clientRowCount + errorSummary.serverRowCount} row group${errorSummary.clientRowCount + errorSummary.serverRowCount === 1 ? "" : "s"} need attention.`
                      : "The file is not ready yet."}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-medium">Preview is clean and ready to import.</div>
                  <div className="mt-1 text-xs text-emerald-600">
                    {errorSummary.rowCount} row{errorSummary.rowCount === 1 ? "" : "s"} parsed successfully.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {spec.reconciliation ? (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5"><label className="text-sm font-medium">Report reference</label><Input name="report-ref" value={reportRef} onChange={(event) => setReportRef(event.target.value)} placeholder="e.g. Brand SOH 2026-08-03" /></div>
            <div className="space-y-1.5"><label className="text-sm font-medium">Report date</label><Input name="report-date" type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} /></div>
            <div className="space-y-1.5 md:col-span-2"><label className="text-sm font-medium">Remarks (optional)</label><Input name="report-remarks" value={reportRemarks} onChange={(event) => setReportRemarks(event.target.value)} placeholder="Notes from the stock report" /></div>
            <div className="text-xs text-muted-foreground md:col-span-2">The preview compares the report to the live {spec.reconciliation.reportLabel} ledger and posts only the shown difference.</div>
          </div>
        ) : null}
        <div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">CSV file</div>
            <div className="rounded-2xl border-2 border-dashed border-border bg-muted px-4 py-6">
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="rounded-full bg-card p-3 text-muted-foreground shadow-soft">
                  <FileUp className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-medium text-foreground">Choose a CSV file</div>
                  <div className="mt-1 text-xs text-muted-foreground">Upload the edited template after keeping the header row intact.</div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="outline" type="button" onClick={openFilePicker} disabled={parseBusy || serverBusy || importBusy}>
                    Choose File
                  </Button>
                  <Button variant="ghost" type="button" onClick={() => downloadTemplate(spec)}>
                    <Download className="mr-2 h-4 w-4" />
                    Download template
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground">
                  {fileName ? (
                    <>
                      Selected file: <span className="font-medium text-foreground">{fileName}</span>
                    </>
                  ) : (
                    "No file chosen"
                  )}
                </div>
              </div>
            </div>
            <Input ref={fileInputRef} type="file" name="csv-file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" disabled={parseBusy || serverBusy || importBusy} />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-border bg-muted px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">File</div>
            <div className="mt-1 truncate text-sm font-medium text-foreground">{fileName || "-"}</div>
          </div>
          <div className="rounded-2xl border border-border bg-muted px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Parsed</div>
            <div className="mt-1 text-sm font-medium text-foreground">{previewRows.length}</div>
          </div>
          <div className="rounded-2xl border border-border bg-muted px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Ready</div>
            <div className="mt-1 text-sm font-medium text-foreground">{validatedRows.length}</div>
          </div>
          <div className="rounded-2xl border border-border bg-muted px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Status</div>
            <div className="mt-1 text-sm font-medium text-foreground">
              {parseBusy || serverBusy ? "Validating..." : hasErrors ? "Needs fixes" : previewRows.length ? "Ready" : "-"}
            </div>
          </div>
        </div>

        {spec.reconciliation && reconciliationResults.length ? (
          <div className="overflow-hidden rounded-2xl border border-border">
            <div className="border-b border-border bg-muted px-4 py-3 text-sm font-medium">Reconciliation preview</div>
            <div className="max-h-60 overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-table-header"><tr><th className="px-4 py-2 text-left">Product</th><th className="px-4 py-2 text-right">System SOH</th><th className="px-4 py-2 text-right">Reported</th><th className="px-4 py-2 text-right">Adjustment</th></tr></thead><tbody>{reconciliationResults.map((result) => <tr key={result.row} className="border-t border-border"><td className="px-4 py-2">{[result.product.kasa_sku_code, result.product.color, result.product.size].filter(Boolean).join(" / ")}</td><td className="px-4 py-2 text-right">{result.previous_soh}</td><td className="px-4 py-2 text-right">{result.reported_qty}</td><td className={cn("px-4 py-2 text-right font-medium", result.delta_applied > 0 ? "text-emerald-600" : result.delta_applied < 0 ? "text-rose-600" : "text-muted-foreground")}>{result.delta_applied > 0 ? "+" : ""}{result.delta_applied}</td></tr>)}</tbody></table></div>
          </div>
        ) : null}

          {fileErrors.length || fileLevelServerErrors.length ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <div className="font-medium">File-level issues</div>
                  <ul className="list-disc space-y-1 pl-5 text-xs">
                    {fileErrors.map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                    {fileLevelServerErrors.map((error, index) => (
                      <li key={`${index}-${error}`}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}

        <div className="overflow-hidden rounded-2xl border border-border">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-table-header">
                <tr>
                  <th className="border-b border-border px-4 py-3 text-left text-[13px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Row
                  </th>
                  {spec.columns.map((column) => (
                    <th
                      key={column.key}
                      className="border-b border-border px-4 py-3 text-left text-[13px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      {column.label}
                      {column.required ? " *" : ""}
                    </th>
                  ))}
                  <th className="border-b border-border px-4 py-3 text-left text-[13px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Error
                  </th>
                </tr>
              </thead>
              <tbody>
                {previewRows.length ? (
                  previewRows.map((row) => (
                    <tr key={row.rowNumber} className={cn("border-b border-border", row.errors.length ? "bg-rose-50/60 dark:bg-rose-500/10" : "hover:bg-row-hover")}>
                      <td className="px-4 py-3 align-top text-[13px] font-medium text-foreground">{row.rowNumber}</td>
                      {spec.columns.map((column) => (
                        <td key={column.key} className="px-4 py-3 align-top text-[13px] text-foreground">
                          {row.values[column.key] ?? "-"}
                        </td>
                      ))}
                      <td className="px-4 py-3 align-top text-[13px] text-rose-700">
                        {rowErrorMap.get(row.rowNumber)?.join(" ") ?? "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-4 py-12 text-center text-sm text-muted-foreground" colSpan={spec.columns.length + 2}>
                      <div className="flex flex-col items-center gap-2">
                        <FileUp className="h-5 w-5 text-subtle" />
                        Upload a CSV template to preview rows here.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </FormDrawer>
  );
}


