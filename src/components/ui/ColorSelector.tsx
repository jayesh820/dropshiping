"use client";

// ============================================
// Color Selector Component
// ============================================
// Square color swatches with active state, sold-out slash,
// and tooltip. Uses colorHex from variants. API frozen.
// ============================================

interface ColorOption {
  color: string;
  colorHex: string;
  inStock: boolean;
}

interface ColorSelectorProps {
  colors: ColorOption[];
  selectedColor: string | null;
  onSelect: (color: string) => void;
}

export default function ColorSelector({
  colors,
  selectedColor,
  onSelect,
}: ColorSelectorProps) {
  return (
    <div>
      <span className="mb-3 block text-xs font-bold uppercase tracking-[0.2em] text-paper">
        Color{selectedColor ? `: ${selectedColor}` : ""}
      </span>

      <div className="flex flex-wrap gap-3">
        {colors.map(({ color, colorHex, inStock }) => (
          <button
            key={color}
            onClick={() => inStock && onSelect(color)}
            disabled={!inStock}
            className="group relative p-1"
            aria-label={`Color: ${color}${!inStock ? " - Sold Out" : ""}`}
            aria-pressed={selectedColor === color}
            title={color}
            type="button"
          >
            {/* Frame */}
            <span
              className={`block h-9 w-9 border-2 p-[3px] transition-all duration-150 ${
                selectedColor === color
                  ? "border-volt"
                  : inStock
                    ? "border-line-strong group-hover:border-paper"
                    : "border-line opacity-40 cursor-not-allowed"
              }`}
            >
              {/* Swatch */}
              <span
                className="block h-full w-full"
                style={{ backgroundColor: colorHex }}
              />
            </span>

            {/* Sold-out slash */}
            {!inStock && (
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="block h-9 w-[1.5px] rotate-45 bg-faint" />
              </span>
            )}

            {/* Tooltip */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] uppercase tracking-wider text-muted opacity-0 transition-opacity group-hover:opacity-100"
            >
              {color}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
