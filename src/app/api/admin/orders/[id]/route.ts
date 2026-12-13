// ============================================
// Admin: Single Order API
// ============================================
// GET — Fetch one order by ID with all details
// PATCH — Update order status, tracking, notes
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { variantLabel } from "@/lib/utils";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          variant: {
            select: {
              id: true,
              size: true,
              color: true,
              sku: true,
              product: { select: { slug: true, images: true, name: true } },
            },
          },
        },
      },
      user: { select: { name: true, email: true, phone: true } },
      coupon: { select: { code: true, type: true, value: true } },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: order.id,
    orderNumber: order.orderNumber,
    date: order.createdAt.toISOString(),
    customer: {
      name: order.user?.name || order.shippingName,
      email: order.user?.email || order.guestEmail || "",
      phone: order.shippingPhone,
    },
    shippingAddress: {
      fullAddress: order.shippingAddress,
      name: order.shippingName,
      city: order.shippingCity,
      state: order.shippingState,
      pincode: order.shippingPincode,
    },
    items: order.items.map((item) => ({
      name: item.productName,
      variant:
        variantLabel({
          optionText: item.variantOption,
          size: item.variantSize,
          color: item.variantColor,
        }) ?? "",
      sku: item.sku,
      quantity: item.quantity,
      price: item.unitPrice,
      total: item.totalPrice,
      image: item.variant?.product?.images?.[0] || null,
    })),
    subtotal: order.subtotal,
    shipping: order.shippingAmount,
    discount: order.discountAmount,
    total: order.totalAmount,
    coupon: order.couponCode,
    payment: {
      method: order.razorpayOrderId ? "Razorpay" : "Cash on Delivery",
      status: order.paymentStatus,
      razorpayOrderId: order.razorpayOrderId,
      razorpayPaymentId: order.razorpayPaymentId,
    },
    status: order.status,
    courierName: order.courierName || "",
    // Refund state — drives the refund panel in admin
    refundedAmount: order.refundedAmount,
    refundedAt: order.refundedAt?.toISOString() ?? null,
    refundReason: order.refundReason || "",
    razorpayRefundId: order.razorpayRefundId || "",
    trackingNumber: order.trackingNumber || "",
    trackingUrl: order.trackingUrl || "",
    adminNotes: order.adminNote || "",
    shippedAt: order.shippedAt?.toISOString() || null,
    deliveredAt: order.deliveredAt?.toISOString() || null,
  });
}

// PATCH — Update order fields
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const { status, courierName, trackingNumber, trackingUrl, adminNotes } = body;

  const updateData: Record<string, unknown> = {};

  if (status) {
    const valid = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];
    if (!valid.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    updateData.status = status;
    if (status === "SHIPPED") updateData.shippedAt = new Date();
    if (status === "DELIVERED") updateData.deliveredAt = new Date();
  }

  // Manual courier tracking — plain text, deliberately unvalidated so ANY
  // courier works. Empty string clears the field rather than storing "".
  if (courierName !== undefined)
    updateData.courierName = courierName?.trim() || null;
  if (trackingNumber !== undefined)
    updateData.trackingNumber = trackingNumber?.trim() || null;
  if (trackingUrl !== undefined)
    updateData.trackingUrl = trackingUrl?.trim() || null;
  if (adminNotes !== undefined) updateData.adminNote = adminNotes;

  const order = await prisma.order.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json({
    orderNumber: order.orderNumber,
    status: order.status,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    trackingUrl: order.trackingUrl,
    adminNotes: order.adminNote,
  });
}
