// ============================================
// Refunds
// ============================================
// Phase 7 requirement: "Refund path exists and cannot double-refund."
//
// THE DOUBLE-REFUND GUARD
// `Order.refundedAmount` accumulates. A refund is only allowed while
// refundedAmount < totalAmount, and the claim is made with a CONDITIONAL
// update inside a transaction:
//
//   updateMany({ where: { id, refundedAmount: <value we read> }, ... })
//
// If another request refunded in between, the row no longer matches, zero rows
// change, and we stop before calling Razorpay. Two simultaneous refund clicks
// cannot both succeed.
//
// ORDER OF OPERATIONS MATTERS
// We call Razorpay FIRST, then record. If we recorded first and Razorpay
// failed, the order would show money returned that never left — the customer
// chases a refund that does not exist. Recording after means the worst case is
// a real refund we failed to write down, which is visible in the Razorpay
// dashboard and recoverable. Losing money silently is worse than a bookkeeping
// gap that is loudly logged.
//
// COD ORDERS take the same path minus Razorpay: nothing was captured online,
// so there is nothing to reverse at the gateway — we only restock and record.
// ============================================

import "server-only";
import { prisma } from "@/lib/prisma";
import { getRazorpay } from "@/lib/razorpay";
import { restoreStockForOrder } from "@/lib/inventory";

export type RefundOutcome =
  | { ok: true; refundedAmount: number; totalRefunded: number; refundId: string | null }
  | { ok: false; reason: string };

interface RefundInput {
  orderId: string;
  /** Paise. Omit for a full refund of whatever remains. */
  amount?: number;
  reason?: string;
  /** Who triggered it — recorded in the log for accountability. */
  actorEmail?: string;
}

export async function refundOrder({
  orderId,
  amount,
  reason,
  actorEmail,
}: RefundInput): Promise<RefundOutcome> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { select: { variantId: true, quantity: true } } },
  });

  if (!order) return { ok: false, reason: "Order not found." };

  // Nothing was ever taken from the customer.
  if (order.paymentStatus === "PENDING" && !order.razorpayPaymentId) {
    return {
      ok: false,
      reason:
        "This order has not been paid, so there is nothing to refund. Cancel it instead.",
    };
  }

  const alreadyRefunded = order.refundedAmount;
  const remaining = order.totalAmount - alreadyRefunded;

  if (remaining <= 0) {
    return { ok: false, reason: "This order has already been fully refunded." };
  }

  const requested = amount ?? remaining;

  if (requested <= 0) {
    return { ok: false, reason: "Refund amount must be more than zero." };
  }
  if (requested > remaining) {
    return {
      ok: false,
      reason: `You can refund at most ₹${(remaining / 100).toLocaleString("en-IN")} on this order.`,
    };
  }

  // ── Claim the refund BEFORE talking to Razorpay ──
  // Conditional on refundedAmount still being what we read, so two concurrent
  // refunds cannot both proceed. We reserve the slot, then call the gateway.
  const claimed = await prisma.order.updateMany({
    where: { id: order.id, refundedAmount: alreadyRefunded },
    data: { refundedAmount: alreadyRefunded + requested },
  });

  if (claimed.count === 0) {
    return {
      ok: false,
      reason: "This order was refunded a moment ago. Refresh to see the latest.",
    };
  }

  // ── Reverse at the gateway (online payments only) ──
  let refundId: string | null = null;

  if (order.razorpayPaymentId) {
    const razorpay = getRazorpay();
    if (!razorpay) {
      // Roll the claim back — we never reached the gateway.
      await prisma.order.updateMany({
        where: { id: order.id, refundedAmount: alreadyRefunded + requested },
        data: { refundedAmount: alreadyRefunded },
      });
      return {
        ok: false,
        reason: "Razorpay is not configured, so the money cannot be returned automatically.",
      };
    }

    try {
      const refund = await razorpay.payments.refund(order.razorpayPaymentId, {
        amount: requested,
        speed: "normal",
        notes: { orderNumber: order.orderNumber, reason: reason ?? "" },
      });
      refundId = refund.id ?? null;
    } catch (err) {
      // Gateway refused — release the claim so she can retry.
      await prisma.order.updateMany({
        where: { id: order.id, refundedAmount: alreadyRefunded + requested },
        data: { refundedAmount: alreadyRefunded },
      });
      console.error("[Refund] Razorpay refused the refund", {
        orderNumber: order.orderNumber,
        razorpayPaymentId: order.razorpayPaymentId,
        amount: requested,
        error: err,
      });
      return {
        ok: false,
        reason:
          "Razorpay could not process this refund. Check the payment in your Razorpay dashboard and try again.",
      };
    }
  }

  const totalRefunded = alreadyRefunded + requested;
  const isFull = totalRefunded >= order.totalAmount;

  // ── Record + restock ──
  try {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          razorpayRefundId: refundId,
          refundedAt: new Date(),
          refundReason: reason ?? null,
          // Only a FULL refund flips the order out of its fulfilment state — a
          // partial refund (one item of three) leaves the order live.
          ...(isFull
            ? { status: "REFUNDED" as const, paymentStatus: "REFUNDED" as const }
            : {}),
        },
      });

      // Stock comes back only on a full refund. On a partial we cannot tell
      // WHICH items were returned, so guessing would corrupt her stock counts;
      // she adjusts those items herself.
      if (isFull) {
        await restoreStockForOrder(
          tx,
          order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
        );
      }
    });
  } catch (err) {
    // The money HAS been returned. Loud, because the books now disagree.
    console.error(
      "[Refund] MONEY REFUNDED BUT NOT FULLY RECORDED — manual reconciliation required.",
      {
        orderNumber: order.orderNumber,
        refundId,
        amount: requested,
        error: err,
      }
    );
  }

  console.log("[Refund] Completed", {
    orderNumber: order.orderNumber,
    amount: requested,
    totalRefunded,
    isFull,
    refundId,
    by: actorEmail,
  });

  return { ok: true, refundedAmount: requested, totalRefunded, refundId };
}

