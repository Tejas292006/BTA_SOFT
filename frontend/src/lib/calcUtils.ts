import { CutOption, ItemOption } from './workspaceStore';

/**
 * Standard Rate On choices across Finish Offer and Finish Sales Invoice.
 */
export const RATE_ON_OPTIONS = [
  { value: 'METER', label: 'Meter' },
  { value: 'PCS', label: 'Pcs' },
  { value: 'KG', label: 'Kg' },
];

/**
 * Extracts a numeric multiplier from a mathematical cut name
 * (e.g. "1.20", "2.5", "1.20 MTR", "2.20 R.CUT", "6.30 SAREE").
 * Returns null for text-only cuts like "LUMP", "THAN", "FENT", "PCS", or empty strings.
 */
export function extractCutNumericValue(cutStr: string): number | null {
  const trimmed = cutStr.trim();
  if (!trimmed) return null;
  // Reject range expressions like "1-2" or "1.0-1.5"
  if (/^(?:\d+(?:\.\d+)?|\.\d+)\s*[-–]\s*(?:\d|\.)/.test(trimmed)) return null;
  const match = trimmed.match(/^(\d+(?:\.\d+)?|\.\d+)/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Calculates meters = cut * pcs when cut is numeric and pcs > 0.
 */
export function computeMetersFromCutPcs(cutStr: string, pcsStr: string): string | null {
  const cutNum = extractCutNumericValue(cutStr);
  const pcsNum = Number.parseFloat(pcsStr);
  if (cutNum === null || !Number.isFinite(pcsNum) || pcsNum <= 0) return null;
  return (cutNum * pcsNum).toFixed(2);
}

/**
 * Multiplies Rate by the column matching the selected Rate On unit (METER, PIECE, KG).
 */
export function computeAmountByRateOn(
  rateOn: string,
  rate: number,
  pcs: number,
  meters: number,
  kgs: number,
  cdPercent = 0,
): number {
  const upper = rateOn.trim().toUpperCase();
  let base = meters;
  if (upper === 'PCS' || upper === 'PIECE' || upper === 'PIECES') {
    base = pcs;
  } else if (upper === 'KG' || upper === 'KGS' || upper === 'KILOGRAM') {
    base = kgs;
  }
  const factor = cdPercent > 0 ? 1 - cdPercent / 100 : 1;
  return Number((base * rate * factor).toFixed(2));
}

/**
 * Filters Item Master records to only those belonging to the selected Mill / Supplier name.
 */
export function filterItemsBySupplier(
  items: ItemOption[],
  supplierName: string | undefined,
): ItemOption[] {
  const target = (supplierName ?? '').trim().toUpperCase();
  if (!target) return items;
  return items.filter((it) => (it.millName ?? '').trim().toUpperCase() === target);
}

/**
 * Filters Cut Master records to those matching a specific Category (Group Name).
 * Falls back to cuts without a category if none match specifically.
 */
export function filterCutsByCategory(
  cuts: CutOption[],
  categoryName: string | undefined,
): CutOption[] {
  const target = (categoryName ?? '').trim().toUpperCase();
  if (!target) return cuts;
  const matched = cuts.filter(
    (c) => (c.categoryName ?? '').trim().toUpperCase() === target,
  );
  if (matched.length > 0) return matched;
  return cuts.filter((c) => !(c.categoryName ?? '').trim());
}
