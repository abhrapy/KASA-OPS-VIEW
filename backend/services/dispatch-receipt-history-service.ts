import type { Json } from "@/backend/types/database-types";

export type TransferReceiptReviewHistoryRow = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rows: Json;
  submitted_by: string | null;
  submitted_at: string;
  approved_by: string | null;
  approved_at: string | null;
  rejected_by: string | null;
  rejected_at: string | null;
  remarks: string | null;
  rejection_remarks: string | null;
};

export type TransferReceiptHistoryEvent = {
  id: string;
  event_type: "RECEIPT_SUBMITTED" | "RECEIPT_APPROVED" | "RECEIPT_REJECTED";
  event_at: string;
  actor: string | null;
  remarks: string | null;
  qty: number;
};

function receiptRows(review: TransferReceiptReviewHistoryRow) {
  if (!Array.isArray(review.rows)) return [];
  return review.rows.flatMap((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return [];
    const item = row as Record<string, Json>;
    return typeof item.qty === "number" && Number.isInteger(item.qty) && item.qty > 0
      ? [{ product_id: typeof item.product_id === "string" ? item.product_id : null, qty: item.qty }]
      : [];
  });
}

/**
 * Convert the current review row into auditable milestones. Review quantities
 * are posted only on approval; the submitted event is explicitly a proposal.
 */
export function buildTransferReceiptHistoryEvents(
  reviews: TransferReceiptReviewHistoryRow[],
  productIds?: ReadonlySet<string>
): TransferReceiptHistoryEvent[] {
  const events: TransferReceiptHistoryEvent[] = [];
  for (const review of reviews) {
    const quantities = receiptRows(review).filter((row) => !productIds || (row.product_id && productIds.has(row.product_id)));
    if (productIds && quantities.length === 0) continue;
    const qty = quantities.reduce((sum, row) => sum + row.qty, 0);

    events.push({
      id: `${review.id}:submitted`,
      event_type: "RECEIPT_SUBMITTED",
      event_at: review.submitted_at,
      actor: review.submitted_by,
      remarks: review.remarks,
      qty,
    });

    if (review.status === "APPROVED" && review.approved_at) {
      events.push({
        id: `${review.id}:approved`,
        event_type: "RECEIPT_APPROVED",
        event_at: review.approved_at,
        actor: review.approved_by,
        remarks: "Executive approved receipt; stock was posted at the destination.",
        qty,
      });
    } else if (review.status === "REJECTED" && review.rejected_at) {
      events.push({
        id: `${review.id}:rejected`,
        event_type: "RECEIPT_REJECTED",
        event_at: review.rejected_at,
        actor: review.rejected_by,
        remarks: review.rejection_remarks,
        qty,
      });
    }
  }
  return events.sort((left, right) => left.event_at.localeCompare(right.event_at) || left.id.localeCompare(right.id));
}

export function transferReceiptHistoryLabel(eventType: TransferReceiptHistoryEvent["event_type"]) {
  switch (eventType) {
    case "RECEIPT_SUBMITTED": return "Warehouse submitted receipt for Executive review; stock awaits approval";
    case "RECEIPT_APPROVED": return "Executive approved receipt";
    case "RECEIPT_REJECTED": return "Executive rejected receipt";
  }
}
