import "server-only";
import { prisma } from "@/lib/prisma";
import { getRazorpay } from "@/lib/razorpay";
import { restoreStockForOrder } from "@/lib/inventory";

export type RefundOutcome =
  | {
      ok: true;
      pending?: boolean;
      refundedAmount: number;
      totalRefunded: number;
      refundId: string | null;
    }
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
  if (order.paymentStatus !== "CAPTURED" || !order.razorpayPaymentId) {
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

  if (!Number.isSafeInteger(requested) || requested <= 0) {
    return { ok: false, reason: "Refund amount must be more than zero." };
  }
  if (requested > remaining) {
    return {
      ok: false,
      reason: `You can refund at most ₹${(remaining / 100).toLocaleString("en-IN")} on this order.`,
    };
  }

  const gateway = getRazorpay();
  if (!gateway || !order.razorpayOrderId)
    return { ok: false, reason: "Razorpay is unavailable." };
  // Keep in-flight requests separate from settled money. An ambiguous timeout
  // must be reconciled with the provider before initiating another refund.
  const claim = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE id=${orderId} FOR UPDATE`;
    const current = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
    });
    if (
      current.refundedAmount !== alreadyRefunded ||
      (await tx.auditLog.findFirst({
        where: { entity: "Order", entityId: orderId, action: "refund.pending" },
      }))
    )
      return null;
    return tx.auditLog.create({
      data: {
        entity: "Order",
        entityId: orderId,
        action: "refund.pending",
        details: {
          amount: requested,
          actor: actorEmail ?? null,
          reason: reason ?? null,
        },
      },
    });
  });
  if (!claim)
    return {
      ok: false,
      reason:
        "Refund pending or balance changed. Check Razorpay before retrying.",
    };
  try {
    const refund = await gateway.payments.refund(order.razorpayPaymentId, {
      amount: requested,
      speed: "normal",
      notes: {
        orderNumber: order.orderNumber,
        requestId: claim.id,
        reason: (reason ?? "").slice(0, 200),
      },
    });
    if (
      !refund.id ||
      refund.payment_id !== order.razorpayPaymentId ||
      Number(refund.amount) !== requested
    )
      throw new Error("Mismatched refund result");
    await prisma.auditLog.updateMany({
      where: { id: claim.id, action: "refund.pending" },
      data: {
        action: refund.status === "failed" ? "refund.failed" : "refund.pending",
        details: {
          refundId: refund.id,
          amount: requested,
          actor: actorEmail ?? null,
          reason: reason ?? null,
        },
      },
    });
    if (refund.status === "failed")
      return { ok: false, reason: "Razorpay declined the refund." };
    if (refund.status === "processed") {
      await recordExternalRefund({
        razorpayOrderId: order.razorpayOrderId,
        razorpayPaymentId: order.razorpayPaymentId,
        amount: requested,
        refundId: refund.id,
        requestId: claim.id,
        reason,
      });
      return {
        ok: true,
        refundedAmount: requested,
        totalRefunded: alreadyRefunded + requested,
        refundId: refund.id,
      };
    }
    return {
      ok: true,
      pending: true,
      refundedAmount: 0,
      totalRefunded: alreadyRefunded,
      refundId: refund.id,
    };
  } catch (e) {
    const status = (e as { statusCode?: number })?.statusCode;
    if (status && [400, 401, 403, 404, 422].includes(status)) {
      await prisma.auditLog.updateMany({
        where: { id: claim.id, action: "refund.pending" },
        data: { action: "refund.failed" },
      });
      return {
        ok: false,
        reason: "Refund rejected. Review gateway settings and payment details.",
      };
    }
    return {
      ok: false,
      reason:
        "Refund outcome is uncertain. Check Razorpay before taking further action.",
    };
  }
}

export async function recordExternalRefund({
  razorpayOrderId,
  razorpayPaymentId,
  refundId,
  requestId,
  reason,
  amount,
}: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  refundId: string | null;
  requestId?: string;
  reason?: string;
  amount: number | null;
}): Promise<"recorded" | "already_recorded" | "not_found"> {
  if (!refundId || !amount || !Number.isSafeInteger(amount) || amount < 1)
    return "not_found";
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE "razorpayOrderId"=${razorpayOrderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { razorpayOrderId },
      include: { items: true },
    });
    if (!order || order.razorpayPaymentId !== razorpayPaymentId)
      return "not_found";
    await tx.auditLog.updateMany({
      where: {
        entity: "Order",
        entityId: order.id,
        action: "refund.pending",
        OR: [
          { details: { path: ["refundId"], equals: refundId } },
          ...(requestId ? [{ id: requestId }] : []),
        ],
      },
      data: { action: "refund.settled" },
    });
    const seen = await tx.auditLog.findFirst({
      where: {
        entity: "Order",
        entityId: order.id,
        action: "refund.recorded",
        details: { path: ["refundId"], equals: refundId },
      },
    });
    if (
      seen ||
      order.razorpayRefundId === refundId ||
      order.paymentStatus === "REFUNDED"
    )
      return "already_recorded";
    const refundedAmount = order.refundedAmount + amount;
    if (refundedAmount > order.totalAmount)
      throw new Error("Refund requires reconciliation");
    const full = refundedAmount === order.totalAmount;
    await tx.order.update({
      where: { id: order.id },
      data: {
        refundedAmount,
        refundReason: reason,
        razorpayRefundId: refundId,
        refundedAt: new Date(),
        ...(full ? { status: "REFUNDED", paymentStatus: "REFUNDED" } : {}),
      },
    });
    if (full && order.status !== "CANCELLED")
      await restoreStockForOrder(tx, order.items);
    await tx.auditLog.create({
      data: {
        entity: "Order",
        entityId: order.id,
        action: "refund.recorded",
        details: { refundId, amount },
      },
    });
    return "recorded";
  });
}
