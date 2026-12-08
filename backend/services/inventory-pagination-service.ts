export type InventoryPage<T> = {
  data: T[] | null;
  error: unknown | null;
  count?: number | null;
};

export const INVENTORY_PAGE_SIZE = 1000;

export async function fetchAllInventoryPages<T>(
  fetchPage: (start: number, end: number, includeExactCount: boolean) => PromiseLike<InventoryPage<T>>,
  pageSize = INVENTORY_PAGE_SIZE,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new Error("Inventory page size must be a positive integer");
  }

  const rows: T[] = [];
  let totalCount: number | null = null;
  for (let start = 0; ; ) {
    const { data, error, count } = await fetchPage(start, start + pageSize - 1, start === 0);
    if (error) throw error;
    if (count != null) totalCount = count;
    if (totalCount == null) throw new Error("Inventory pagination requires an exact row count");
    const page = data ?? [];
    if (rows.length + page.length > totalCount) {
      throw new Error("Inventory pagination returned more rows than its exact count");
    }
    rows.push(...page);
    if (rows.length >= totalCount) return rows;
    if (page.length === 0) throw new Error("Inventory pagination stopped before all counted rows were read");
    start += page.length;
  }
}