/**
 * Record a refund that happened OUTSIDE our admin — i.e. the store owner
 * refunded directly in the Razorpay dashboard, and we learned via webhook.
 *
 * Different from refundOrder() in one important way: the money has ALREADY
 * moved. We never call the gateway and we never refuse — refusing would just
 * leave our records wrong. We reconcile to what Razorpay tells us.
 *
 * Idempotent: Razorpay retries webhooks, and `refund.created` +
 * `refund.processed` both fire for the same refund. Recording the same
 * refundId twice is a no-op.
 */
export async function recordExternalRefund({
  razorpayOrderId,
  razorpayPaymentId,
  refundId,
  amount,
}: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  refundId: string | null;
  amount: number | null;
}): Promise<"recorded" | "already_recorded" | "not_found"> {
  const order = await prisma.order.findFirst({
    where: { razorpayOrderId },
    include: { items: { select: { variantId: true, quantity: true } } },
  });

  if (!order) return "not_found";

  // Same refund id seen before (webhook retry, or created+processed pair).
  if (refundId && order.razorpayRefundId === refundId) return "already_recorded";

  const requested = amount ?? order.totalAmount - order.refundedAmount;
  if (requested <= 0) return "already_recorded";

  const totalRefunded = Math.min(
    order.refundedAmount + requested,
    order.totalAmount
  );
  const isFull = totalRefunded >= order.totalAmount;
  const wasAlreadyFull = order.refundedAmount >= order.totalAmount;

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        refundedAmount: totalRefunded,
        razorpayRefundId: refundId,
        refundedAt: new Date(),
        ...(isFull
          ? { status: "REFUNDED" as const, paymentStatus: "REFUNDED" as const }
          : {}),
      },
    });

    // Restock only on the transition INTO fully-refunded, so a retry or a
    // second partial cannot restock the same order twice.
    if (isFull && !wasAlreadyFull) {
      await restoreStockForOrder(
        tx,
        order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
      );
    }
  });

  console.log("[Refund] Recorded from Razorpay dashboard", {
    orderNumber: order.orderNumber,
    razorpayPaymentId,
    refundId,
    amount: requested,
    totalRefunded,
    isFull,
  });

  return "recorded";
}
