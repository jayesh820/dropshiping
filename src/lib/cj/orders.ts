import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { safeTracking } from "@/lib/checkout";
import { expandComboComponents, type StockMovement } from "@/lib/inventory";
import { cj, enabled, freight, CjError, issue, type Line } from "./client";
import type { Prisma } from "@/generated/prisma/client";

export async function prepareCheckout(
  items: StockMovement[],
  zip: string,
  cod: boolean,
) {
  const parts = await expandComboComponents(prisma, items);
  const rows = await prisma.productVariant.findMany({
    where: { id: { in: parts.map((p) => p.variantId) } },
    include: { product: { select: { tags: true } } },
  });
  if (
    !parts.length ||
    parts.some((p) => {
      const v = rows.find((row) => row.id === p.variantId);
      return (
        !v ||
        !v.isActive ||
        (v.fulfillmentType === "STOCKED" &&
          v.availableStock - v.reservedStock < p.quantity)
      );
    })
  )
    throw new CjError("Insufficient stock. Please update your cart.");
  const tagged = rows.some((r) => r.product.tags.includes("CJ"));
  if (!enabled()) {
    if (tagged)
      throw new CjError("Supplier checkout is currently unavailable.");
    return;
  }
  const links = await prisma.cjVariant.findMany({
    where: { variantId: { in: rows.map((v) => v.id) } },
    include: {
      variant: { include: { product: { include: { supplier: true } } } },
    },
  });
  if (!links.length && !tagged) return;
  if (cod) throw new CjError("Imported products require online payment.");
  const origin = links[0]?.variant.product.supplier?.origin;
  if (
    !origin ||
    links.length !== parts.length ||
    links.some((l) => l.variant.product.supplier?.origin !== origin)
  )
    throw new CjError("Order imported and local items separately.");
  const lines = links.map((l) => ({
    vid: l.vid,
    quantity: parts.find((p) => p.variantId === l.variantId)!.quantity,
  }));
  const [option] = await freight(origin, lines, zip);
  if (!option)
    throw new CjError("No shipping option is available for this PIN code.");
  return {
    create: {
      lines,
      origin,
      carrier: option.carrier,
      state: "AWAITING_PAYMENT",
    },
  };
}

