// ============================================
// SKU generation
// ============================================
// Shared between the product create and update routes so the two cannot drift.
//
// Replaces `${slug}-${v.size}-${Date.now()}`, which had two defects:
//   1. `size` is null on jewellery → produced "PRODUCT--1736…"
//   2. `Date.now()` is identical across a synchronous .map(), so a product
//      with two option variants and no manual SKUs generated the SAME string
//      twice and hit the `sku @unique` constraint as a 500.
// The row index makes each generated SKU unique within one save.
// ============================================

export function buildSku(
  slug: string,
  variant: { sku?: string | null; optionValue?: string | null },
  index: number
): string {
  const manual = variant.sku?.trim();
  if (manual) return manual.toUpperCase();

  const option = variant.optionValue?.trim();
  const suffix = option
    ? option.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    : String(index + 1);

  return `${slug}-${suffix}`.toUpperCase().replace(/-{2,}/g, "-");
}
