"use client";

// ============================================
// Shop Client Component
// ============================================
// Client-side filtering, sorting, and pagination.
// Receives pre-fetched products from the server component.
//
// LOGIC FROZEN: filter/sort/pagination state machine is untouched.
// Only presentation changed.
// ============================================

import { useState, useMemo } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ProductCard from "@/components/ui/ProductCard";
import FilterSidebar, {
  type FilterState,
} from "@/components/ui/FilterSidebar";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";
import type { ShopProduct } from "./page";

const PRODUCTS_PER_PAGE = 12;

interface ShopClientProps {
  collection?: string;
  products: ShopProduct[];
  categoryOptions: { label: string; value: string; count: number }[];
  sizeOptions: { label: string; value: string }[];
  colorOptions: { label: string; value: string }[];
}

export default function ShopClient({
  collection,
  products,
  categoryOptions,
  sizeOptions,
  colorOptions,
}: ShopClientProps) {
  const [filters, setFilters] = useState<FilterState>({
    category: null,
    sizes: [],
    colors: [],
    priceRange: null,
    sortBy: "newest",
  });
  const [currentPage, setCurrentPage] = useState(1);

  // Filter products
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Category filter
    if (filters.category) {
      result = result.filter((p) => p.categorySlug === filters.category);
    }

    // Size filter
    if (filters.sizes.length > 0) {
      result = result.filter((p) =>
        p.variantSizes.some((s) => filters.sizes.includes(s))
      );
    }

    // Color filter
    if (filters.colors.length > 0) {
      result = result.filter((p) =>
        p.variantColors.some((c) => filters.colors.includes(c))
      );
    }

    // Price range filter
    if (filters.priceRange) {
      const [min, max] = filters.priceRange;
      result = result.filter((p) => p.price >= min && p.price <= max);
    }

    // Sort
    switch (filters.sortBy) {
      case "price-asc":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        result.sort((a, b) => b.price - a.price);
        break;
      case "bestselling":
        result.sort(
          (a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0)
        );
        break;
      case "newest":
      default:
        result.sort(
          (a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)
        );
        break;
    }

    return result;
  }, [filters, products]);

  // Pagination
  const totalPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * PRODUCTS_PER_PAGE,
    currentPage * PRODUCTS_PER_PAGE
  );

  // Reset page when filters change
  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const pageBtn = (active: boolean, disabled = false) =>
    `flex h-11 min-w-[44px] items-center justify-center border px-3 text-xs font-semibold uppercase transition-colors ${
      active
        ? "border-volt bg-volt font-bold text-bg"
        : disabled
          ? "border-line text-faint opacity-50"
          : "border-line-strong text-muted hover:border-volt hover:text-volt"
    }`;

  return (
    <>
      {/* ── Editorial header band ── */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-10 md:py-16">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Shop" },
            ]}
          />
          <h1 className="mt-2 font-display text-[clamp(2.75rem,7vw,5.5rem)] uppercase leading-[0.9] tracking-tight text-paper">
            {collection === "new" ? "New arrivals" : collection === "bestsellers" ? "Top picks" : "All products"}
          </h1>
          <p className="mt-3 text-[11px] uppercase tracking-[0.25em] text-muted">
            {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "Product" : "Products"}
          </p>
        </div>
      </section>

      {/* ── Main content ── */}
      <section className="mx-auto max-w-7xl px-4 py-10 md:py-14">
        {/* Mobile filter + count bar */}
        <div className="mb-6 flex items-center justify-between lg:hidden">
          <span className="text-[11px] uppercase tracking-[0.2em] text-muted">
            {filteredProducts.length} Products
          </span>
          <FilterSidebar
            categories={categoryOptions}
            sizes={sizeOptions}
            colors={colorOptions}
            filters={filters}
            onFilterChange={handleFilterChange}
            productCount={filteredProducts.length}
            mobileOnly
          />
        </div>

        <div className="flex gap-8">
          {/* Desktop filter rail */}
          <FilterSidebar
            categories={categoryOptions}
            sizes={sizeOptions}
            colors={colorOptions}
            filters={filters}
            onFilterChange={handleFilterChange}
            productCount={filteredProducts.length}
            desktopOnly
          />

          {/* Product grid */}
          <div className="min-w-0 flex-1">
            {paginatedProducts.length > 0 ? (
              <>
                <RevealStagger
                  key={`${JSON.stringify(filters)}-${currentPage}`}
                  gap={0.05}
                  className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4"
                >
                  {paginatedProducts.map((product) => (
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
                        categorySlug={product.categorySlug}
                      />
                    </RevealItem>
                  ))}
                </RevealStagger>

                {/* Pagination */}
                {totalPages > 1 && (
                  <nav
                    aria-label="Pagination"
                    className="mt-14 flex items-center justify-center gap-2"
                  >
                    <button
                      onClick={() =>
                        setCurrentPage((p) => Math.max(1, p - 1))
                      }
                      disabled={currentPage <= 1}
                      className={pageBtn(false, currentPage <= 1)}
                      aria-label="Previous page"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="square" d="M15 19l-7-7 7-7" />
                      </svg>
                      <span className="hidden sm:inline">Prev</span>
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                      (page) => (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page)}
                          className={pageBtn(currentPage === page)}
                          aria-current={
                            currentPage === page ? "page" : undefined
                          }
                        >
                          {page}
                        </button>
                      )
                    )}

                    <button
                      onClick={() =>
                        setCurrentPage((p) =>
                          Math.min(totalPages, p + 1)
                        )
                      }
                      disabled={currentPage >= totalPages}
                      className={pageBtn(false, currentPage >= totalPages)}
                      aria-label="Next page"
                    >
                      <span className="hidden sm:inline">Next</span>
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="square" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </nav>
                )}
              </>
            ) : (
              /* Empty state */
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <h3 className="text-outline font-display text-[clamp(2.5rem,6vw,4.5rem)] uppercase leading-none">
                  Nothing Found
                </h3>
                <p className="mt-4 max-w-sm text-sm text-muted">
                  No products match these filters. Loosen up and try again —
                  the right piece is waiting.
                </p>
                <button
                  onClick={() =>
                    handleFilterChange({
                      category: null,
                      sizes: [],
                      colors: [],
                      priceRange: null,
                      sortBy: "newest",
                    })
                  }
                  className="mt-8 border border-volt bg-volt px-6 py-3 text-xs font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
                >
                  Reset All Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
