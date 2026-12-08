import type { Database, Json } from "@/backend/types/database-types";
import { canonicalizeSizeLabel } from "@/backend/services/size-service";

export type PoSlipDocument = {
  po_no: string;
  issue_date: string;
  expected_date: string;
  issuer: string;
  supplier_address: string;
  delivery_address: string;
  terms: string;
  rate_headings: string[];
  columns: Array<{ id: string; heading: string; type: "rate" | "detail" }>;
  rows: Array<{ product_id: string; qty: number; name: string; sku: string; style?: string | null; color?: string | null; size: string; record_only?: boolean; manual_only?: boolean; manual_id?: string; rate1: string; rate2?: string; column_values?: Record<string, string> }>;
};
export type PoSlipDraft = Pick<Database["public"]["Tables"]["factory_purchase_order_drafts"]["Row"], "brand" | "document" | "status">;

function groupRateValue(row: PoSlipDocument["rows"][number], columns: PoSlipDocument["columns"], columnId: string) {
  const rateIndex = columns.filter((column) => column.type === "rate").findIndex((column) => column.id === columnId);
  return rateIndex === 0 ? row.rate1 : row.rate2 ?? "";
}

export function readPoSlipDocument(document: Json): PoSlipDocument {
  if (!document || typeof document !== "object" || Array.isArray(document)) throw new Error("This PO document is malformed. Refresh or contact an administrator.");
  const value = document as Record<string, Json>;
  if (!Array.isArray(value.rows) || !Array.isArray(value.rate_headings)) throw new Error("This PO document is missing its rows or rate columns.");
  const rows = value.rows.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("This PO document contains a malformed line.");
    const line = row as Record<string, Json>;
    if ((typeof line.product_id !== "string" && line.manual_only !== true) || typeof line.qty !== "number" || typeof line.name !== "string" || typeof line.sku !== "string" || (typeof line.size !== "string" && line.size !== null)) throw new Error("This PO document contains an incomplete line.");
    return { product_id: typeof line.product_id === "string" ? line.product_id : "", qty: line.qty, name: line.name, sku: line.sku, style: typeof line.style === "string" ? line.style : null, color: typeof line.color === "string" ? line.color : null, size: typeof line.size === "string" ? canonicalizeSizeLabel(line.size) : "", ...(line.record_only === true ? { record_only: true } : {}), ...(line.manual_only === true ? { manual_only: true } : {}), ...(typeof line.manual_id === "string" ? { manual_id: line.manual_id } : {}), rate1: typeof line.rate1 === "string" ? line.rate1 : "", rate2: typeof line.rate2 === "string" ? line.rate2 : "", column_values: line.column_values && typeof line.column_values === "object" && !Array.isArray(line.column_values) ? Object.fromEntries(Object.entries(line.column_values).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {} };
  });
  const headings = value.rate_headings.filter((heading): heading is string => typeof heading === "string").slice(0, 2);
  const rawColumns: unknown[] = Array.isArray(value.columns) ? value.columns : headings.map((heading, index) => ({ id: `rate-${index + 1}`, heading, type: "rate" }));
  const columns = rawColumns.filter((column): column is Record<string, unknown> => Boolean(column) && typeof column === "object" && !Array.isArray(column)).map((column, index) => ({ id: typeof column.id === "string" ? column.id : `column-${index + 1}`, heading: typeof column.heading === "string" ? column.heading : "Details", type: column.type === "detail" ? "detail" as const : "rate" as const }));
  if (!columns.length || columns.filter((column) => column.type === "rate").length > 2 || columns.some((column) => !column.heading.trim())) throw new Error("This PO document has invalid columns. Each heading is required and only two Rate columns are allowed.");
  return { po_no: typeof value.po_no === "string" ? value.po_no : "Draft PO", issue_date: typeof value.issue_date === "string" ? value.issue_date : "", expected_date: typeof value.expected_date === "string" ? value.expected_date : "", issuer: typeof value.issuer === "string" ? value.issuer : "", supplier_address: typeof value.supplier_address === "string" ? value.supplier_address : "", delivery_address: typeof value.delivery_address === "string" ? value.delivery_address : "", terms: typeof value.terms === "string" ? value.terms : "", rate_headings: headings, columns, rows };
}

export function orderedPoSlipSizes(rows: PoSlipDocument["rows"]) {
  const order = ["NA", "2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL"];
  return Array.from(new Set(rows.filter((row) => row.qty > 0).map((row) => canonicalizeSizeLabel(row.size)).filter((size) => order.includes(size))))
    .sort((left, right) => order.indexOf(left) - order.indexOf(right));
}

