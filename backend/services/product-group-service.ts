import type { Database } from "@/backend/types/database-types";
import { sizeRank, sortSizes } from "@/backend/services/size-service";

export type StockSummaryRow = Database["public"]["Views"]["stock_summary"]["Row"];

export type StyleGroup = {
  key: string;
  kasa_sku_code: string;
  color: string | null;
  brand: string;
  category: string | null;
  style: string | null;
  product_name: string;
  variants: StockSummaryRow[];
  sizes: string[];
};

function normalizeKeyPart(value: string | null | undefined) {
  return value?.trim() ?? "";
}

export function styleKeyOf(row: Pick<StockSummaryRow, "kasa_sku_code" | "color">) {
  return `${normalizeKeyPart(row.kasa_sku_code)}|${normalizeKeyPart(row.color)}`;
}

export function buildProductIndex(summaryRows: StockSummaryRow[]) {
  return new Map(summaryRows.map((row) => [row.product_id, row] as const));
}

export function buildStyleGroups(summaryRows: StockSummaryRow[]) {
  const groups = new Map<string, StyleGroup>();

  for (const row of summaryRows) {
    const key = styleKeyOf(row);
    const current = groups.get(key);

    if (!current) {
      groups.set(key, {
        key,
        kasa_sku_code: row.kasa_sku_code,
        color: row.color,
        brand: row.brand,
        category: row.category,
        style: row.style,
        product_name: row.product_name,
        variants: [row],
        sizes: []
      });
      continue;
    }

    current.variants.push(row);
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      variants: group.variants.sort((left, right) => sizeRank(left.size) - sizeRank(right.size)),
      sizes: sortSizes(group.variants.map((variant) => variant.size))
    }))
    .sort((left, right) =>
      [left.product_name, left.kasa_sku_code, left.color ?? ""].join("|").localeCompare([right.product_name, right.kasa_sku_code, right.color ?? ""].join("|"))
    );
}


