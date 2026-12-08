import { format } from "date-fns";

export function formatCurrency(value: number | null | undefined) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2
  }).format(value ?? 0);
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  return format(date, "dd MMM yyyy");
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  return format(date, "dd MMM yyyy, HH:mm");
}
