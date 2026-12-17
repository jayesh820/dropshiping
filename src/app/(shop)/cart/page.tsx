"use client";

// ============================================
// Cart Page
// ============================================
// Full cart page with item list, quantity editing,
// coupon input, and order summary.
//
// ============================================

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Button from "@/components/ui/Button";
import { useCart } from "@/lib/cart/CartContext";
import { useToast } from "@/components/ui/ToastProvider";
import { formatPrice, variantLabel } from "@/lib/utils";

// Fallbacks only — real values come from /api/settings/store (admin-configurable).
const FALLBACK_THRESHOLD = 99900; // ₹999
const FALLBACK_COST = 4900; // ₹49

export default function CartPage() {
  const {
    isHydrated,
    items,
    subtotal,
    updateQuantity,
    removeItem,
    clearCart,
    removedNotice,
    dismissRemovedNotice,
  } = useCart();

  // Shipping rules are admin-configurable; fall back so the cart never breaks.
  const [rules, setRules] = useState({
    threshold: FALLBACK_THRESHOLD,
    cost: FALLBACK_COST,
  });

  useEffect(() => {
    fetch("/api/settings/store")
      .then((r) => r.json())
      .then((s) =>
        setRules({
          threshold: Number(s.freeShippingThreshold ?? FALLBACK_THRESHOLD),
          cost: Number(s.shippingCost ?? FALLBACK_COST),
        })
      )
      .catch(() => {});
  }, []);
  const { addToast } = useToast();
  const [couponCode, setCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const shipping = subtotal >= rules.threshold ? 0 : rules.cost;
  const [discount,setDiscount]=useState({subtotal:0,value:0});
  const active=couponMessage?.type==="success"&&discount.subtotal===subtotal;
  const total = subtotal + shipping - (active?discount.value:0);

  const handleApplyCoupon = async () => {
    const code=couponCode.trim();
    if(!code)return;
    try{
      const r=await fetch("/api/coupons/validate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,subtotal})});
      const data=await r.json();
      if(!r.ok) throw new Error(data.error);
      setDiscount({subtotal,value:data.discount});
      setCouponMessage({type:"success",text:"Applied · save "+formatPrice(data.discount)});
    }catch(e){setCouponMessage({type:"error",text:e instanceof Error?e.message:"Could not validate coupon"});}
  };
  if(!isHydrated)return <p role="status" className="p-8 text-center">Loading cart…</p>;
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Cart" },
          ]}
        />

        <div className="flex flex-col items-center justify-center py-24 text-center">
          <h1 className="text-outline font-display text-[clamp(3rem,8vw,6rem)] uppercase leading-none">
            Empty Cart
          </h1>
          <p className="mt-4 max-w-sm text-sm text-muted">
            Nothing in here yet. Browse the collection and find the piece
            that&apos;s got your name on it.
          </p>
          <div className="mt-8">
            <Button href="/shop" size="lg">
              Start Shopping
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Cart" },
        ]}
      />

      {/* Header */}
      <div className="mt-2 mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,5vw,4rem)] uppercase leading-none tracking-tight text-paper">
            Your Cart
          </h1>
          <p className="mt-2 text-[11px] uppercase tracking-[0.25em] text-muted">
            {items.length} {items.length === 1 ? "Item" : "Items"}
          </p>
        </div>
        <button
          onClick={clearCart}
          className="text-[11px] font-bold uppercase tracking-[0.15em] text-faint underline-offset-4 transition-colors hover:text-danger hover:underline"
        >
          Clear All
        </button>
      </div>

      {/* Items dropped because the store no longer sells them. The cart heals
          itself on load, but saying nothing would look like we lost the item. */}
      {removedNotice.length > 0 && (
        <div className="mb-6 flex items-start gap-3 border border-blush-deep bg-blush px-4 py-3">
          <div className="flex-1 text-xs text-paper">
            <p className="font-semibold">
              {removedNotice.length === 1
                ? "One item is no longer available and has been removed:"
                : `${removedNotice.length} items are no longer available and have been removed:`}
            </p>
            <p className="mt-1 text-muted">{removedNotice.join(", ")}</p>
          </div>
          <button
            onClick={dismissRemovedNotice}
            className="shrink-0 text-[11px] font-bold uppercase tracking-[0.15em] text-muted transition-colors hover:text-paper"
            aria-label="Dismiss"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* ═══════════ CART ITEMS ═══════════ */}
        <div className="space-y-4 lg:col-span-2">
          {items.map((item) => (
            <article
              key={item.variantId}
              className="flex gap-4 border border-line bg-surface p-4 transition-colors hover:border-line-strong"
            >
              {/* Product Image */}
              <Link
                href={`/product/${item.productSlug}`}
                className="relative h-28 w-24 shrink-0 overflow-hidden border border-line bg-bg md:h-32 md:w-28"
              >
                <Image
                  src={item.image}
                  alt={item.productName}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              </Link>

              {/* Item Details */}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/product/${item.productSlug}`}
                      className="line-clamp-2 font-display text-base uppercase leading-tight tracking-wide text-paper transition-colors hover:text-volt"
                    >
                      {item.productName}
                    </Link>
                    {variantLabel(item) && (
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted">
                        <span>{variantLabel(item)}</span>
                        {item.colorHex && (
                          <span
                            aria-hidden="true"
                            className="inline-block h-3 w-3 border border-line-strong"
                            style={{ backgroundColor: item.colorHex }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Remove button */}
                  <button
                    onClick={() => {
                      removeItem(item.variantId);
                      addToast("Item removed from cart");
                    }}
                    className="shrink-0 flex h-10 w-10 items-center justify-center text-faint transition-colors hover:text-danger"
                    aria-label={`Remove ${item.productName}`}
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

                {/* Price + Quantity */}
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <span className="text-sm font-bold text-paper">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                    {item.quantity > 1 && (
                      <span className="ml-1.5 text-[11px] text-faint">
                        ({formatPrice(item.price)} each)
                      </span>
                    )}
                    {item.compareAtPrice &&
                      item.compareAtPrice > item.price && (
                        <span className="block text-[11px] text-faint line-through">
                          {formatPrice(item.compareAtPrice * item.quantity)}
                        </span>
                      )}
                  </div>

                  {/* Quantity stepper */}
                  <div className="inline-flex items-center border border-line-strong">
                    <button
                      onClick={() =>
                        updateQuantity(item.variantId, item.quantity - 1)
                      }
                      className="flex h-11 w-11 items-center justify-center text-muted transition-colors hover:bg-surface-2 hover:text-paper"
                      aria-label="Decrease quantity"
                    >
                      <svg
                        className="h-3 w-3"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="square" d="M20 12H4" />
                      </svg>
                    </button>
                    <span className="flex h-11 w-12 items-center justify-center border-x border-line-strong text-xs font-bold text-paper">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() =>
                        updateQuantity(item.variantId, item.quantity + 1)
                      }
                      disabled={item.quantity >= item.maxQuantity}
                      className="flex h-11 w-11 items-center justify-center text-muted transition-colors hover:bg-surface-2 hover:text-paper disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
                      aria-label="Increase quantity"
                    >
                      <svg
                        className="h-3 w-3"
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
                </div>
              </div>
            </article>
          ))}

          {/* Continue shopping */}
          <Link
            href="/shop"
            className="group mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-muted transition-colors hover:text-volt"
          >
            <svg
              className="h-4 w-4 transition-transform group-hover:-translate-x-0.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="square" d="M19 12H5m6 6l-6-6 6-6" />
            </svg>
            Continue Shopping
          </Link>
        </div>

        {/* ═══════════ ORDER SUMMARY ═══════════ */}
        <div className="lg:col-span-1">
          <aside className="sticky top-24 space-y-5 border border-line bg-surface p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
              Order Summary
            </h2>

            {/* Subtotal */}
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="font-semibold text-paper">
                  {formatPrice(subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Shipping</span>
                {shipping === 0 ? (
                  <span className="font-bold uppercase tracking-wider text-volt">
                    Free
                  </span>
                ) : (
                  <span className="font-semibold text-paper">
                    {formatPrice(shipping)}
                  </span>
                )}
              </div>
              {shipping > 0 && (
                <p className="text-[11px] text-faint">
                  Add {formatPrice(rules.threshold - subtotal)} more for
                  free shipping
                </p>
              )}
            </div>

            {/* Coupon */}
            <div className="border-t border-line pt-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    setCouponMessage(null);
                  }}
                  placeholder="Coupon code"
                  aria-label="Coupon code"
                  className="min-w-0 flex-1 border border-line-strong bg-bg px-3 py-2.5 text-sm text-paper placeholder:text-faint focus:border-volt focus:outline-none"
                />
                <button
                  onClick={handleApplyCoupon}
                  disabled={!couponCode.trim()}
                  className="shrink-0 border border-volt/50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-volt transition-colors hover:bg-volt-dim disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Apply
                </button>
              </div>
              {couponMessage && (active || couponMessage.type==="error") && (
                <p
                  className={`mt-2 text-xs ${
                    couponMessage.type === "success"
                      ? "text-volt"
                      : "text-danger"
                  }`}
                  role="status"
                >
                  {couponMessage.text}
                </p>
              )}
            </div>

            {/* Total */}
            <div className="flex items-baseline justify-between border-t border-line pt-4">
              <span className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
                Total
              </span>
              <span className="font-display text-2xl tracking-wide text-paper">
                {formatPrice(total)}
              </span>
            </div>

            {/* Checkout */}
            <Button href={active?"/checkout?coupon="+encodeURIComponent(couponCode.trim()):"/checkout"} size="lg" className="w-full">
              Proceed to Checkout
            </Button>

            {/* Trust indicators */}
            <p className="flex flex-wrap items-center justify-center gap-x-2 text-center text-[10px] uppercase tracking-wider text-faint">
              <span>Secure Checkout</span>
              <span aria-hidden="true">·</span>
              <span>Razorpay</span>
              <span aria-hidden="true">·</span>
              <span>Payment options at checkout</span>
            </p>

            {/* Free shipping progress bar */}
            {shipping > 0 && (
              <div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.min(
                    100,
                    Math.round((subtotal / rules.threshold) * 100)
                  )}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progress to free shipping"
                  className="h-1 w-full overflow-hidden bg-surface-2"
                >
                  <div
                    className="h-full bg-volt transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        (subtotal / rules.threshold) * 100
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-2 text-center text-[10px] uppercase tracking-wider text-faint">
                  {formatPrice(rules.threshold - subtotal)} away from free
                  shipping
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
