/**
 * Compatibility barrel for inventory and stock React Query hooks.
 * Import from a domain service for new consumers; existing imports can migrate
 * incrementally without changing query keys or cache invalidation behavior.
 */
export * from "@/backend/services/inventory-query-shared-service";
export * from "@/backend/services/stock-query-service";
export * from "@/backend/services/stock-block-service";
export * from "@/backend/services/inventory-inward-service";
export * from "@/backend/services/legacy-stock-dispatch-service";
export * from "@/backend/services/production-query-service";
