// ============================================
// ProductCardSkeleton
// ============================================
// Placeholder shown while a product grid loads. Mirrors ProductCard's exact
// proportions (4:5 image well, two text lines, price row) so the layout does
// not jump when the real cards arrive.
//
// Phase 5 requirement: "Include loading skeletons for product grids."
// Most traffic arrives from Instagram ads on mid-range Android over 4G, where
// the gap between paint and data is long enough to matter.
// ============================================

export default function ProductCardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-xl border border-line bg-surface"
      aria-hidden="true"
    >
      <div className="skeleton aspect-[4/5] w-full" />
      <div className="space-y-2 p-3">
        <div className="skeleton h-3 w-4/5 rounded" />
        <div className="skeleton h-3 w-3/5 rounded" />
        <div className="skeleton mt-3 h-4 w-1/3 rounded" />
      </div>
    </div>
  );
}

/** A full grid of skeletons — matches the storefront's grid breakpoints. */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      role="status"
      aria-label="Loading products"
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
