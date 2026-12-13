"use client";

// ============================================
// Quantity Selector Component
// ============================================
// +/- quantity picker with min/max bounds. API frozen.
// ============================================

interface QuantitySelectorProps {
  quantity: number;
  onChange: (qty: number) => void;
  min?: number;
  max?: number;
}

export default function QuantitySelector({
  quantity,
  onChange,
  min = 1,
  max = 10,
}: QuantitySelectorProps) {
  const decrease = () => {
    if (quantity > min) onChange(quantity - 1);
  };

  const increase = () => {
    if (quantity < max) onChange(quantity + 1);
  };

  const btn = (disabled: boolean) =>
    `flex h-12 w-12 items-center justify-center transition-colors ${
      disabled
        ? "cursor-not-allowed text-faint"
        : "text-paper hover:bg-surface-2 active:bg-line"
    }`;

  return (
    <div>
      <span className="mb-3 block text-xs font-bold uppercase tracking-[0.2em] text-paper">
        Quantity
      </span>

      <div className="inline-flex items-center border border-line-strong">
        {/* Decrease */}
        <button
          onClick={decrease}
          disabled={quantity <= min}
          className={btn(quantity <= min)}
          aria-label="Decrease quantity"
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
            <path strokeLinecap="square" d="M20 12H4" />
          </svg>
        </button>

        {/* Value */}
        <span
          aria-live="polite"
          className="flex h-12 w-14 select-none items-center justify-center border-x border-line-strong font-display text-lg text-paper"
        >
          {quantity}
        </span>

        {/* Increase */}
        <button
          onClick={increase}
          disabled={quantity >= max}
          className={btn(quantity >= max)}
          aria-label="Increase quantity"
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
            <path strokeLinecap="square" d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {quantity >= max && (
        <p className="mt-2 text-[11px] uppercase tracking-wider text-faint">
          Maximum {max} per order
        </p>
      )}
    </div>
  );
}
