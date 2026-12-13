"use client";

// ============================================
// Generic Variant Option Selector
// ============================================
// The jewellery replacement for the fixed Size/Colour selectors.
//
// The axis is NAMED by the product (label: "Plating", "Free Size",
// "Length"…) rather than hardcoded, and selecting an option resolves
// directly to a variant id — so a single-SKU product needs no selector
// at all and stays buyable on load.
//
// Renders a colour swatch when the option carries a hex, otherwise a
// text pill (plating names like "Rose Gold" read better as text).
// ============================================

interface OptionChoice {
  value: string;
  hex: string | null;
  inStock: boolean;
  id: string;
}

interface OptionSelectorProps {
  label: string;
  options: OptionChoice[];
  selectedId: string | null;
  onSelect: (variantId: string) => void;
}

export default function OptionSelector({
  label,
  options,
  selectedId,
  onSelect,
}: OptionSelectorProps) {
  const selected = options.find((o) => o.id === selectedId);
  const hasSwatches = options.some((o) => o.hex);

  return (
    <div>
      <span className="mb-3 block text-xs font-bold uppercase tracking-[0.2em] text-paper">
        {label}
        {selected ? `: ${selected.value}` : ""}
      </span>

      <div className="flex flex-wrap gap-3">
        {options.map(({ value, hex, inStock, id }) => {
          const isSelected = selectedId === id;

          if (hasSwatches && hex) {
            return (
              <button
                key={id}
                onClick={() => inStock && onSelect(id)}
                disabled={!inStock}
                className="group relative p-1"
                aria-label={`${label}: ${value}${!inStock ? " - Sold Out" : ""}`}
                aria-pressed={isSelected}
                title={value}
                type="button"
              >
                <span
                  className={`block h-9 w-9 border-2 p-[3px] transition-all duration-150 ${
                    isSelected
                      ? "border-volt"
                      : inStock
                        ? "border-line-strong group-hover:border-paper"
                        : "border-line opacity-40 cursor-not-allowed"
                  }`}
                >
                  <span
                    className="block h-full w-full"
                    style={{ backgroundColor: hex }}
                  />
                </span>

                {!inStock && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <span className="block h-9 w-[1.5px] rotate-45 bg-faint" />
                  </span>
                )}

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] uppercase tracking-wider text-muted opacity-0 transition-opacity group-hover:opacity-100"
                >
                  {value}
                </span>
              </button>
            );
          }

          // Text pill — min 44px tall for mobile tap targets
          return (
            <button
              key={id}
              onClick={() => inStock && onSelect(id)}
              disabled={!inStock}
              type="button"
              aria-label={`${label}: ${value}${!inStock ? " - Sold Out" : ""}`}
              aria-pressed={isSelected}
              className={`relative min-h-[44px] border-2 px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition-all duration-150 ${
                isSelected
                  ? "border-volt bg-volt text-bg"
                  : inStock
                    ? "border-line-strong text-paper hover:border-paper"
                    : "cursor-not-allowed border-line text-faint opacity-40"
              }`}
            >
              {value}
              {!inStock && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="block h-full w-[1.5px] rotate-45 bg-faint" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
