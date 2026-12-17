// ============================================
// Payment: Verify Razorpay Payment (browser path)
// ============================================
// POST /api/payments/verify
//
// Called by the checkout page when the Razorpay popup reports success.
// Verifies the HMAC SHA256 signature, then confirms the order.
//
// This is the FAST path, not the reliable one: it only runs if the customer's
// browser makes it back from the popup. api/webhooks/razorpay is the safety
// net that catches closed tabs and dropped connections. Both call the SAME
// confirmRazorpayOrder(), which is idempotent — whichever arrives first wins
// and the other is a no-op, so stock can never be deducted twice.
// ============================================

import { processOrder } from "@/lib/cj/orders";
import { enabled } from "@/lib/cj/client";
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser, syncUserProfile } from "@/lib/auth";
import { getRazorpay, verifyPaymentSignature } from "@/lib/razorpay";
import { confirmRazorpayOrder } from "@/lib/payments/confirm";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(()=>null) ?? {};
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    orderId, // our internal DB order ID
  } = body;

  // ── Validate inputs ──
  if (![razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId]
    .every(value => typeof value === "string" && value.length > 0)) {
    return NextResponse.json(
      { error: "Missing payment verification data" },
      { status: 400 }
    );
  }

  // ── Auth check ──
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);

  // ── Verify signature ──
  const isValid = verifyPaymentSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!isValid) {
    console.error("[Payment] Invalid signature for order:", razorpay_order_id);
    return NextResponse.json(
      { error: "Payment verification failed" },
      { status: 400 }
    );
  }

  // ── Ownership check ──
  // The signature proves the payment is genuine; this proves the order belongs
  // to the signed-in customer, so one user cannot confirm another's order.
  const owned = await prisma.order.findFirst({
    where: {
      id: orderId,
      razorpayOrderId: razorpay_order_id,
      userId: profile.id,
    },
    select: { id: true, orderNumber: true, totalAmount: true },
  });

  if (!owned) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const gateway = getRazorpay();
  if (!gateway) return NextResponse.json({ error: "Payments unavailable" }, { status: 503 });
  const payment = await gateway.payments.fetch(razorpay_payment_id).catch(() => null);
  if (!payment || payment.status !== "captured") {
    return NextResponse.json({
      error: "Payment confirmation is pending. Check your orders before paying again.",
    }, { status: 503 });
  }
  if (payment.order_id !== razorpay_order_id || payment.id !== razorpay_payment_id ||
      payment.currency !== "INR" || Number(payment.amount) !== owned.totalAmount) {
    return NextResponse.json({ error: "Payment details do not match this order." }, { status: 400 });
  }
  try {
    const result = await confirmRazorpayOrder({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      amount: owned.totalAmount,
      razorpaySignature: razorpay_signature,
      source: "browser",
    });

    if (result.status === "not_found") {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (result.status === "mismatch") {
      return NextResponse.json({ error: "Payment requires review." }, { status: 409 });
    }

    if(enabled() && result.status==="confirmed") after(()=>processOrder(result.orderId));
    // "already_processed" is a SUCCESS for the customer: the webhook got there
    // first. Show them their confirmed order, not a scary error.
    return NextResponse.json({
      success: true,
      orderId: result.orderNumber,
      status: "CONFIRMED",
    });
  } catch (err) {
    // The payment has ALREADY succeeded at Razorpay but we could not record it.
    // Correct trade (never confirm an order we cannot fulfil), but it must be
    // loud — and the webhook will retry independently, which is why it exists.
    console.error(
      "[Payment] CAPTURED BUT NOT RECORDED — webhook should retry; manual reconciliation if not.",
      {
        razorpayPaymentId: razorpay_payment_id,
        razorpayOrderId: razorpay_order_id,
        internalOrderId: owned.id,
        orderNumber: owned.orderNumber,
        error: err,
      }
    );
    return NextResponse.json(
      {
        error:
          "Payment received but the order could not be confirmed. Our team has been notified — please contact support with your payment ID.",
        paymentId: razorpay_payment_id,
      },
      { status: 500 }
    );
  }
}
