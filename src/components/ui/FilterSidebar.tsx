"use client";

// ============================================
// FilterSidebar Component
// ============================================
// Shop page filter panel — Category, Size, Color, Price Range, Sort By.
// Desktop: sticky rail. Mobile: slide-in drawer with filter button.
//
// API FROZEN: FilterState shape + all props are consumed by ShopClient.
// Only presentation changed.
// ============================================

import { useState, useEffect } from "react";

export interface FilterState {
  category: string | null;
  sizes: string[];
  colors: string[];
  priceRange: [number, number] | null; // in paise
  sortBy: string;
}

interface FilterOption {
  label: string;
  value: string;
  count?: number;
}

interface FilterSidebarProps {
  categories: FilterOption[];
  sizes: FilterOption[];
  colors: FilterOption[];
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  productCount: number;
  mobileOnly?: boolean;
  desktopOnly?: boolean;
}

const SORT_OPTIONS = [
  { label: "Newest", value: "newest" },
  { label: "Price: Low to High", value: "price-asc" },
  { label: "Price: High to Low", value: "price-desc" },
  { label: "Bestselling", value: "bestselling" },
];

const PRICE_RANGES: { label: string; value: [number, number] }[] = [
  { label: "Under ₹799", value: [0, 79900] },
  { label: "₹799 – ₹999", value: [79900, 99900] },
  { label: "₹999 – ₹1,499", value: [99900, 149900] },
  { label: "Over ₹1,499", value: [149900, 999900] },
];