async function loadKasaLogoDataUrl() {
  try {
    const response = await fetch("/kasa_logo.png", { cache: "force-cache" });
    if (!response.ok) return null;
    const blob = await response.blob();
    const logo = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read KASA logo"));
      reader.onerror = () => reject(reader.error ?? new Error("Unable to read KASA logo"));
      reader.readAsDataURL(blob);
    });
    return logo;
  } catch {
    return null;
  }
}

export async function createPoSlipPdf(draft: PoSlipDraft) {
  const doc = readPoSlipDocument(draft.document);
  const { jsPDF, GState } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const logo = await loadKasaLogoDataUrl();
  const left = 12;
  const right = 198;
  const groups = new Map<string, { name: string; sku: string; style: string; color: string; manual_only: boolean; sizes: Map<string, number>; values: Record<string, string> }>();
  for (const row of doc.rows) {
    const key = row.manual_only ? `manual:${row.manual_id ?? row.name}` : row.sku.trim().toLowerCase();
    const values = Object.fromEntries(doc.columns.map((column) => [column.id, column.type === "rate" ? (doc.columns.filter((item) => item.type === "rate").indexOf(column) === 0 ? row.rate1 : row.rate2 ?? "") : row.column_values?.[column.id] ?? ""]));
    const group = groups.get(key) ?? { name: row.name, sku: row.sku, style: row.style ?? "", color: row.color ?? "", manual_only: row.manual_only === true, sizes: new Map<string, number>(), values };
    if (doc.columns.some((column) => group.values[column.id] !== values[column.id])) throw new Error(`PO column values must match across sizes for SKU ${row.sku}.`);
    group.sizes.set(row.size, (group.sizes.get(row.size) ?? 0) + row.qty);
    groups.set(key, group);
  }
  const sizes = orderedPoSlipSizes(doc.rows);
  const poColumns = doc.columns;
  const tableWidth = right - left;
  const itemWidth = 48;
  const totalWidth = 12;
  const poColumnWidth = poColumns.length ? Math.min(26, Math.max(12, (tableWidth * 0.28) / poColumns.length)) : 0;
  const sizeWidth = sizes.length ? Math.max(1, (tableWidth - itemWidth - totalWidth - poColumns.length * poColumnWidth) / sizes.length) : 0;
  const columns = { item: left, sizeStart: left + itemWidth, total: right - totalWidth - poColumns.length * poColumnWidth, extraStart: right - poColumns.length * poColumnWidth };
  if (!sizes.length) throw new Error("Add a positive quantity to at least one supported size before creating the PO slip.");
  if (logo) pdf.addImage(logo, "PNG", left, 2, 38, 38);
  const companyHeaderX = logo ? left + 40 : 105;
  const companyHeaderAlign = logo ? "left" : "center";
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.text("KASA ENTERPRISES", companyHeaderX, 14, { align: companyHeaderAlign });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); pdf.text("119, J.P. Arcade, 1st Floor, 5th Main Road, Chamrajpet, Bengaluru 560018", companyHeaderX, 20, { align: companyHeaderAlign }); pdf.text("GSTIN 29AAUFK7236J1ZJ", companyHeaderX, 24, { align: companyHeaderAlign });
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.text("PURCHASE ORDER", 105, 33, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9);
  pdf.text(`PO: ${doc.po_no}`, left, 42); pdf.text(`PO date: ${doc.issue_date}`, 110, 42); pdf.text(`Issued by: ${doc.issuer}`, left, 48); pdf.text(`Expected: ${doc.expected_date}`, 110, 48);
  pdf.setFont("helvetica", "bold"); pdf.text("Supplier address", left, 58); pdf.text("Delivery address", 110, 58);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8);
  const supplierLines = pdf.splitTextToSize(doc.supplier_address, 85);
  const deliveryLines = pdf.splitTextToSize(doc.delivery_address, 85);
  const addressLineCount = Math.max(supplierLines.length, deliveryLines.length);
  let addressOffset = 0;
  let addressY = 63;
  while (addressOffset < addressLineCount) {
    const lineCapacity = Math.max(1, Math.floor((270 - addressY) / 3.5));
    const supplierChunk = supplierLines.slice(addressOffset, addressOffset + lineCapacity);
    const deliveryChunk = deliveryLines.slice(addressOffset, addressOffset + lineCapacity);
    pdf.text(supplierChunk, left, addressY); pdf.text(deliveryChunk, 110, addressY);
    addressOffset += lineCapacity;
    if (addressOffset < addressLineCount) {
      pdf.addPage(); addressY = 25;
      pdf.setFont("helvetica", "bold"); pdf.text("Supplier / delivery address continued", left, 18);
      pdf.setFont("helvetica", "normal"); pdf.setFontSize(8);
    } else addressY += Math.max(supplierChunk.length, deliveryChunk.length) * 3.5;
  }
  let y = addressY + 9;
  const header = () => {
    const rateLines = poColumns.map((column) => pdf.splitTextToSize(column.heading, poColumnWidth - 1).length);
    const headerHeight = Math.max(8, ...rateLines.map((count) => count * 3.2 + 3));
    pdf.setFillColor(239, 242, 246); pdf.rect(left, y - 4, tableWidth, headerHeight, "F");
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(6.5); pdf.text("Product", columns.item + 1, y);
    sizes.forEach((size, index) => pdf.text(pdf.splitTextToSize(size, Math.max(2, sizeWidth - 1)), columns.sizeStart + index * sizeWidth + sizeWidth / 2, y, { align: "center" }));
    pdf.text("Total", columns.total + totalWidth / 2, y, { align: "center" });
    poColumns.forEach((column, index) => pdf.text(pdf.splitTextToSize(column.heading, poColumnWidth - 1), columns.extraStart + index * poColumnWidth + poColumnWidth / 2, y, { align: "center" }));
    y += headerHeight;
  };
  if (y > 245) { pdf.addPage(); y = 18; }
  header(); pdf.setFont("helvetica", "normal"); pdf.setFontSize(7);
  for (const group of groups.values()) {
    const label = group.name;
    const labelLines = pdf.splitTextToSize(label, itemWidth - 3);
    const rowHeight = Math.max(8, labelLines.length * 3.5 + 2);
    if (y + rowHeight > 270) { pdf.addPage(); y = 18; header(); pdf.setFont("helvetica", "normal"); pdf.setFontSize(7); }
    pdf.text(labelLines, columns.item + 1, y);
    sizes.forEach((size, index) => { const qty = group.sizes.get(size); if (qty) pdf.text(String(qty), columns.sizeStart + index * sizeWidth + sizeWidth / 2, y, { align: "center" }); });
    const total = Array.from(group.sizes.values()).reduce((sum, qty) => sum + qty, 0);
    pdf.text(String(total), columns.total + 4, y, { align: "center" });
    poColumns.forEach((column, index) => { const value = group.values[column.id]; if (value) pdf.text(pdf.splitTextToSize(value, poColumnWidth - 1), columns.extraStart + index * poColumnWidth + poColumnWidth / 2, y, { align: "center" }); });
    y += rowHeight; pdf.setDrawColor(215); pdf.line(left, y - 2, right, y - 2);
  }
  const totalUnits = doc.rows.reduce((sum, row) => sum + row.qty, 0);
  const rateTotals = poColumns.flatMap((column) => {
    if (column.type !== "rate" || !doc.rows.some((row) => groupRateValue(row, poColumns, column.id).trim())) return [];
    return [{ heading: column.heading, total: doc.rows.reduce((sum, row) => sum + row.qty * (Number(groupRateValue(row, poColumns, column.id)) || 0), 0) }];
  });
  if (y + 12 + rateTotals.length * 5 > 268) { pdf.addPage(); y = 20; }
  pdf.setFont("helvetica", "bold"); pdf.text(`Total units: ${totalUnits}`, left, y + 3);
  rateTotals.forEach(({ heading, total }, index) => pdf.text(`${heading} total: ${total.toFixed(2)}`, right, y + 3 + index * 5, { align: "right" }));
  y += 12;
  if (y > 250) { pdf.addPage(); y = 20; }
  pdf.setFontSize(9); pdf.text("Terms & Conditions", left, y); y += 5; pdf.setFont("helvetica", "normal"); pdf.setFontSize(8);
  for (const line of pdf.splitTextToSize(doc.terms, tableWidth)) { if (y > 278) { pdf.addPage(); y = 18; } pdf.text(line, left, y); y += 4; }
  pdf.setFont("helvetica", "bold"); pdf.text("For Kasa Enterprises", right, Math.min(282, y + 12), { align: "right" }); pdf.setFont("helvetica", "normal"); pdf.text(doc.issuer, right, Math.min(287, y + 19), { align: "right" });
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);
    if (logo) {
      pdf.setGState(new GState({ opacity: 0.07 }));
      pdf.addImage(logo, "PNG", 38, 88, 134, 134);
      pdf.setGState(new GState({ opacity: 1 }));
    }
    if (draft.status !== "CONFIRMED") {
      pdf.setTextColor(225, 225, 225);
      pdf.setFontSize(40);
      pdf.text(draft.status === "RETURNED" ? "RETURNED DRAFT" : "DRAFT", 105, 155, { align: "center", angle: 35 });
      pdf.setTextColor(0, 0, 0);
    }
  }
  return pdf.output("blob") as Blob;
}

export async function downloadPoSlip(draft: PoSlipDraft) {
  const blob = await createPoSlipPdf(draft);
  downloadPoSlipBlob(blob, readPoSlipDocument(draft.document).po_no);
}

export function downloadPoSlipBlob(blob: Blob, poNumber: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${poNumber.replaceAll(" ", "-")}.pdf`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
