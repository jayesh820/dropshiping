"use client";

// ============================================
// Combo Component Picker (admin)
// ============================================
// Shown on the product form when the selected category is flagged isCombo.
//
// A combo is an ordinary product; this panel records WHICH items are inside
// it so that a sale deducts those items' stock. Components point at a
// specific variant (stock lives there) — for a single-SKU jewellery item
// there is only one, so it reads as "pick a product".
// ============================================

import { useEffect, useState } from "react";
import Image from "next/image";

export interface ComboComponentRow {
  componentVariantId: string;
  quantity: number;
  productName: string;
  variantLabel: string | null;
  sku: string;
  image: string | null;
  price: number; // paise
  stock: number;
}

interface SearchResult {
  id: string;
  sku: string;
  productName: string;
  categoryName: string;
  image: string | null;
  variantLabel: string | null;
  price: number;
  stock: number;
}

interface Props {
  components: ComboComponentRow[];
  onChange: (rows: ComboComponentRow[]) => void;
}

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export default function ComboComponentPicker({ components, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  // Debounced search
  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(() => {
      setSearching(true);
      fetch(`/api/admin/variants?q=${encodeURIComponent(query)}`)
        .then((r) => (r.ok ? r.json() : { variants: [] }))
        .then((d) => setResults(d.variants ?? []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, open]);

  const add = (r: SearchResult) => {
    if (components.some((c) => c.componentVariantId === r.id)) return;
    onChange([
      ...components,
      {
        componentVariantId: r.id,
        quantity: 1,
        productName: r.productName,
        variantLabel: r.variantLabel,
        sku: r.sku,
        image: r.image,
        price: r.price,
        stock: r.stock,
      },
    ]);
  };

  const remove = (id: string) =>
    onChange(components.filter((c) => c.componentVariantId !== id));

  const setQty = (id: string, qty: number) =>
    onChange(
      components.map((c) =>
        c.componentVariantId === id ? { ...c, quantity: Math.max(1, qty) } : c
      )
    );

  const componentsTotal = components.reduce(
    (sum, c) => sum + c.price * c.quantity,
    0
  );

  return (
    <div className="space-y-4">
      <div className="border border-volt/40 bg-volt-dim px-3 py-2">
        <p className="text-xs text-paper">
          This is a <strong>combo category</strong>. Add the products that go
          inside this combo — when a customer buys it, their stock is what gets
          reduced.
        </p>
      </div>

      {/* Selected components */}
      {components.length > 0 ? (
        <div className="space-y-2">
          {components.map((c) => (
            <div
              key={c.componentVariantId}
              className="flex items-center gap-3 border border-line bg-surface p-3"
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden border border-line bg-surface-2">
                {c.image && (
                  <Image src={c.image} alt="" fill sizes="48px" className="object-cover" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-paper">
                  {c.productName}
                </p>
                <p className="truncate text-[11px] text-faint">
                  {[c.variantLabel, c.sku].filter(Boolean).join(" · ")}
                </p>
                <p className="text-[11px] text-faint">
                  {rupees(c.price)} · {c.stock} in stock
                </p>
              </div>

              <label className="flex shrink-0 items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider text-faint">
                  Qty
                </span>
                <input
                  type="number"
                  min={1}
                  value={c.quantity}
                  onChange={(e) =>
                    setQty(c.componentVariantId, Number(e.target.value))
                  }
                  className="admin-input w-16 text-center"
                />
              </label>

              <button
                type="button"
                onClick={() => remove(c.componentVariantId)}
                className="shrink-0 p-2 text-faint transition-colors hover:text-danger"
                title="Remove from combo"
                aria-label={`Remove ${c.productName} from this combo`}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}

          <p className="text-[11px] text-faint">
            {components.length} item{components.length === 1 ? "" : "s"} in this
            combo · individual value {rupees(componentsTotal)}
          </p>
        </div>
      ) : (
        <p className="border border-dashed border-line-strong px-3 py-4 text-center text-xs text-faint">
          No products added yet. Search below to add the items in this combo.
        </p>
      )}

      {/* Search */}
      {open ? (
        <div className="border border-line bg-surface p-3 space-y-3">
          <div className="flex items-center gap-2">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products to add…"
              className="admin-input flex-1"
            />
            <button
              type="button"
              onClick={() => { setOpen(false); setQuery(""); }}
              className="px-3 py-2 text-xs uppercase tracking-wider text-faint hover:text-paper"
            >
              Done
            </button>
          </div>

          <div className="max-h-64 space-y-1 overflow-y-auto">
            {searching && <p className="p-2 text-xs text-faint">Searching…</p>}
            {!searching && results.length === 0 && (
              <p className="p-2 text-xs text-faint">
                No products found. Combo products cannot be added inside another
                combo.
              </p>
            )}
            {results.map((r) => {
              const already = components.some((c) => c.componentVariantId === r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={already}
                  onClick={() => add(r)}
                  className={`flex w-full items-center gap-3 border p-2 text-left transition-colors ${
                    already
                      ? "cursor-not-allowed border-line opacity-40"
                      : "border-line hover:border-volt/50 hover:bg-surface-2"
                  }`}
                >
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden border border-line bg-surface-2">
                    {r.image && (
                      <Image src={r.image} alt="" fill sizes="36px" className="object-cover" />
                    )}
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-paper">
                      {r.productName}
                    </span>
                    <span className="block truncate text-[10px] text-faint">
                      {[r.variantLabel, r.categoryName].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-faint">
                    {already ? "Added" : rupees(r.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full border border-dashed border-line-strong px-3 py-3 text-xs font-semibold uppercase tracking-wider text-muted transition-colors hover:border-volt/50 hover:text-paper"
        >
          + Add product to this combo
        </button>
      )}
    </div>
  );
}
