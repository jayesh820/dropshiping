"use client";

// ============================================
// Product Detail Page (Client Component)
// ============================================
// Full PDP: image gallery, size/color selection, reviews,
// and "You May Also Like" section.
//
// LOGIC FROZEN: variant matrix, cart/buy-now payloads,
// wishlist toggle, accordion state, and the Serialized*
// prop contract are untouched. Presentation only.
// ============================================

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ImageGallery from "@/components/ui/ImageGallery";
import SizeSelector from "@/components/ui/SizeSelector";
import ColorSelector from "@/components/ui/ColorSelector";
import OptionSelector from "@/components/ui/OptionSelector";
import QuantitySelector from "@/components/ui/QuantitySelector";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import StarRating from "@/components/ui/StarRating";
import ProductCard from "@/components/ui/ProductCard";
import SectionHeader from "@/components/ui/SectionHeader";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { formatPrice, calcDiscountPercent } from "@/lib/utils";
import { useCart } from "@/lib/cart/CartContext";
import { useWishlist } from "@/lib/wishlist/WishlistContext";
import { useToast } from "@/components/ui/ToastProvider";

// ── Serialized types from the server component ──

export interface SerializedVariant {
  id: string;
  sku: string;
  /** Legacy clothing axes — null on jewellery products */
  size: string | null;
  color: string | null;
  colorHex: string | null;
  /** Generic option axis, e.g. "Plating" / "Gold" */
  optionLabel: string | null;
  optionValue: string | null;
  optionHex: string | null;
  price: number;
  compareAtPrice: number | null;
  inStock: boolean;
}

export interface SerializedReview {
  id: string;
  author: string;
  rating: number;
  title: string | null;
  body: string | null;
  date: string;
  verified: boolean;
}

export interface SerializedProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  images: string[];
  category: string;
  categorySlug: string;
  description: string;
  features: string[];
  variants: SerializedVariant[];
  reviews: SerializedReview[];
  avgRating: number;
  reviewCount: number;
  tags: string[];
  isNew: boolean;
  isSoldOut: boolean;
}

export interface SerializedRelatedProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  hoverImage: string | null;
  isNew: boolean;
  isSoldOut: boolean;
}

interface ProductDetailClientProps {
  product: SerializedProduct;
  relatedProducts: SerializedRelatedProduct[];
}

