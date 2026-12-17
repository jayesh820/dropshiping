// ============================================
// My Orders API
// ============================================
// GET → Fetch current user's order history
// ============================================

import { NextResponse } from "next/server";
import { safeTracking } from "@/lib/checkout";
import { prisma } from "@/lib/prisma";
import { getUser, syncUserProfile } from "@/lib/auth";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ orders: [] }, { status: 200 });
  }

  const profile = await syncUserProfile(supabaseUser);

  const orders = await prisma.order.findMany({
    where: { userId: profile.id },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      razorpayOrderId:true,
      refundedAmount:true,
      subtotal: true,
      shippingAmount: true,
      discountAmount: true,
      totalAmount: true,
      couponCode: true,
      shippingName: true,
      shippingPhone: true,
      shippingAddress: true,
      shippingCity: true,
      shippingState: true,
      shippingPincode: true,
      // Manual courier tracking — the customer needs to SEE what the admin
      // typed in, otherwise the field is write-only and useless.
      courierName: true,
      trackingNumber: true,
      trackingUrl: true,
      shippedAt: true,
      deliveredAt: true,
      createdAt: true,
      items: {
        select: {
          productName: true,
          variantSize: true,
          variantColor: true,
          variantOption: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    orders: orders.map(({razorpayOrderId,...o}) => ({
      paymentMethod:razorpayOrderId?"razorpay":"cod",
      ...o,
      trackingUrl:safeTracking(o.trackingUrl),
      createdAt: o.createdAt.toISOString(),
      shippedAt: o.shippedAt?.toISOString() ?? null,
      deliveredAt: o.deliveredAt?.toISOString() ?? null,
    })),
  }, { status: 200 });
}
