import { buildStyleGroups, type StockSummaryRow } from "@/backend/services/product-group-service";
import { normalizeSizeKey, sortSizes } from "@/backend/services/size-service";

export type StyleConfig = {
  id: string; kasa_sku_code: string; color: string; style_key: string; min_soh: number; reorder_qty: number;
  size_ratio: Record<string, number>; order_qty_by_size: Record<string, number>; order_qty_is_manual: boolean;
  is_active: boolean; notes: string | null; created_by: string | null;
};
export type UnderproductionBatch = { poNo: string | null; expectedDate: string | null; created_at: string; sizes: Record<string, number> };
export const SIZE_HEALTH_LEVELS = { HEALTHY: 0, SOFT_WARNING: 1, AVAILABLE_STOCK_WARNING: 2, HARD_WARNING: 3 } as const;
export type SizeHealthLevel = (typeof SIZE_HEALTH_LEVELS)[keyof typeof SIZE_HEALTH_LEVELS];
export type SizeHealthDetail = {
  size: string; productId: string; idealSizeQty: number; stage1Soh: number; productionQty: number;
  availableCoveragePct: number | null; sohPlusUpCoveragePct: number | null; sohPlusUpLevel: SizeHealthLevel;
  level: SizeHealthLevel; suggestedOrderQty: number; orderQty: number; underproduction: UnderproductionBatch[];
  stock: { esteem: number; esteemBlock: number; brand: number; brandBlock: number; factory: number; factoryBlock: number };
};
export type StyleHealthRow = {
  key: string; brand: string; category: string | null; kasaSkuCode: string; productName: string; style: string | null; color: string | null;
  totalStage1Soh: number; totalStage1SohPlusUp: number; minSoh: number; reorderQty: number; idealQtyTotal: number; sizeRatio: Record<string, number>; sizeRatioString: string;
  orderQtyIsManual: boolean; orderQtyBySize: Record<string, number>; suggestedOrderQtyTotal: number; orderQtyTotal: number;
  status: PlanningStatus; details: SizeHealthDetail[]; configured: boolean;
};
export type ProductionBatchForPlanning = { id: string; product_id: string; po_no: string | null; expected_date: string | null; qty_remaining: number; status: string; created_at: string };
export type PlanningWarehouseStock = { product_id: string; location: string; include_in_size_health: boolean; effective_soh: number };

export function idealSizeQtyFor(minSoh: number, pct: number) { return Math.round(Math.max(0, minSoh) * Math.max(0, pct) / 100); }
export function suggestedOrderQtyForSize(idealSizeQty: number, stage1Soh: number, productionQty = 0) {
  return Math.max(0, idealSizeQty - Math.max(0, stage1Soh) - Math.max(0, productionQty));
}
export function encodeSizeRatio(sizes: string[], ratio: Record<string, number>) { return sortSizes(sizes).map((size) => String(ratio[normalizeSizeKey(size)] ?? 0)).join(":"); }
export function decodeSizeRatio(sizes: string[], text: string) {
  const values = text.split(":").map((value) => Number(value.trim()));
  return Object.fromEntries(sortSizes(sizes).map((size, index) => [normalizeSizeKey(size), Number.isFinite(values[index]) ? Math.max(0, values[index]) : 0]));
}
export function computeSizeLevel(coveragePct: number): SizeHealthLevel {
  if (coveragePct >= 0.5) return SIZE_HEALTH_LEVELS.HEALTHY;
  if (coveragePct >= 0.3) return SIZE_HEALTH_LEVELS.AVAILABLE_STOCK_WARNING;
  return SIZE_HEALTH_LEVELS.HARD_WARNING;
}
export function computeSohPlusUpLevel(coveragePct: number): SizeHealthLevel {
  if (coveragePct >= 0.7) return SIZE_HEALTH_LEVELS.HEALTHY;
  if (coveragePct >= 0.5) return SIZE_HEALTH_LEVELS.AVAILABLE_STOCK_WARNING;
  return SIZE_HEALTH_LEVELS.HARD_WARNING;
}
export type PlanningStatus = "CRITICAL_SIZE_CUT_ISSUE" | "STOCK_REPLENISHMENT_NEEDED" | "SIZE_CUT_ISSUE" | "HEALTHY" | "NOT_CONFIGURED";
export function rollupStatus(details: SizeHealthDetail[], minSoh: number, totalSohPlusUp: number): PlanningStatus {
  if (minSoh > 0 && totalSohPlusUp <= minSoh) return "STOCK_REPLENISHMENT_NEEDED";
  if (details.some((detail) => detail.sohPlusUpLevel === SIZE_HEALTH_LEVELS.HARD_WARNING)) return "CRITICAL_SIZE_CUT_ISSUE";
  return Math.max(0, ...details.map((detail) => detail.sohPlusUpLevel)) > SIZE_HEALTH_LEVELS.HEALTHY ? "SIZE_CUT_ISSUE" : "HEALTHY";
}
function ratioFor(config: StyleConfig, size: string) { return Number(config.size_ratio?.[normalizeSizeKey(size)] ?? config.size_ratio?.[size] ?? 0); }
function normalizeSizeRecord(values: Record<string, number>) {
  return Object.fromEntries(Object.entries(values ?? {}).map(([size, value]) => [normalizeSizeKey(size), Number(value) || 0]));
}

