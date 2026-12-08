import Papa from "papaparse";
import { z } from "zod";
import { canonicalizeSizeLabel } from "@/backend/services/size-service";

export type CsvColumnSpec = {
  key: string;
  label: string;
  csvHeader: string;
  required?: boolean;
};

export type CsvImportSpec = {
  id: string;
  title: string;
  description: string;
  templateFileName: string;
  columns: CsvColumnSpec[];
  rowSchema: z.ZodType<Record<string, unknown>, unknown>;
  reconciliation?: {
    location: "KASA" | "GSQ" | "BRAND" | "FACTORY" | "FACTORY_JJ" | "FACTORY_TURTLE" | "FACTORY_PEPE";
    reportLabel: string;
  };
};

export type CsvImportRowError = {
  row: number;
  message: string;
};

export type CsvImportResult = {
  success: boolean;
  inserted: number;
  errors: CsvImportRowError[];
  results?: CsvReconciliationResult[];
};

export type CsvReconciliationResult = {
  row: number;
  product: { kasa_sku_code: string; color: string | null; size: string | null };
  previous_soh: number;
  reported_qty: number;
  delta_applied: number;
};

export type CsvRowRecord = Record<string, string | null>;

const csvDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function normalizeHeader(header: string) {
  return header.trim().toLowerCase().replace(/\*+$/g, "");
}

function normalizeCellValue(value: unknown) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length ? text : null;
}

function trimToNull(value: unknown) {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function trimToUndefined(value: unknown) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

const requiredTextSchema = z.preprocess(trimToUndefined, z.string().min(1, "Required"));

const optionalTextSchema = z
  .preprocess(trimToNull, z.string().min(1).nullable().optional())
  .transform((value) => value ?? null);

const optionalSizeSchema = optionalTextSchema.transform((value) => value ? canonicalizeSizeLabel(value) : null);

const optionalDateSchema = z
  .preprocess(trimToNull, z.string().regex(csvDatePattern, "Use YYYY-MM-DD").nullable().optional())
  .transform((value) => value ?? null);

const requiredQtySchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  },
  z.coerce.number().int().positive("Qty must be greater than zero")
);

const reportedQtySchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  },
  z.coerce.number().int().nonnegative("Reported quantity must be zero or greater")
);

const locationSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toUpperCase() : value),
  z.enum(["KASA", "GSQ", "BRAND", "FACTORY_JJ", "FACTORY_TURTLE", "FACTORY_PEPE", "PRODUCTION"])
);

const openingStockRowSchema = z.object({
  kasa_sku_code: requiredTextSchema,
  color: optionalTextSchema,
  size: optionalSizeSchema,
  location: locationSchema,
  qty: requiredQtySchema,
  txn_date: optionalDateSchema,
  source: optionalTextSchema,
  ref_no: optionalTextSchema,
  remarks: optionalTextSchema
});

const productionBatchRowSchema = z.object({
  kasa_sku_code: requiredTextSchema,
  color: optionalTextSchema,
  size: optionalSizeSchema,
  qty: requiredQtySchema,
  expected_date: optionalDateSchema,
  po_no: optionalTextSchema,
  remarks: optionalTextSchema
});

const stockReconcileRowSchema = z.object({
  kasa_sku_code: requiredTextSchema,
  color: optionalTextSchema,
  size: optionalSizeSchema,
  reported_qty: reportedQtySchema
});

export type OpeningStockImportRow = z.infer<typeof openingStockRowSchema>;
export type ProductionBatchImportRow = z.infer<typeof productionBatchRowSchema>;
export type StockReconcileImportRow = z.infer<typeof stockReconcileRowSchema>;

export const openingStockImportSpec: CsvImportSpec = {
  id: "opening-stock",
  title: "Import Opening Stock",
  description: "Match products by kasa_sku_code, color, and size, then load OPENING transactions in one batch.",
  templateFileName: "opening-stock-template.csv",
  columns: [
    { key: "kasa_sku_code", label: "KASA SKU Code", csvHeader: "kasa_sku_code*", required: true },
    { key: "color", label: "Color", csvHeader: "color" },
    { key: "size", label: "Size", csvHeader: "size" },
    { key: "location", label: "Location", csvHeader: "location*", required: true },
    { key: "qty", label: "Qty", csvHeader: "qty*", required: true },
    { key: "txn_date", label: "Txn Date", csvHeader: "txn_date" },
    { key: "source", label: "Source", csvHeader: "source" },
    { key: "ref_no", label: "Ref No", csvHeader: "ref_no" },
    { key: "remarks", label: "Remarks", csvHeader: "remarks" }
  ],
  rowSchema: openingStockRowSchema
};

