// ============================================
// Payment confirmation — shared by BOTH paths
// ============================================
// An order can be confirmed from two directions:
//
//   1. The browser returning from the Razorpay popup  → api/payments/verify
//   2. Razorpay's server-to-server webhook            → api/webhooks/razorpay
//
// Path 2 exists because path 1 is not reliable: if the customer closes the tab,
// loses signal, or the redirect fails, the money is captured at Razorpay while
// the order sits PENDING forever — invisible to both the customer and the
// store owner. The webhook is the safety net.
//
// Because both can fire for the same payment (and Razorpay retries webhooks),
// this MUST be idempotent. Idempotency comes from the conditional update:
// `updateMany({ where: { id, paymentStatus: "PENDING" } })` only matches while
// the order is still pending, so whichever path arrives second changes zero
// rows and stops — stock is never deducted twice, coupons never double-counted.
// ============================================

import "server-only";
import { enabled } from "@/lib/cj/client";
import { enqueue } from "@/lib/cj/orders";
import { prisma } from "@/lib/prisma";
import { applyStockForOrder,expandComboComponents } from "@/lib/inventory";
import { sendOrderEmails } from "@/lib/notifications/orderEmails";
import { variantLabel } from "@/lib/utils";

export type ConfirmOutcome =
  | { status: "mismatch" }
  | { status: "confirmed"; orderNumber: string; orderId: string }
  | { status: "already_processed"; orderNumber: string; orderId: string }
  | { status: "not_found" };

/**
 * Confirm a pending order after a successful Razorpay capture.
 *
 * Safe to call multiple times for the same payment — the second and later
 * calls return `already_processed` without touching stock or coupons.
 *
 * @param razorpayOrderId Razorpay's order id (our `Order.razorpayOrderId`)
 * @param razorpayPaymentId Razorpay's payment id
 * @param razorpaySignature Present on the browser path; webhooks sign the whole body instead
 */
export async function confirmRazorpayOrder({
  amount,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  source,
}: {
  amount: number;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string | null;
  source: "browser" | "webhook";
}): Promise<ConfirmOutcome> {
  const order = await prisma.order.findFirst({
    where: { razorpayOrderId },
    include: {
      items: {
        select: {
          variantId: true,
          quantity: true,
          productName: true,
          variantSize: true,
          variantColor: true,
          variantOption: true,
          unitPrice: true,
        },
      },
      user: { select: { email: true } },
    },
  });

  if (!order) return { status: "not_found" };
  if (order.totalAmount !== amount) return { status: "mismatch" };

  // A failed payment attempt may be followed by a captured retry on the same order.
  if (!["PENDING", "FAILED", "AUTHORIZED"].includes(order.paymentStatus)) {
    if (order.paymentStatus !== "CAPTURED" || order.razorpayPaymentId !== razorpayPaymentId) {
      return { status: "mismatch" };
    }
    // Already handled by the other path (or a webhook retry). Not an error.
    return {
      status: "already_processed",
      orderNumber: order.orderNumber,
      orderId: order.id,
    };
  }

  const outcome = await prisma.$transaction(async (tx) => {
    // THE IDEMPOTENCY GATE. Conditional on paymentStatus still being PENDING,
    // so two concurrent callers cannot both proceed — Postgres serialises the
    // row update and the loser matches zero rows.
    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: "PENDING", paymentStatus: { in: ["PENDING", "FAILED", "AUTHORIZED"] } },
      data: {
        status: "CONFIRMED",
        paymentStatus: "CAPTURED",
        razorpayPaymentId,
        ...(razorpaySignature ? { razorpaySignature } : {}),
      },
    });

    if (claimed.count === 0) {
      const captured = await tx.order.findFirst({
        where: { id: order.id, paymentStatus: "CAPTURED", razorpayPaymentId },
        select: { id: true },
      });
      if (!captured) return { status: "mismatch" as const };
      return {
        status: "already_processed" as const,
        orderNumber: order.orderNumber,
        orderId: order.id,
      };
    }

    // Preserve a captured payment even if a late callback arrives after the hold.
    await tx.auditLog.create({data:{entity:"Order",entityId:order.id,action:"payment.captured",details:{source}}});
    // Everything below runs EXACTLY ONCE per order, guarded by the claim above.
    await applyStockForOrder(
      tx,
      order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
    );

    const parts=await expandComboComponents(tx,order.items);
    const short=await tx.productVariant.findFirst({where:{
      id:{in:parts.map(p=>p.variantId)},fulfillmentType:"STOCKED",availableStock:{lt:0}
    }});
    if(short){
      await tx.auditLog.create({data:{entity:"Order",entityId:order.id,action:"stock.review"}});
      if(enabled())await tx.cjFulfillment.updateMany({where:{orderId:order.id},data:{state:"REVIEW",error:"Stock changed after checkout. Confirm availability before retrying."}});
    }else await enqueue(tx,order.id);
    if (order.couponId) {
      await tx.coupon.update({
        where: { id: order.couponId },
        data: { usageCount: { increment: 1 } },
      });
    }

    if (order.userId) {
      const cart = await tx.cart.findUnique({ where: { userId: order.userId } });
      if (cart) await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    console.log("[Payment] Order confirmed", {
      orderNumber: order.orderNumber,
      razorpayPaymentId,
      source,
    });

    return {
      status: "confirmed" as const,
      orderNumber: order.orderNumber,
      orderId: order.id,
    };
  });

  // ── Confirmation emails ──
  // OUTSIDE the transaction (never hold a DB transaction open across a network
  // call), and only on a genuine first confirmation — so a webhook retry, or
  // the browser arriving after the webhook, does not email the customer twice.
  if (outcome.status === "confirmed") {
    const recipient = order.user?.email ?? order.guestEmail;
    if (recipient) {
      await sendOrderEmails({
        orderNumber: order.orderNumber,
        customerName: order.shippingName,
        customerEmail: recipient,
        items: order.items.map((i) => ({
          productName: i.productName,
          variantLabel: variantLabel({
            optionText: i.variantOption,
            size: i.variantSize,
            color: i.variantColor,
          }),
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        subtotal: order.subtotal,
        shippingAmount: order.shippingAmount,
        discountAmount: order.discountAmount,
        totalAmount: order.totalAmount,
        paymentMethod: "online",
        shippingAddress: order.shippingAddress,
        shippingCity: order.shippingCity,
        shippingState: order.shippingState,
        shippingPincode: order.shippingPincode,
        shippingPhone: order.shippingPhone,
      });
    }
  }

  return outcome;
}

/**
 * Mark a pending order as failed (webhook `payment.failed`).
 * No stock was deducted for a pending order, so nothing to restore.
 */
export async function markRazorpayOrderFailed(
  razorpayOrderId: string
): Promise<boolean> {
  const result = await prisma.order.updateMany({
    where: { razorpayOrderId, paymentStatus: "PENDING" },
    data: { paymentStatus: "FAILED" },
  });
  return result.count > 0;
}