export function buildSizeHealthRows(summaryRows: StockSummaryRow[], configs: StyleConfig[], productionBatches: ProductionBatchForPlanning[] = [], warehouseRows?: PlanningWarehouseStock[]): StyleHealthRow[] {
  const configByKey = new Map(configs.filter((config) => config.is_active).map((config) => [config.style_key, config]));
  const planningStockByProduct = new Map<string, number>();
  if (warehouseRows) for (const warehouse of warehouseRows) {
    if (!warehouse.include_in_size_health || warehouse.location === "PRODUCTION") continue;
    planningStockByProduct.set(warehouse.product_id, (planningStockByProduct.get(warehouse.product_id) ?? 0) + Math.max(0, Number(warehouse.effective_soh) || 0));
  }
  const planningStock = (variant: StockSummaryRow) => warehouseRows
    ? planningStockByProduct.get(variant.product_id) ?? 0
    : Number(variant.kasa_available ?? 0) + Number(variant.brand_available ?? 0) + Number(variant.factory_available ?? 0);
  const pending = productionBatches.filter((batch) => batch.status === "PENDING" && batch.qty_remaining > 0).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const pendingQtyByProductId = new Map<string, number>();
  for (const batch of pending) pendingQtyByProductId.set(batch.product_id, (pendingQtyByProductId.get(batch.product_id) ?? 0) + Number(batch.qty_remaining));
  return buildStyleGroups(summaryRows).map((group) => {
    const config = configByKey.get(group.key);
    const baseVariants = group.variants;
    const totalStage1Soh = baseVariants.reduce((n, v) => n + planningStock(v), 0);
    const totalUp = baseVariants.reduce((n, v) => n + (pendingQtyByProductId.get(v.product_id) ?? 0), 0);
    const base = { key: group.key, brand: group.brand, category: group.category, kasaSkuCode: group.kasa_sku_code, productName: group.product_name, style: group.style, color: group.color };
    const productIdToSize = new Map(baseVariants.map((v) => [v.product_id, normalizeSizeKey(v.size)]));
    const poGroups = new Map<string, UnderproductionBatch>();
    for (const batch of pending) {
      const size = productIdToSize.get(batch.product_id);
      if (size === undefined) continue;
      const key = `${batch.po_no ?? ""}|${batch.expected_date ?? ""}`;
      if (!poGroups.has(key)) poGroups.set(key, { poNo: batch.po_no, expectedDate: batch.expected_date, created_at: batch.created_at, sizes: {} });
      const group = poGroups.get(key)!;
      group.sizes[size] = (group.sizes[size] ?? 0) + batch.qty_remaining;
    }
    const groupedUnderproduction = Array.from(poGroups.values());
    if (!config) {
      const details = totalUp > 0 ? baseVariants.map((variant) => {
        const size = normalizeSizeKey(variant.size);
        return {
          size, productId: variant.product_id, idealSizeQty: 0,
          stage1Soh: planningStock(variant),
          productionQty: pendingQtyByProductId.get(variant.product_id) ?? 0,
          availableCoveragePct: null, sohPlusUpCoveragePct: null, sohPlusUpLevel: SIZE_HEALTH_LEVELS.HEALTHY,
          level: SIZE_HEALTH_LEVELS.HEALTHY, suggestedOrderQty: 0, orderQty: 0, underproduction: groupedUnderproduction,
          stock: { esteem: Number(variant.kasa_soh ?? 0), esteemBlock: Number(variant.kasa_blocked ?? 0), brand: Number(variant.brand_soh ?? 0), brandBlock: Number(variant.brand_blocked ?? 0), factory: Number(variant.factory_soh ?? 0), factoryBlock: Number(variant.factory_blocked ?? 0) }
        };
      }).sort((a, b) => sortSizes([a.size, b.size]).indexOf(a.size) - sortSizes([a.size, b.size]).indexOf(b.size)) : [];
      return { ...base, totalStage1Soh, totalStage1SohPlusUp: totalStage1Soh + totalUp, minSoh: 0, reorderQty: 0, idealQtyTotal: 0, sizeRatio: {}, sizeRatioString: "", orderQtyIsManual: false, orderQtyBySize: {}, suggestedOrderQtyTotal: 0, orderQtyTotal: 0, status: "NOT_CONFIGURED" as const, details, configured: false };
    }
    const normalizedSizeRatio = normalizeSizeRecord(config.size_ratio);
    const rawOrderQty = config.order_qty_by_size as unknown;
    const orderQtyMap = typeof rawOrderQty === "number" ? { [normalizeSizeKey(baseVariants[0]?.size ?? "")]: rawOrderQty } : normalizeSizeRecord(config.order_qty_by_size);
    const idealQtyTotal = totalStage1Soh + totalUp <= config.min_soh ? Number(config.reorder_qty ?? 0) + totalStage1Soh + totalUp : totalStage1Soh + totalUp;
    const details = baseVariants.map((variant) => {
      const size = normalizeSizeKey(variant.size); const normalized = size; const stage1Soh = planningStock(variant);
      const idealSizeQty = idealSizeQtyFor(idealQtyTotal, Number(normalizedSizeRatio[normalized] ?? ratioFor(config, size))); const productionQty = pendingQtyByProductId.get(variant.product_id) ?? 0;
      const availableCoveragePct = idealSizeQty ? stage1Soh / idealSizeQty : null; const sohPlusUpCoveragePct = idealSizeQty ? (stage1Soh + productionQty) / idealSizeQty : null;
      const level = idealSizeQty ? computeSizeLevel(availableCoveragePct ?? 0) : SIZE_HEALTH_LEVELS.HEALTHY;
      const suggestedOrderQty = suggestedOrderQtyForSize(idealSizeQty, stage1Soh, productionQty);
      const hasManualOrderQty = Object.prototype.hasOwnProperty.call(orderQtyMap, normalized);
      const orderQty = hasManualOrderQty ? Number(orderQtyMap[normalized]) || 0 : suggestedOrderQty;
      return { size, productId: variant.product_id, idealSizeQty, stage1Soh, productionQty, availableCoveragePct, sohPlusUpCoveragePct, sohPlusUpLevel: sohPlusUpCoveragePct === null ? SIZE_HEALTH_LEVELS.HEALTHY : computeSohPlusUpLevel(sohPlusUpCoveragePct), level, suggestedOrderQty, orderQty, underproduction: groupedUnderproduction, stock: { esteem: Number(variant.kasa_soh ?? 0), esteemBlock: Number(variant.kasa_blocked ?? 0), brand: Number(variant.brand_soh ?? 0), brandBlock: Number(variant.brand_blocked ?? 0), factory: Number(variant.factory_soh ?? 0), factoryBlock: Number(variant.factory_blocked ?? 0) } };
    }).sort((a, b) => sortSizes([a.size, b.size]).indexOf(a.size) - sortSizes([a.size, b.size]).indexOf(b.size));
    const status = rollupStatus(details, config.min_soh, totalStage1Soh + totalUp);
    return { ...base, totalStage1Soh, totalStage1SohPlusUp: totalStage1Soh + totalUp, minSoh: config.min_soh, reorderQty: Number(config.reorder_qty ?? 0), idealQtyTotal, sizeRatio: normalizedSizeRatio, sizeRatioString: encodeSizeRatio(details.map((detail) => detail.size), normalizedSizeRatio), orderQtyIsManual: config.order_qty_is_manual, orderQtyBySize: orderQtyMap, suggestedOrderQtyTotal: details.reduce((n, detail) => n + detail.suggestedOrderQty, 0), orderQtyTotal: details.reduce((n, detail) => n + detail.orderQty, 0), status, details, configured: true };
  });
}
