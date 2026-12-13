"use client";

// ============================================
// Category Client Component
// ============================================
// Client-side sorting and size filtering for category products.
//
// LOGIC FROZEN: sort/size-filter state machine untouched.
// Only presentation changed.
// ============================================

import { useState, useMemo } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ProductCard from "@/components/ui/ProductCard";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";

const SORT_OPTIONS = [
  { label: "Newest", value: "newest" },
  { label: "Price: Low to High", value: "price-asc" },
  { label: "Price: High to Low", value: "price-desc" },
];

interface CategoryProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  hoverImage: string | null;
  isNew: boolean;
  isSoldOut: boolean;
  variantSizes: string[];
}

interface CategoryClientProps {
  categoryName: string;
  categorySlug: string;
  categoryDesc: string;
  products: CategoryProduct[];
  sizes: string[];
}

export default function CategoryClient({
  categoryName,
  categorySlug,
  categoryDesc,
  products,
  sizes,
}: CategoryClientProps) {
  const [sortBy, setSortBy] = useState("newest");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);

  const filteredAndSorted = useMemo(() => {
    let result = [...products];

    // Size filter
    if (selectedSizes.length > 0) {
      result = result.filter((p) =>
        p.variantSizes.some((s) => selectedSizes.includes(s))
      );
    }

    // Sort
    switch (sortBy) {
      case "price-asc":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        result.sort((a, b) => b.price - a.price);
        break;
      case "newest":
      default:
        result.sort(
          (a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)
        );
        break;
    }

    return result;
  }, [products, sortBy, selectedSizes]);

  const toggleSize = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  return (
    <>
      {/* ── Category hero ── */}
      <section className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-volt/[0.06] blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-12 md:py-20">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Shop", href: "/shop" },
              { label: categoryName },
            ]}
          />
          <h1 className="mt-2 font-display text-[clamp(2.75rem,7vw,5.5rem)] uppercase leading-[0.9] tracking-tight text-paper">
            {categoryName}
          </h1>
          {categoryDesc && (
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted md:text-base">
              {categoryDesc}
            </p>
          )}

          {/* Perks */}
          <div className="mt-6 flex flex-wrap gap-3">
            {[
              "All-Day Comfort Fit",
              "Effortless Fresh Look",
              "Easy To Style Silhouettes",
            ].map((perk) => (
              <span
                key={perk}
                className="flex items-center gap-2 border border-line px-3 py-1.5 text-[11px] uppercase tracking-[0.15em] text-muted"
              >
                <span aria-hidden="true" className="h-1 w-1 bg-volt" />
                {perk}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Products ── */}
      <section className="mx-auto max-w-7xl px-4 py-10 md:py-14">
        {/* Toolbar */}
        <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-muted">
              {filteredAndSorted.length}{" "}
              {filteredAndSorted.length === 1 ? "Product" : "Products"}
            </span>

            {/* Size quick-filters */}
            <div className="flex items-center gap-1.5">
              {sizes.map((size) => (
                <button
                  key={size}
                  onClick={() => toggleSize(size)}
                  className={`h-10 min-w-[44px] border px-3 text-xs font-semibold uppercase transition-colors ${
                    selectedSizes.includes(size)
                      ? "border-volt bg-volt font-bold text-bg"
                      : "border-line-strong text-muted hover:border-paper hover:text-paper"
                  }`}
                >
                  {size}
                </button>
              ))}
              {selectedSizes.length > 0 && (
                <button
                  onClick={() => setSelectedSizes([])}
                  className="ml-1 text-[11px] font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort products"
            className="min-h-[44px] border border-line-strong bg-surface px-3 py-2.5 text-xs uppercase tracking-wider text-paper transition-colors focus:border-volt focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Grid */}
        {filteredAndSorted.length > 0 ? (
          <RevealStagger
            key={`${sortBy}-${selectedSizes.join(",")}`}
            gap={0.05}
            className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4"
          >
            {filteredAndSorted.map((product) => (
              <RevealItem key={product.id}>
                <ProductCard
                  id={product.id}
                  name={product.name}
                  slug={product.slug}
                  price={product.price}
                  compareAtPrice={product.compareAtPrice}
                  image={product.image}
                  hoverImage={product.hoverImage}
                  isNew={product.isNew}
                  isSoldOut={product.isSoldOut}
                  category={categoryName}
                  categorySlug={categorySlug}
                />
              </RevealItem>
            ))}
          </RevealStagger>
        ) : (
          /* Empty state */
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <h3 className="text-outline font-display text-[clamp(2.25rem,5vw,4rem)] uppercase leading-none">
              No Matches
            </h3>
            <p className="mt-4 max-w-sm text-sm text-muted">
              Nothing in this size right now. Try removing a filter or two.
            </p>
            <button
              onClick={() => setSelectedSizes([])}
              className="mt-8 border border-volt bg-volt px-6 py-3 text-xs font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
            >
              Clear Filters
            </button>
          </div>
        )}
      </section>
    </>
  );
}