export async function enqueue(tx: Prisma.TransactionClient, orderId: string) {
  if (!enabled()) return;
  await tx.cjFulfillment.updateMany({
    where: { orderId, state: "AWAITING_PAYMENT" },
    data: { state: "QUEUED", nextRun: new Date() },
  });
}
type Detail = {
  orderId: string;
  orderStatus: string;
  trackNumber?: string;
  logisticName?: string;
  trackingProvider?: string;
  trackingUrl?: string;
};
export async function processOrder(orderId: string, manual = false) {
  if (!enabled()) return;
  const lease = randomUUID();
  const claim = await prisma.cjFulfillment.updateMany({
    where: {
      orderId,
      OR: [
        {
          state: {
            in: manual
              ? ["FAILED", "QUEUED", "RETRY", "TRACKING", "REVIEW"]
              : ["QUEUED", "RETRY", "TRACKING"],
          },
          ...(manual ? {} : { nextRun: { lte: new Date() } }),
        },
        { state: "RUNNING", nextRun: { lte: new Date() } },
      ],
    },
    data: { lease, state: "RUNNING", nextRun: new Date(Date.now() + 300000) },
  });
  if (!claim.count) return;
  const job = await prisma.cjFulfillment.findUniqueOrThrow({
    where: { orderId },
    include: { order: true },
  });
  const o = job.order;
  const where = { orderId, lease };
  const finish = async (
    state: string,
    error: string | null = null,
    remoteStatus = job.remoteStatus,
    detail?: Detail,
  ) => {
    const attempts =
      state === "RETRY" || state === "FAILED" ? job.attempts + 1 : 0;
    await prisma.$transaction(async (tx) => {
      const result = await tx.cjFulfillment.updateMany({
        where,
        data: {
          state,
          error,
          remoteStatus,
          lease: null,
          attempts,
          nextRun: new Date(
            Date.now() +
              (attempts ? Math.min(3600000, 30000 * 2 ** attempts) : 900000),
          ),
        },
      });
      if (!result.count) return;
      if (detail) {
        const delivered = remoteStatus === "DELIVERED";
        const shipped = remoteStatus === "SHIPPED" || delivered;
        await tx.order.updateMany({
          where: {
            id: orderId,
            paymentStatus: "CAPTURED",
            refundedAmount: 0,
            status: { in: ["CONFIRMED", "PROCESSING", "SHIPPED"] },
          },
          data: {
            courierName:
              detail.trackingProvider || detail.logisticName || undefined,
            trackingNumber: detail.trackNumber || undefined,
            trackingUrl: safeTracking(detail.trackingUrl) ?? undefined,
            ...(shipped
              ? {
                  shippedAt: o.shippedAt ?? new Date(),
                  status: delivered ? "DELIVERED" : "SHIPPED",
                  deliveredAt: delivered ? new Date() : undefined,
                }
              : {}),
            ...(remoteStatus === "UNSHIPPED" && o.status === "CONFIRMED"
              ? { status: "PROCESSING" }
              : {}),
          },
        });
      }
      if (
        state !== "TRACKING" ||
        remoteStatus !== job.remoteStatus ||
        (detail?.trackNumber ?? null) !== o.trackingNumber
      )
        await tx.auditLog.create({
          data: {
            entity: "Order",
            entityId: orderId,
            action: "cj." + state,
            details: { remoteStatus, error, attempts },
          },
        });
    });
  };
  try {
    const cancelled =
      ["CANCELLED", "REFUNDED"].includes(o.status) ||
      o.paymentStatus === "REFUNDED";
    if (cancelled && !job.remoteId)
      return await (job.attempts
        ? finish(
            "REVIEW",
            "Check CJ by store order number after a failed submission.",
          )
        : finish("CANCELLED"));
    if (
      !cancelled &&
      (o.paymentStatus !== "CAPTURED" ||
        !o.razorpayPaymentId ||
        !o.razorpayOrderId ||
        o.refundedAmount !== 0)
    )
      return await finish(
        "REVIEW",
        "Requires a verified payment with no refunds.",
      );
    if (
      !cancelled &&
      (await prisma.auditLog.findFirst({
        where: { entity: "Order", entityId: orderId, action: "refund.pending" },
      }))
    )
      return await finish(
        "REVIEW",
        "A refund is pending. Reconcile the payment before retrying.",
      );
    let remoteId = job.remoteId;
    if (!remoteId) {
      if (!["CONFIRMED", "PROCESSING"].includes(o.status))
        return await finish("REVIEW", "Check order status.");
      const stillPaid = await prisma.order.findFirst({
        where: {
          id: orderId,
          paymentStatus: "CAPTURED",
          refundedAmount: 0,
          status: { in: ["CONFIRMED", "PROCESSING"] },
        },
      });
      if (!stillPaid)
        return await finish(
          "REVIEW",
          "Payment or order changed during submission.",
        );
      const result = await cj<{ orderId: string }>(
        "shopping/order/createOrderV2",
        {
          orderNumber: o.orderNumber,
          shippingZip: o.shippingPincode,
          shippingCountryCode: "IN",
          shippingCountry: "India",
          shippingProvince: o.shippingState,
          shippingCity: o.shippingCity,
          shippingPhone: o.shippingPhone,
          shippingCustomerName: o.shippingName,
          shippingAddress: o.shippingAddress,
          fromCountryCode: job.origin,
          logisticName: job.carrier,
          payType: 3,
          products: job.lines as Line[],
        },
      );
      if (!result?.orderId || typeof result.orderId !== "string")
        throw new CjError("Missing CJ order reference.");
      remoteId = result.orderId;
      await prisma.cjFulfillment.update({ where, data: { remoteId } });
    }
    const query = "?orderId=" + encodeURIComponent(remoteId);
    const detail = await cj<Detail>("shopping/order/getOrderDetail" + query);
    if (!detail?.orderStatus || (detail.orderId && detail.orderId !== remoteId))
      throw new CjError("Invalid CJ order details.");
    const status = detail.orderStatus;
    const current = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });
    if (["CANCELLED", "REFUNDED"].includes(current.status)) {
      if (["CREATED", "IN_CART"].includes(status)) {
        await cj("shopping/order/deleteOrder" + query, undefined, "DELETE");
        return await finish("CANCELLED", null, "DELETED");
      }
      if (status === "CANCELLED")
        return await finish("CANCELLED", null, status);
      return await finish(
        "REVIEW",
        "Contact CJ to cancel this confirmed shipment.",
        status,
      );
    }
    if (status === "CANCELLED" || current.refundedAmount > 0)
      return await finish(
        "REVIEW",
        "Reconcile order and refund with CJ.",
        status,
      );
    await finish(
      status === "DELIVERED" ? "DONE" : "TRACKING",
      null,
      status,
      detail,
    );
  } catch (e) {
    await finish(job.attempts >= 5 ? "FAILED" : "RETRY", issue(e));
  }
}

export async function pollOrders() {
  const jobs = await prisma.cjFulfillment.findMany({
    where: {
      OR: [
        {
          state: { in: ["RUNNING", "RETRY", "TRACKING", "QUEUED"] },
          nextRun: { lte: new Date() },
        },
        {
          state: { in: ["TRACKING", "DONE", "QUEUED", "AWAITING_PAYMENT"] },
          order: {
            OR: [
              { status: { in: ["CANCELLED", "REFUNDED"] } },
              { refundedAmount: { gt: 0 } },
            ],
          },
        },
        { state: "AWAITING_PAYMENT", order: { paymentStatus: "CAPTURED" } },
      ],
    },
    orderBy: { nextRun: "asc" },
    take: 5,
  });
  for (const job of jobs) {
    await prisma.cjFulfillment.updateMany({
      where: {
        orderId: job.orderId,
        state: { in: ["AWAITING_PAYMENT", "DONE", "TRACKING"] },
      },
      data: { state: "QUEUED", nextRun: new Date() },
    });
    await processOrder(job.orderId);
  }
  return jobs.length;
}
