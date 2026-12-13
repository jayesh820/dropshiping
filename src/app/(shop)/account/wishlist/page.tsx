"use client";

// ============================================
// Wishlist Page
// ============================================
// Shows wishlisted products with option to move to cart
// or remove. Uses WishlistContext (localStorage).
//
// LOGIC FROZEN: WishlistContext operations.
// ============================================

import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import { useWishlist } from "@/lib/wishlist/WishlistContext";
import { formatPrice } from "@/lib/utils";

export default function WishlistPage() {
  const { items, removeItem, clearWishlist } = useWishlist();

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h2 className="text-outline font-display text-[clamp(2.5rem,6vw,4rem)] uppercase leading-none">
          Empty Wishlist
        </h2>
        <p className="mt-4 max-w-sm text-sm text-muted">
          Save your favorite pieces here so you can find them easily later.
          Hit the heart icon on any product to add it.
        </p>
        <div className="mt-8">
          <Button href="/shop" size="lg">
            Browse Products
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
          My Wishlist ({items.length})
        </h2>
        <button
          onClick={clearWishlist}
          className="text-[11px] font-bold uppercase tracking-[0.15em] text-faint underline-offset-4 transition-colors hover:text-danger hover:underline"
        >
          Clear All
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
        {items.map((item) => (
          <article
            key={item.productId}
            className="group relative overflow-hidden border border-line bg-surface transition-colors hover:border-line-strong"
          >
            {/* Image */}
            <Link
              href={`/product/${item.productSlug}`}
              className="relative block aspect-[3/4] overflow-hidden bg-bg"
              aria-label={item.productName}
            >
              <Image
                src={item.image}
                alt={item.productName}
                fill
                sizes="(max-width: 768px) 50vw, 33vw"
                className="object-cover opacity-90 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
              />
            </Link>

            {/* Remove button */}
            <button
              onClick={() => removeItem(item.productId)}
              className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center border border-line-strong bg-bg/70 text-muted backdrop-blur-sm transition-colors hover:border-danger hover:text-danger"
              aria-label={`Remove ${item.productName} from wishlist`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Info */}
            <div className="p-3">
              <Link
                href={`/product/${item.productSlug}`}
                className="line-clamp-2 font-display text-sm uppercase leading-tight tracking-wide text-paper transition-colors hover:text-volt"
              >
                {item.productName}
              </Link>
              {item.category && (
                <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-faint">
                  {item.category}
                </p>
              )}
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-sm font-bold text-paper">
                  {formatPrice(item.price)}
                </span>
                {item.compareAtPrice && item.compareAtPrice > item.price && (
                  <span className="text-xs text-faint line-through">
                    {formatPrice(item.compareAtPrice)}
                  </span>
                )}
              </div>

              {/* Move to cart */}
              <Link
                href={`/product/${item.productSlug}`}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 border border-volt/50 py-2 text-[11px] font-bold uppercase tracking-[0.15em] text-volt transition-colors hover:bg-volt-dim"
              >
                Select Options
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="square" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
