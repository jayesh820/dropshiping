"use client";

// ============================================
// Order Success Page
// ============================================
// Reads ?orderId= (param name frozen). Restyle only.
// ============================================

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { BRAND } from "@/lib/brand";

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId") || "UNKNOWN";

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center md:py-24">
      {/* Success mark */}
      <div className="animate-bounce-once mx-auto mb-6 flex h-20 w-20 items-center justify-center border-2 border-volt bg-volt-dim">
        <svg
          className="h-10 w-10 text-volt"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
          aria-hidden="true"
        >
          <path strokeLinecap="square" d="M5 13l4 4L19 7" />
        </svg>
      </div>

      <p className="mb-2 flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-muted">
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-volt" />
        You took the risk
      </p>
      <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] uppercase leading-none tracking-tight text-paper">
        Order Confirmed
      </h1>
      <p className="mt-3 text-sm text-muted">
        Thank you for shopping with {BRAND.name}. Your order has been placed
        successfully.
      </p>

      {/* Order ID */}
      <div className="mb-8 mt-8 border border-line bg-surface p-5">
        <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
          Order ID
        </p>
        <p className="break-all font-mono text-lg font-bold text-volt">
          {orderId}
        </p>
        <p className="mt-2 text-xs text-muted">
          Track your order anytime from your account page.
        </p>
      </div>

      {/* What happens next */}
      <div className="mb-8 border border-line bg-surface p-5 text-left">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
          What Happens Next
        </p>
        <div className="space-y-3">
          {[
            { step: "1", text: "You'll receive an order confirmation email shortly" },
            { step: "2", text: "We'll start processing your order within 24 hours" },
            { step: "3", text: "You'll get a tracking number once shipped" },
            { step: "4", text: "Delivery in 4-7 business days across India" },
          ].map((item) => (
            <div key={item.step} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center bg-volt-dim text-[10px] font-bold text-volt">
                {item.step}
              </span>
              <p className="text-sm text-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Button href="/account/orders" size="md">
          View My Orders
        </Button>
        <Button href="/shop" variant="secondary" size="md">
          Continue Shopping
        </Button>
      </div>

      {/* Support */}
      <p className="mt-8 text-[11px] uppercase tracking-wider text-faint">
        Need help?{" "}
        <Link
          href="/contact"
          className="font-bold text-volt underline-offset-4 hover:underline"
        >
          Contact us
        </Link>{" "}
        or email{" "}
        <a
          href="mailto:hello@tryrix.in"
          className="font-bold text-volt underline-offset-4 hover:underline"
        >
          hello@tryrix.in
        </a>
      </p>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <p className="text-xs uppercase tracking-[0.25em] text-muted">
            Loading order details...
          </p>
        </div>
      }
    >
      <OrderSuccessContent />
    </Suspense>
  );
}