export default function FilterSidebar({
  categories,
  sizes,
  colors,
  filters,
  onFilterChange,
  productCount,
  mobileOnly = false,
  desktopOnly = false,
}: FilterSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Close mobile drawer on escape
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEsc);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const toggleSize = (size: string) => {
    const newSizes = filters.sizes.includes(size)
      ? filters.sizes.filter((s) => s !== size)
      : [...filters.sizes, size];
    onFilterChange({ ...filters, sizes: newSizes });
  };

  const toggleColor = (color: string) => {
    const newColors = filters.colors.includes(color)
      ? filters.colors.filter((c) => c !== color)
      : [...filters.colors, color];
    onFilterChange({ ...filters, colors: newColors });
  };

  const setCategory = (cat: string | null) => {
    onFilterChange({ ...filters, category: cat });
  };

  const setPriceRange = (range: [number, number] | null) => {
    onFilterChange({ ...filters, priceRange: range });
  };

  const setSortBy = (sort: string) => {
    onFilterChange({ ...filters, sortBy: sort });
  };

  const clearAll = () => {
    onFilterChange({
      category: null,
      sizes: [],
      colors: [],
      priceRange: null,
      sortBy: "newest",
    });
  };

  const activeFilterCount =
    (filters.category ? 1 : 0) +
    filters.sizes.length +
    filters.colors.length +
    (filters.priceRange ? 1 : 0);

  const groupLabel =
    "mb-3 block text-[10px] font-bold uppercase tracking-[0.25em] text-faint";
  const listBtn = (active: boolean) =>
    `flex w-full items-center justify-between border-l-2 px-3 py-2 text-left text-sm transition-colors ${
      active
        ? "border-volt bg-volt-dim font-semibold text-volt"
        : "border-transparent text-muted hover:border-line-strong hover:text-paper"
    }`;

  const filterContent = (
    <div className="space-y-8">
      {/* Product count + Clear */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.2em] text-muted">
          {productCount} {productCount === 1 ? "Product" : "Products"}
        </span>
        {activeFilterCount > 0 && (
          <button
            onClick={clearAll}
            className="text-[11px] font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
          >
            Reset ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Sort By */}
      <div>
        <span className={groupLabel}>Sort By</span>
        <select
          value={filters.sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="min-h-[44px] w-full border border-line-strong bg-surface px-3 py-2.5 text-xs uppercase tracking-wider text-paper transition-colors focus:border-volt focus:outline-none"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Category */}
      {categories.length > 0 && (
        <div>
          <span className={groupLabel}>Category</span>
          <div className="space-y-0.5">
            <button
              onClick={() => setCategory(null)}
              className={listBtn(!filters.category)}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setCategory(cat.value)}
                className={listBtn(filters.category === cat.value)}
              >
                <span>{cat.label}</span>
                {cat.count !== undefined && (
                  <span className="text-[10px] text-faint">{cat.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Size */}
      {sizes.length > 0 && (
        <div>
          <span className={groupLabel}>Size</span>
          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => (
              <button
                key={size.value}
                onClick={() => toggleSize(size.value)}
                className={`h-10 min-w-[44px] border px-3 text-xs font-semibold uppercase transition-colors ${
                  filters.sizes.includes(size.value)
                    ? "border-volt bg-volt font-bold text-bg"
                    : "border-line-strong text-muted hover:border-paper hover:text-paper"
                }`}
              >
                {size.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Color */}
      {colors.length > 0 && (
        <div>
          <span className={groupLabel}>Color</span>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color.value}
                onClick={() => toggleColor(color.value)}
                className={`border px-3 py-1.5 text-xs transition-colors ${
                  filters.colors.includes(color.value)
                    ? "border-volt bg-volt-dim font-semibold text-volt"
                    : "border-line text-muted hover:border-line-strong hover:text-paper"
                }`}
              >
                {color.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Price Range */}
      <div>
        <span className={groupLabel}>Price Range</span>
        <div className="space-y-0.5">
          <button
            onClick={() => setPriceRange(null)}
            className={listBtn(!filters.priceRange)}
          >
            All Prices
          </button>
          {PRICE_RANGES.map((range, i) => (
            <button
              key={i}
              onClick={() => setPriceRange(range.value)}
              className={listBtn(
                !!filters.priceRange &&
                  filters.priceRange[0] === range.value[0] &&
                  filters.priceRange[1] === range.value[1]
              )}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const mobileDrawer = isOpen && (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        className="absolute inset-0 bg-bg/80 backdrop-blur-sm"
        onClick={() => setIsOpen(false)}
      />
      <div className="animate-slide-in-right absolute right-0 top-0 flex h-full w-[88%] max-w-sm flex-col border-l border-line bg-bg">
        {/* Drawer header */}
        <div className="flex items-center justify-between border-b border-line p-5">
          <h3 className="font-display text-xl uppercase tracking-wide text-paper">
            Filters
          </h3>
          <button
            onClick={() => setIsOpen(false)}
            className="flex h-10 w-10 items-center justify-center border border-line-strong text-muted transition-colors hover:border-volt hover:text-volt"
            aria-label="Close filters"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Drawer body */}
        <div className="flex-1 overflow-y-auto p-5">{filterContent}</div>

        {/* Apply */}
        <div className="border-t border-line p-5">
          <button
            onClick={() => setIsOpen(false)}
            className="w-full border border-volt bg-volt py-3.5 text-sm font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
          >
            Show {productCount} Products
          </button>
        </div>
      </div>
    </div>
  );

  const filterButton = (
    <button
      onClick={() => setIsOpen(true)}
      className="inline-flex items-center gap-2 border border-line-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-paper transition-colors hover:border-volt hover:text-volt"
    >
      <svg
        className="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
        aria-hidden="true"
      >
        <path
          strokeLinecap="square"
          d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
        />
      </svg>
      Filters
      {activeFilterCount > 0 && (
        <span className="flex h-5 min-w-[20px] items-center justify-center bg-volt px-1 text-[10px] font-bold text-bg">
          {activeFilterCount}
        </span>
      )}
    </button>
  );

  if (desktopOnly) {
    return (
      <aside className="sticky top-24 hidden w-60 shrink-0 self-start lg:block">
        {filterContent}
      </aside>
    );
  }

  if (mobileOnly) {
    return (
      <>
        {filterButton}
        {mobileDrawer}
      </>
    );
  }

  return (
    <>
      <div className="lg:hidden">{filterButton}</div>
      <aside className="sticky top-24 hidden w-60 shrink-0 self-start lg:block">
        {filterContent}
      </aside>
      {mobileDrawer}
    </>
  );
}
