import type { Database } from "@/backend/types/database-types";
import { buildProductIndex, buildStyleGroups, styleKeyOf, type StockSummaryRow, type StyleGroup } from "@/backend/services/product-group-service";
import { canonicalizeSizeLabel, sortSizes } from "@/backend/services/size-service";

export type CurrentStockRow = Database["public"]["Views"]["current_stock"]["Row"];
type ProductRow = Database["public"]["Tables"]["product_master"]["Row"];

export type CurrentStockCell = {
  product_id: string;
  available: number;
  system_soh: number;
  physical_pending: number;
  blocked: number;
  temp_blocked: number;
  permanent_blocked: number;
  effective_soh: number;
  order_reserved_qty: number;
};

export type CurrentStockMatrixRow = {
  key: string;
  style_key: string;
  location: string;
  product_name: string;
  kasa_sku_code: string;
  brand: string;
  category: string | null;
  style: string | null;
  color: string | null;
  minMrp: number | null;
  maxMrp: number | null;
  minDbPrice: number | null;
  sizes: string[];
  sizeCells: Record<string, CurrentStockCell>;
  totalAvailable: number;
  totalEffectiveSoH: number;
  totalPending: number;
  totalTempBlocked: number;
  totalPermanentBlocked: number;
  totalBlocked: number;
  totalOrderReserved: number;
  styleGroup: StyleGroup | null;
};

function normalizeGroupKey(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function hasVisibleStock(cell: CurrentStockCell) {
  return (
    cell.available > 0 ||
    cell.system_soh > 0 ||
    cell.effective_soh > 0 ||
    cell.physical_pending > 0 ||
    cell.blocked > 0 ||
    cell.temp_blocked > 0 ||
    cell.permanent_blocked > 0
  );
}

export function groupCurrentStockRows(rows: CurrentStockRow[], summaryRows: StockSummaryRow[], products: ProductRow[] = []) {
  const productIndex = buildProductIndex(summaryRows);
  const dbPriceByProductId = new Map(products.map((product) => [product.id, product.db_price] as const));
  const styleGroups = buildStyleGroups(summaryRows);
  const groups = new Map<string, CurrentStockMatrixRow>();

  for (const row of rows) {
    const product = productIndex.get(row.product_id);
    const styleKey = product ? styleKeyOf(product) : `missing|${row.product_id}`;
    const groupKey = `${styleKey}|${normalizeGroupKey(row.location)}`;
    const sizeKey = canonicalizeSizeLabel(product?.size) || "NA";
    const current = groups.get(groupKey);

    if (!current) {
      groups.set(groupKey, {
        key: groupKey,
        style_key: styleKey,
        location: row.location,
        product_name: product?.product_name ?? row.kasa_sku_code,
        kasa_sku_code: product?.kasa_sku_code ?? row.kasa_sku_code,
        brand: product?.brand ?? row.brand,
        category: product?.category ?? row.category,
        style: product?.style ?? row.style,
        color: product?.color ?? row.color,
        minMrp: row.mrp ?? product?.mrp ?? null,
        maxMrp: row.mrp ?? product?.mrp ?? null,
        minDbPrice: dbPriceByProductId.get(row.product_id) ?? null,
        sizes: [],
        sizeCells: {},
        totalAvailable: 0,
        totalEffectiveSoH: 0,
        totalPending: 0,
        totalTempBlocked: 0,
        totalPermanentBlocked: 0,
        totalBlocked: 0,
        totalOrderReserved: 0,
        styleGroup: null
      });
    }

    const target = groups.get(groupKey)!;
    const mrp = row.mrp ?? product?.mrp ?? null;
    if (mrp !== null) {
      target.minMrp = target.minMrp === null ? mrp : Math.min(target.minMrp, mrp);
      target.maxMrp = target.maxMrp === null ? mrp : Math.max(target.maxMrp, mrp);
    }
    const dbPrice = dbPriceByProductId.get(row.product_id) ?? null;
    if (dbPrice !== null) {
      target.minDbPrice = target.minDbPrice === null ? dbPrice : Math.min(target.minDbPrice, dbPrice);
    }
    const nextCell = target.sizeCells[sizeKey] ?? {
      product_id: row.product_id,
      available: 0,
      system_soh: 0,
      physical_pending: 0,
      blocked: 0,
      temp_blocked: 0,
      permanent_blocked: 0,
      effective_soh: 0,
      order_reserved_qty: 0
    };

    nextCell.available += Number(row.available ?? 0);
    nextCell.system_soh += Number(row.system_soh ?? 0);
    nextCell.physical_pending += Number(row.physical_pending ?? 0);
    nextCell.blocked += Number(row.blocked ?? 0);
    nextCell.temp_blocked += Number(row.temp_blocked ?? 0);
    nextCell.permanent_blocked += Number(row.permanent_blocked ?? 0);
    nextCell.effective_soh += Number(row.effective_soh ?? 0);
    nextCell.order_reserved_qty += Number(row.order_reserved_qty ?? 0);

    target.sizeCells[sizeKey] = nextCell;
    target.totalAvailable += Number(row.available ?? 0);
    target.totalEffectiveSoH += Number(row.effective_soh ?? row.system_soh ?? 0);
    target.totalPending += Number(row.physical_pending ?? 0);
    target.totalTempBlocked += Number(row.temp_blocked ?? 0);
    target.totalPermanentBlocked += Number(row.permanent_blocked ?? 0);
    target.totalBlocked += Number(row.blocked ?? 0);
    target.totalOrderReserved += Number(row.order_reserved_qty ?? 0);
  }

  return Array.from(groups.values())
    .map((group) => {
      const visibleSizes = Object.entries(group.sizeCells)
        .filter(([, cell]) => hasVisibleStock(cell))
        .map(([size]) => size);

      return {
        ...group,
        sizes: sortSizes(visibleSizes),
        styleGroup: styleGroups.find((candidate) => candidate.key === group.style_key) ?? null
      };
    })
    .sort((left, right) => {
      const leftProduct = [left.product_name, left.kasa_sku_code].join("|");
      const rightProduct = [right.product_name, right.kasa_sku_code].join("|");
      if (leftProduct !== rightProduct) return leftProduct.localeCompare(rightProduct);
      return left.location.localeCompare(right.location);
    });
}