export default function ProductDetailClient({
  product,
  relatedProducts,
}: ProductDetailClientProps) {
  // The VARIANT is the source of truth, not the individual axes. Auto-selecting
  // the first in-stock variant makes a single-SKU jewellery product buyable on
  // load with zero clicks — the axes below are derived from it for display.
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants.find((v) => v.inStock)?.id ??
      product.variants[0]?.id ??
      null
  );
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<string | null>(
    "description"
  );
  const [addedToCart, setAddedToCart] = useState(false);
  const { addItem } = useCart();
  const { isWishlisted, toggleItem } = useWishlist();

  // Resolve the selected variant (source of truth)
  const selectedVariant = useMemo(
    () => product.variants.find((v) => v.id === selectedVariantId) ?? null,
    [product.variants, selectedVariantId]
  );

  const selectedSize = selectedVariant?.size ?? null;
  const selectedColor = selectedVariant?.color ?? null;

  // ── Generic option axis (jewellery: "Plating" → "Gold" / "Rose Gold") ──
  const optionLabel =
    product.variants.find((v) => v.optionLabel)?.optionLabel ?? "Option";

  const options = useMemo(() => {
    const map = new Map<
      string,
      { value: string; hex: string | null; inStock: boolean; id: string }
    >();
    for (const v of product.variants) {
      if (!v.optionValue) continue;
      const prev = map.get(v.optionValue);
      if (!prev || v.inStock) {
        map.set(v.optionValue, {
          value: v.optionValue,
          hex: v.optionHex,
          inStock: v.inStock,
          id: v.id,
        });
      }
    }
    return Array.from(map.values());
  }, [product.variants]);

  // ── Legacy clothing axes — skip null-valued variants so jewellery
  //    products (size/color = null) render neither selector. ──
  const sizes = useMemo(() => {
    const sizeMap = new Map<string, boolean>();
    for (const v of product.variants) {
      if (!v.size) continue;
      if (selectedColor && v.color !== selectedColor) continue;
      const current = sizeMap.get(v.size);
      if (current === undefined || v.inStock) sizeMap.set(v.size, v.inStock);
    }
    return Array.from(sizeMap.entries()).map(([size, inStock]) => ({
      size,
      inStock,
    }));
  }, [product.variants, selectedColor]);

  const colors = useMemo(() => {
    const colorMap = new Map<string, { colorHex: string; inStock: boolean }>();
    for (const v of product.variants) {
      if (!v.color) continue;
      if (!colorMap.has(v.color) || v.inStock) {
        colorMap.set(v.color, {
          colorHex: v.colorHex ?? "#000",
          inStock: v.inStock,
        });
      }
    }
    return Array.from(colorMap.entries()).map(([color, data]) => ({
      color,
      ...data,
    }));
  }, [product.variants]);

  // Legacy selectors pick an axis value; map it back to a concrete variant.
  const selectSize = (size: string) => {
    const match =
      product.variants.find(
        (v) => v.size === size && (!selectedColor || v.color === selectedColor)
      ) ?? product.variants.find((v) => v.size === size);
    if (match) setSelectedVariantId(match.id);
  };

  const selectColor = (color: string) => {
    const match =
      product.variants.find(
        (v) => v.color === color && (!selectedSize || v.size === selectedSize)
      ) ?? product.variants.find((v) => v.color === color);
    if (match) setSelectedVariantId(match.id);
  };

  const currentPrice = selectedVariant?.price || product.price;
  const currentComparePrice =
    selectedVariant?.compareAtPrice || product.compareAtPrice;
  const discount =
    currentComparePrice && currentComparePrice > currentPrice
      ? calcDiscountPercent(currentComparePrice, currentPrice)
      : 0;

  const { addToast } = useToast();

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      size: selectedVariant.size,
      color: selectedVariant.color,
      colorHex: selectedVariant.colorHex,
      optionText: selectedVariant.optionValue
        ? `${selectedVariant.optionLabel ?? "Option"}: ${selectedVariant.optionValue}`
        : null,
      price: selectedVariant.price,
      compareAtPrice: selectedVariant.compareAtPrice,
      image: product.image,
      maxQuantity: 5,
      quantity,
    });
    setAddedToCart(true);
    addToast(`${product.name} added to cart`);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const router = useRouter();

  const handleBuyNow = () => {
    if (!selectedVariant) return;
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      size: selectedVariant.size,
      color: selectedVariant.color,
      colorHex: selectedVariant.colorHex,
      optionText: selectedVariant.optionValue
        ? `${selectedVariant.optionLabel ?? "Option"}: ${selectedVariant.optionValue}`
        : null,
      price: selectedVariant.price,
      compareAtPrice: selectedVariant.compareAtPrice,
      image: product.image,
      maxQuantity: 5,
      quantity,
    });
    router.push("/checkout");
  };

  const handleToggleWishlist = () => {
    const willRemove = isWishlisted(product.id);
    toggleItem({
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      image: product.image,
      category: product.category,
      categorySlug: product.categorySlug,
    });
    addToast(willRemove ? "Removed from wishlist" : "Added to wishlist");
  };

  const wishlisted = isWishlisted(product.id);

  const toggleAccordion = (key: string) => {
    setOpenAccordion(openAccordion === key ? null : key);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Shop", href: "/shop" },
          {
            label: product.category,
            href: `/categories/${product.categorySlug}`,
          },
          { label: product.name },
        ]}
      />

      {/* ═══════════ PRODUCT SECTION ═══════════ */}
      <div className="mt-2 grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-12 lg:gap-16">
        {/* Left — Image Gallery (sticks while info column scrolls) */}
        <div className="md:sticky md:top-24 md:self-start">
          <ImageGallery images={product.images} productName={product.name} />
        </div>

        {/* Right — Product Info */}
        <div className="flex flex-col">
          {/* Badges */}
          <div className="mb-3 flex items-center gap-2">
            {product.isSoldOut && <Badge variant="soldout">Sold Out</Badge>}
            {!product.isSoldOut && product.isNew && (
              <Badge variant="new">New</Badge>
            )}
            {!product.isSoldOut && discount > 0 && (
              <Badge variant="sale">Save {discount}%</Badge>
            )}
          </div>

          {/* Product Name */}
          <h1 className="font-display text-[clamp(2rem,4.5vw,3.5rem)] uppercase leading-[0.95] tracking-tight text-paper">
            {product.name}
          </h1>

          {/* Rating */}
          {product.reviewCount > 0 && (
            <div className="mt-3">
              <StarRating
                rating={product.avgRating}
                showValue
                reviewCount={product.reviewCount}
              />
            </div>
          )}

          {/* Price */}
          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className="font-display text-3xl tracking-wide text-paper md:text-4xl">
              {formatPrice(currentPrice)}
            </span>
            {currentComparePrice && currentComparePrice > currentPrice && (
              <span className="text-lg text-faint line-through">
                {formatPrice(currentComparePrice)}
              </span>
            )}
            {discount > 0 && (
              <span className="border border-volt bg-volt-dim px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-volt">
                {discount}% Off
              </span>
            )}
          </div>

          {/* Shipping info */}
          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-line py-3 text-[11px] uppercase tracking-wider text-muted">
            <svg
              className="h-4 w-4 shrink-0 text-volt"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path strokeLinecap="square" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
            <span>Free shipping on orders ₹999+</span>
            <span aria-hidden="true" className="text-faint">/</span>
            <span>Delivery in 4-7 working days</span>
          </div>

          {/* Selectors — rendered only when there is an actual choice to make.
              `> 1` not `> 0`: a single option is not a choice, and forcing a
              click on it is what made single-SKU items unbuyable before. */}
          <div className="mt-7 space-y-7">
            {options.length > 1 && !product.isSoldOut && (
              <OptionSelector
                label={optionLabel}
                options={options}
                selectedId={selectedVariantId}
                onSelect={setSelectedVariantId}
              />
            )}

            {colors.length > 1 && !product.isSoldOut && (
              <ColorSelector
                colors={colors}
                selectedColor={selectedColor}
                onSelect={selectColor}
              />
            )}

            {sizes.length > 1 && !product.isSoldOut && (
              <SizeSelector
                sizes={sizes}
                selectedSize={selectedSize}
                onSelect={selectSize}
              />
            )}

            {!product.isSoldOut && (
              <QuantitySelector
                quantity={quantity}
                onChange={setQuantity}
                max={5}
              />
            )}
          </div>

          {/* Action Buttons */}
          {!product.isSoldOut ? (
            <div className="mt-8 flex flex-col gap-3">
              <Button
                size="lg"
                onClick={handleAddToCart}
                disabled={!selectedVariant || !selectedVariant.inStock}
                className="w-full"
              >
                {addedToCart
                  ? "✓ Added to Cart!"
                  : !selectedVariant
                  ? `Select ${optionLabel}`
                  : !selectedVariant.inStock
                  ? "Sold Out"
                  : "Add to Cart"}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={handleBuyNow}
                disabled={!selectedVariant || !selectedVariant.inStock}
                className="w-full"
              >
                Buy It Now
              </Button>
            </div>
          ) : (
            <div className="mt-8">
              <Button size="lg" variant="secondary" className="w-full" disabled>
                Sold Out — Notify Me
              </Button>
            </div>
          )}

          {/* Wishlist button */}
          <button
            onClick={handleToggleWishlist}
            aria-pressed={wishlisted}
            className={`mt-4 flex w-full items-center justify-center gap-2 border py-3 text-xs font-bold uppercase tracking-[0.15em] transition-colors ${
              wishlisted
                ? "border-volt bg-volt-dim text-volt"
                : "border-line-strong text-muted hover:border-paper hover:text-paper"
            }`}
          >
            <svg
              className="h-4 w-4"
              fill={wishlisted ? "currentColor" : "none"}
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="square"
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
              />
            </svg>
            {wishlisted ? "In Your Wishlist" : "Add to Wishlist"}
          </button>

          {/* Trust strip */}
          <div className="mt-8 grid grid-cols-3 divide-x divide-line border border-line">
            {["Order tracking", "Easy returns", "Delivery across India"].map((item) => (
              <div
                key={item}
                className="flex items-center justify-center gap-1.5 px-2 py-3 text-center"
              >
                <span aria-hidden="true" className="h-1 w-1 shrink-0 bg-volt" />
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {item}
                </p>
              </div>
            ))}
          </div>

          {/* ═══════════ ACCORDIONS ═══════════ */}
          <div className="mt-10 border-t border-line">
            {/* Description */}
            <AccordionItem
              title="Description"
              isOpen={openAccordion === "description"}
              onToggle={() => toggleAccordion("description")}
            >
              <p className="text-sm leading-relaxed text-muted">
                {product.description}
              </p>
            </AccordionItem>

            {/* Product Details */}
            <AccordionItem
              title="Product Details"
              isOpen={openAccordion === "details"}
              onToggle={() => toggleAccordion("details")}
            >
              <ul className="space-y-2">
                {product.features.map((feature, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-muted"
                  >
                    <span aria-hidden="true" className="mt-1 h-1 w-1 shrink-0 bg-volt" />
                    {feature}
                  </li>
                ))}
              </ul>
            </AccordionItem>

            {/* Shipping & Returns */}
            <AccordionItem
              title="Shipping, Return & Exchange"
              isOpen={openAccordion === "shipping"}
              onToggle={() => toggleAccordion("shipping")}
            >
              <div className="space-y-4 text-sm text-muted">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-paper">
                    Free Delivery
                  </p>
                  <p className="mt-0.5">Delivered within 4-7 working days</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-paper">
                    Easy Returns & Exchanges
                  </p>
                  <p className="mt-0.5">
                    Within 7 days of delivery, no questions asked.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-paper">
                    Flexible Payment Options
                  </p>
                  <p className="mt-0.5">COD available + prepaid savings.</p>
                </div>
              </div>
            </AccordionItem>
          </div>
        </div>
      </div>

      {/* ═══════════ REVIEWS SECTION ═══════════ */}
      {product.reviews.length > 0 && (
        <section className="mt-20 border-t border-line pt-14">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-muted">
                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-volt" />
                Word On The Street
              </p>
              <h2 className="font-display text-[clamp(1.75rem,4vw,3rem)] uppercase leading-none tracking-tight text-paper">
                Customer Reviews
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <StarRating rating={product.avgRating} size="md" />
                <span className="text-xs uppercase tracking-wider text-muted">
                  {product.avgRating.toFixed(1)} / 5 · {product.reviewCount}{" "}
                  {product.reviewCount === 1 ? "Review" : "Reviews"}
                </span>
              </div>
            </div>
            <Button variant="secondary" size="md">
              Write a Review
            </Button>
          </div>

          <div>
            {product.reviews.map((review, index) => (
              <article
                key={`${review.id}-${index}`}
                className="border-b border-line py-6 first:pt-0 last:border-0"
              >
                <div className="mb-2 flex items-center gap-3">
                  <StarRating rating={review.rating} size="sm" />
                  {review.verified && (
                    <span className="border border-volt/40 bg-volt-dim px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.15em] text-volt">
                      ✓ Verified Purchase
                    </span>
                  )}
                </div>
                {review.title && (
                  <h4 className="text-sm font-bold uppercase tracking-wide text-paper">
                    {review.title}
                  </h4>
                )}
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {review.body}
                </p>
                <div className="mt-3 flex items-center gap-2 text-[11px] uppercase tracking-wider text-faint">
                  <span>{review.author}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(review.date).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ═══════════ YOU MAY ALSO LIKE ═══════════ */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 border-t border-line pt-14">
          <SectionHeader
            eyebrow="Complete the fit"
            title="You May Also Like"
            action={{ label: "View All", href: `/categories/${product.categorySlug}` }}
          />

          <RevealStagger
            gap={0.05}
            className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4"
          >
            {relatedProducts.map((p) => (
              <RevealItem key={p.id}>
                <ProductCard
                  id={p.id}
                  name={p.name}
                  slug={p.slug}
                  price={p.price}
                  compareAtPrice={p.compareAtPrice}
                  image={p.image}
                  hoverImage={p.hoverImage}
                  isNew={p.isNew}
                  isSoldOut={p.isSoldOut}
                  category={product.category}
                  categorySlug={product.categorySlug}
                />
              </RevealItem>
            ))}
          </RevealStagger>
        </section>
      )}

      {/* Mobile spacer so the fixed CTA bar never covers page/footer content */}
      <div aria-hidden="true" className="h-16 lg:hidden" />

      {/* Mobile sticky add-to-cart — same handlers/state as inline CTAs */}
      {!product.isSoldOut && (
        <MobileStickyCTA
          price={currentPrice}
          compareAtPrice={currentComparePrice}
          disabled={!selectedVariant || !selectedVariant.inStock}
          onAdd={handleAddToCart}
          onBuyNow={handleBuyNow}
          label={
            !selectedVariant
              ? `Select ${optionLabel}`
              : !selectedVariant.inStock
                ? "Sold Out"
                : addedToCart
                  ? "✓ Added!"
                  : "Add to Cart"
          }
        />
      )}
    </div>
  );
}

// ── Mobile-only sticky bottom CTA (lg:hidden) ──
function MobileStickyCTA({
  price,
  compareAtPrice,
  disabled,
  onAdd,
  onBuyNow,
  label,
}: {
  price: number;
  compareAtPrice: number | null;
  disabled: boolean;
  onAdd: () => void;
  onBuyNow: () => void;
  label: string;
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {/* Price on its own line, then BOTH actions side by side. A single
          full-width "Add to Cart" gave an impulse buyer no direct path to
          checkout — Buy Now is the primary action, Add to Cart the secondary. */}
      <div className="mx-auto max-w-7xl px-3 py-2.5">
        <div className="mb-2 flex items-baseline gap-2">
          <span className="font-display text-lg leading-none text-paper">
            {formatPrice(price)}
          </span>
          {compareAtPrice && compareAtPrice > price && (
            <span className="text-[11px] text-faint line-through">
              {formatPrice(compareAtPrice)}
            </span>
          )}
        </div>

        <div className="flex items-stretch gap-2">
          <button
            onClick={onAdd}
            disabled={disabled}
            aria-label={disabled ? label : "Add to cart"}
            type="button"
            className="flex h-12 flex-1 items-center justify-center rounded-lg border border-volt bg-surface text-xs font-bold uppercase tracking-[0.1em] text-volt transition-colors active:bg-volt-dim disabled:pointer-events-none disabled:opacity-40"
          >
            {disabled ? label : "Add to Cart"}
          </button>
          <button
            onClick={onBuyNow}
            disabled={disabled}
            aria-label="Buy now"
            type="button"
            className="btn-gradient flex h-12 flex-1 items-center justify-center rounded-lg text-xs font-bold uppercase tracking-[0.1em] text-surface transition-transform active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
          >
            Buy Now
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Accordion Sub-component ──
function AccordionItem({
  title,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-line">
      <button
        onClick={onToggle}
        className="group flex w-full items-center justify-between py-4 text-left"
        type="button"
        aria-expanded={isOpen}
      >
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper transition-colors group-hover:text-volt">
          {title}
        </span>
        <svg
          className={`h-4 w-4 text-muted transition-transform duration-200 ${
            isOpen ? "rotate-180 text-volt" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="square" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div
        className={`overflow-hidden transition-all duration-300 ${
          isOpen ? "max-h-96 pb-4" : "max-h-0"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
