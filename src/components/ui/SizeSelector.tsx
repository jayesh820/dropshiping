"use client";

// ============================================
// Size Selector Component
// ============================================
// Size buttons (S–XXL) with active/sold-out states and
// size-chart modal. API frozen. Presentation per DESIGN.md.
// ============================================

import { useState } from "react";

interface SizeOption {
  size: string;
  inStock: boolean;
}

interface SizeSelectorProps {
  sizes: SizeOption[];
  selectedSize: string | null;
  onSelect: (size: string) => void;
}

// Legacy CLOTHING size chart, inherited from the original store. Jewellery
// products are single-SKU and never render this component; it is kept only
// for the legacy size/colour path. Delete with that path.
const SIZE_CHART = {
  headers: ["", "S", "M", "L", "XL", "XXL"],
  rows: [
    { label: "Chest", values: ["42", "44", "46", "48", "50"] },
    { label: "Length", values: ["27.5", "28", "28.5", "29", "29.5"] },
    { label: "Shoulder", values: ["20", "21", "22", "23", "24"] },
    { label: "Sleeve Length", values: ["8.5", "9", "9.5", "10", "10.5"] },
  ],
};

export default function SizeSelector({
  sizes,
  selectedSize,
  onSelect,
}: SizeSelectorProps) {
  const [showChart, setShowChart] = useState(false);

  return (
    <div>
      {/* Label + Size Chart Link */}
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">
          Size{selectedSize ? `: ${selectedSize}` : ""}
        </span>
        <button
          onClick={() => setShowChart(true)}
          className="text-[11px] font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
          type="button"
        >
          Size Chart
        </button>
      </div>

      {/* Size Buttons */}
      <div className="flex flex-wrap gap-2">
        {sizes.map(({ size, inStock }) => (
          <button
            key={size}
            onClick={() => inStock && onSelect(size)}
            disabled={!inStock}
            className={`relative h-12 min-w-[56px] border px-4 text-sm font-semibold uppercase transition-all duration-150 ${
              selectedSize === size
                ? "border-volt bg-volt font-bold text-bg shadow-hard-sm-volt"
                : inStock
                  ? "border-line-strong text-paper hover:-translate-y-0.5 hover:border-volt hover:text-volt"
                  : "cursor-not-allowed border-line text-faint line-through"
            }`}
            aria-label={`Size ${size}${!inStock ? " - Sold Out" : ""}`}
            aria-pressed={selectedSize === size}
            type="button"
          >
            {size}
          </button>
        ))}
      </div>

      {/* Size Chart Modal */}
      {showChart && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-bg/85 p-4 backdrop-blur-sm"
          onClick={() => setShowChart(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Size chart"
        >
          <div
            className="relative max-h-[80vh] w-full max-w-md overflow-auto border border-line-strong bg-bg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => setShowChart(false)}
              className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center border border-line-strong text-muted transition-colors hover:border-volt hover:text-volt"
              aria-label="Close size chart"
              type="button"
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

            <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-muted">
              <span aria-hidden="true" className="inline-block h-1 w-1 bg-volt" />
              Measurements
            </p>
            <h3 className="font-display text-2xl uppercase tracking-wide text-paper">
              Size Chart
            </h3>
            <p className="mb-5 mt-1 text-xs text-muted">
              All measurements in inches. Expect tolerance of ± 1 inch.
            </p>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full border border-line text-sm">
                <thead>
                  <tr className="bg-volt text-bg">
                    {SIZE_CHART.headers.map((header, i) => (
                      <th
                        key={i}
                        className={`px-3 py-2.5 text-xs font-bold uppercase tracking-wider ${
                          i === 0 ? "text-left" : "text-center"
                        }`}
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SIZE_CHART.rows.map((row, i) => (
                    <tr
                      key={i}
                      className="border-t border-line transition-colors hover:bg-surface"
                    >
                      <td className="px-3 py-2.5 text-left font-semibold text-paper">
                        {row.label}
                      </td>
                      {row.values.map((val, j) => (
                        <td
                          key={j}
                          className="px-3 py-2.5 text-center text-muted"
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-center text-[11px] uppercase tracking-[0.15em] text-faint">
              Measurements are approximate and may vary slightly by piece
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