export const productionImportSpec: CsvImportSpec = {
  id: "production-batches",
  title: "Import Production Batches",
  description:
    "Match products by kasa_sku_code, color, and size, then create PENDING batches with qty_remaining seeded from qty. Repeat the same product on different PO numbers to create UP2, UP3, and so on.",
  templateFileName: "production-batches-template.csv",
  columns: [
    { key: "kasa_sku_code", label: "KASA SKU Code", csvHeader: "kasa_sku_code*", required: true },
    { key: "color", label: "Color", csvHeader: "color" },
    { key: "size", label: "Size", csvHeader: "size" },
    { key: "qty", label: "Qty", csvHeader: "qty*", required: true },
    { key: "expected_date", label: "Expected Date", csvHeader: "expected_date" },
    { key: "po_no", label: "PO Number", csvHeader: "po_no" },
    { key: "remarks", label: "Remarks", csvHeader: "remarks" }
  ],
  rowSchema: productionBatchRowSchema
};

const stockReconcileColumns: CsvColumnSpec[] = [
  { key: "kasa_sku_code", label: "KASA SKU Code", csvHeader: "kasa_sku_code*", required: true },
  { key: "color", label: "Color", csvHeader: "color" },
  { key: "size", label: "Size", csvHeader: "size" },
  { key: "reported_qty", label: "Reported Qty", csvHeader: "reported_qty*", required: true }
];

type ReconciliationLocation = NonNullable<CsvImportSpec["reconciliation"]>["location"];

export function createStockReconcileImportSpec(location: ReconciliationLocation, label: string, templateFileName: string): CsvImportSpec {
  return {
    id: `${location.toLowerCase()}-stock-reconciliation`,
    title: `Import ${label} Stock Report`,
    description: `Reconcile each reported quantity against the live ${label} ledger. Only the difference is posted, so repeated reports never double-count dispatches.`,
    templateFileName,
    columns: stockReconcileColumns,
    rowSchema: stockReconcileRowSchema,
    reconciliation: { location, reportLabel: `${label} stock report` }
  };
}

export const brandStockReconcileImportSpec = createStockReconcileImportSpec("BRAND", "Brand", "brand-stock-report-template.csv");
export const esteemStockReconcileImportSpec = createStockReconcileImportSpec("KASA", "Esteem", "esteem-stock-report-template.csv");
export const gsqStockReconcileImportSpec = createStockReconcileImportSpec("GSQ", "GSQ", "gsq-stock-report-template.csv");
export const factoryJjStockReconcileImportSpec = createStockReconcileImportSpec("FACTORY_JJ", "Factory JJ", "factory-jj-stock-report-template.csv");
export const factoryTurtleStockReconcileImportSpec = createStockReconcileImportSpec("FACTORY_TURTLE", "Factory Turtle", "factory-turtle-stock-report-template.csv");
export const factoryPepeStockReconcileImportSpec = createStockReconcileImportSpec("FACTORY_PEPE", "Factory Pepe", "factory-pepe-stock-report-template.csv");

export async function parseCsv(file: File, spec: CsvImportSpec) {
  const text = await file.text();
  const parsed = Papa.parse<Record<string, string | null>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: normalizeHeader,
    transform: normalizeCellValue
  });

  const requiredHeaders = spec.columns.filter((column) => column.required).map((column) => normalizeHeader(column.csvHeader));
  const seenHeaders = new Set((parsed.meta.fields ?? []).map(normalizeHeader));
  const errors: CsvImportRowError[] = [];

  for (const header of requiredHeaders) {
    if (!seenHeaders.has(header)) {
      errors.push({ row: 0, message: `Missing required column: ${header}` });
    }
  }

  for (const issue of parsed.errors) {
    const row = typeof issue.row === "number" ? issue.row + 1 : 0;
    errors.push({
      row,
      message: issue.message
    });
  }

  const rows = parsed.data
    .filter((row) => Object.values(row).some((value) => value !== null && value !== ""))
    .map((row) => {
      const record: CsvRowRecord = {};
      for (const column of spec.columns) {
        record[column.key] = normalizeCellValue(row[normalizeHeader(column.csvHeader)] ?? row[column.key] ?? null);
      }
      return record;
    });

  if (!rows.length) {
    errors.push({ row: 0, message: "No data rows found." });
  }

  return { rows, errors };
}

export function downloadTemplate(spec: CsvImportSpec) {
  const csv = `${spec.columns.map((column) => column.csvHeader).join(",")}\n`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = spec.templateFileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
