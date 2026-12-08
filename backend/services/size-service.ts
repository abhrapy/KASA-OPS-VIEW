export const SIZE_ORDER = [
  "NA",
  "2XS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
  "6XL",
  "7XL"
] as const;

export const APPAREL_SIZE_OPTIONS = SIZE_ORDER.filter((size) => size !== "NA");
export const PRIMARY_APPAREL_SIZE_COLUMNS = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"] as const;
export const COLLAPSED_APPAREL_SIZE_COLUMNS = ["2XS", "5XL", "6XL", "7XL"] as const;

const SIZE_ALIASES: Record<string, string> = {
  XXS: "2XS",
  XXL: "2XL",
  XXXL: "3XL",
  XXXXL: "4XL",
  XXXXXL: "5XL",
  XXXXXXL: "6XL",
  XXXXXXXL: "7XL"
};

const ALPHA_SIZE_RANKS = new Map<string, number>(SIZE_ORDER.map((size, index) => [size, index] as const));
const COLLAPSED_SIZE_SET = new Set<string>(COLLAPSED_APPAREL_SIZE_COLUMNS);

type SizeSortBucket = 0 | 1 | 2 | 3;

export function canonicalizeSizeLabel(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return "";
  const normalized = trimmed.toUpperCase();
  return SIZE_ALIASES[normalized] ?? (ALPHA_SIZE_RANKS.has(normalized) ? normalized : trimmed);
}

export function normalizeSizeKey(value: string | null | undefined) {
  return canonicalizeSizeLabel(value).toUpperCase();
}

export function isCollapsedApparelSize(value: string | null | undefined) {
  return COLLAPSED_SIZE_SET.has(normalizeSizeKey(value));
}

function sizeSortInfo(value: string | null | undefined) {
  const normalized = normalizeSizeKey(value);

  if (!normalized) {
    return { bucket: 0 as SizeSortBucket, rank: 0, text: "NA" };
  }

  const fixedRank = ALPHA_SIZE_RANKS.get(normalized);
  if (fixedRank !== undefined) {
    return { bucket: 0 as SizeSortBucket, rank: fixedRank, text: normalized };
  }

  if (/^\d+(?:\.\d+)?$/.test(normalized)) {
    return { bucket: 1 as SizeSortBucket, rank: Number(normalized), text: normalized };
  }

  return { bucket: 2 as SizeSortBucket, rank: Number.MAX_SAFE_INTEGER, text: normalized };
}

export function sizeRank(value: string | null | undefined) {
  const info = sizeSortInfo(value);
  return info.bucket * 1000 + info.rank;
}

export function sortSizes(values: Array<string | null | undefined>) {
  const unique = Array.from(new Set(values.map((value) => canonicalizeSizeLabel(value))));

  return unique.sort((left, right) => {
    const leftInfo = sizeSortInfo(left);
    const rightInfo = sizeSortInfo(right);

    if (leftInfo.bucket !== rightInfo.bucket) return leftInfo.bucket - rightInfo.bucket;
    if (leftInfo.bucket === 0 || leftInfo.bucket === 1) {
      if (leftInfo.rank !== rightInfo.rank) return leftInfo.rank - rightInfo.rank;
    }
    return leftInfo.text.localeCompare(rightInfo.text);
  });
}

export function getSizeColumnGroups(values: Array<string | null | undefined>) {
  const observed = sortSizes(values);
  const hasApparelSizes = observed.some((size) => ALPHA_SIZE_RANKS.has(normalizeSizeKey(size)) && size !== "NA");
  if (!hasApparelSizes) return { primary: observed, additional: [] as string[] };

  const primary = sortSizes([
    ...PRIMARY_APPAREL_SIZE_COLUMNS,
    ...observed.filter((size) => !isCollapsedApparelSize(size))
  ]);
  const additional = sortSizes([
    ...COLLAPSED_APPAREL_SIZE_COLUMNS,
    ...observed.filter(isCollapsedApparelSize)
  ]);
  return { primary, additional };
}

export function formatSizeLabel(value: string | null | undefined) {
  return canonicalizeSizeLabel(value) || "NA";
}
