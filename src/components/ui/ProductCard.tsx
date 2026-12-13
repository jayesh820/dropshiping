"use client";

// ============================================
// ProductCard Component
// ============================================
// Core product display unit used on homepage, category, and search pages.
// Jewellery retail card: white card on a warm ground, tinted image well so
// white-background product shots do not float, rating chip, MRP strikethrough
// and a saving badge. Chrome recedes; the photograph carries the card.
//
// Behavior note: the wishlist heart is wired to the EXISTING
// WishlistContext (same store the PDP + header badge use).
// No props, API, or backend contract changed.
// ============================================

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Badge from "./Badge";
import { formatPrice, calcDiscountPercent } from "@/lib/utils";
import { useWishlist } from "@/lib/wishlist/WishlistContext";
import { useToast } from "./ToastProvider";

interface ProductCardProps {
  id: string;
  name: string;
  slug: string;
  price: number; // in paise
  compareAtPrice?: number | null; // in paise
  image: string;
  hoverImage?: string | null;
  isNew?: boolean;
  isSoldOut?: boolean;
  /** Optional — enriches the wishlist entry (shown on the wishlist page) */
  category?: string;
  categorySlug?: string;
  /** Optional social proof, shown as a chip on the image */
  rating?: number;
  reviewCount?: number;
}

export default function ProductCard({
  id,
  name,
  slug,
  price,
  compareAtPrice,
  image,
  hoverImage,
  isNew = false,
  isSoldOut = false,
  category = "",
  categorySlug = "",
  rating = 0,
  reviewCount = 0,
}: ProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const { isWishlisted, toggleItem } = useWishlist();
  const { addToast } = useToast();

  const wishlisted = isWishlisted(id);
  const discount =
    compareAtPrice && compareAtPrice > price
      ? calcDiscountPercent(compareAtPrice, price)
      : 0;

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const willRemove = wishlisted;
    toggleItem({
      productId: id,
      productName: name,
      productSlug: slug,
      price,
      compareAtPrice: compareAtPrice ?? null,
      image,
      category,
      categorySlug,
    });
    addToast(willRemove ? "Removed from wishlist" : "Added to wishlist");
  };

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-shadow duration-300 hover:shadow-hard-sm">
      {/* Image */}
      <Link
        href={`/product/${slug}`}
        className="product-well relative block aspect-[4/5] overflow-hidden"
        aria-label={name}
      >
        {!imageError ? (
          <Image
            src={image}
            alt={name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`object-cover transition-all duration-500 ${
              hoverImage ? "group-hover:opacity-0" : "group-hover:scale-[1.05]"
            } ${isSoldOut ? "opacity-40 grayscale" : ""}`}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="text-xs tracking-wide text-faint">
              Image unavailable
            </span>
          </div>
        )}

        {hoverImage && !imageError && (
          <Image
            src={hoverImage}
            alt=""
            aria-hidden="true"
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
        )}

        {/* Ribbon badges — top-left */}
        <div className="absolute left-0 top-2 z-10 flex flex-col items-start gap-1">
          {isSoldOut && <Badge variant="soldout">Sold Out</Badge>}
          {!isSoldOut && discount > 0 && <Badge variant="sale">{discount}% OFF</Badge>}
          {!isSoldOut && isNew && <Badge variant="new">New</Badge>}
        </div>

        {/* Rating chip — bottom-left, over the image (Giva pattern) */}
        {rating > 0 && (
          <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-md bg-surface/90 px-1.5 py-0.5 text-[11px] font-medium text-paper backdrop-blur-sm">
            <span>{rating.toFixed(1)}</span>
            <span aria-hidden="true" className="text-volt">★</span>
            {reviewCount > 0 && (
              <>
                <span aria-hidden="true" className="text-line-strong">|</span>
                <span className="text-muted">{reviewCount}</span>
              </>
            )}
          </div>
        )}

        {/* Wishlist — always visible on touch, per the mobile pass */}
        <button
          onClick={handleToggleWishlist}
          className={`absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 ${
            wishlisted
              ? "bg-surface text-volt shadow-hard-sm"
              : "bg-surface/85 text-muted backdrop-blur-sm hover:text-volt"
          }`}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          type="button"
        >
          <svg
            className="h-[18px] w-[18px]"
            viewBox="0 0 24 24"
            fill={wishlisted ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={1.6}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
            />
          </svg>
        </button>

        {isSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-surface/50">
            <span className="rounded-md bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.15em] text-muted shadow-hard-sm">
              Sold Out
            </span>
          </div>
        )}
      </Link>

      {/* Info */}
      <div className="flex flex-1 flex-col p-3">
        <Link href={`/product/${slug}`} className="flex-1">
          <h3 className="line-clamp-2 text-sm leading-snug text-paper transition-colors group-hover:text-volt">
            {name}
          </h3>
        </Link>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-display text-base font-semibold text-paper">
            {formatPrice(price)}
          </span>
          {compareAtPrice && compareAtPrice > price && (
            <>
              <span className="text-xs text-faint line-through">
                {formatPrice(compareAtPrice)}
              </span>
              <span className="text-xs font-semibold text-volt">
                {discount}% off
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
