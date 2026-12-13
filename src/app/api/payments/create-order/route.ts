// ============================================
// Payment: Create Razorpay Order
// ============================================
// POST — Creates a Razorpay order + a PENDING DB order.
// The Razorpay order ID is stored in the DB order for verification.
//
// Flow:
// 1. Client sends cart items + address → this route
// 2. We create a DB order (status: PENDING, payment: PENDING)
// 3. We create a Razorpay order with the same amount
// 4. Return razorpayOrderId to the client → opens checkout popup
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/app/api/settings/store/route";
import { generateOrderNumber } from "@/lib/utils";
import { getUser, syncUserProfile } from "@/lib/auth";
import { getRazorpay } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    items,       // Array of { variantId, quantity }
    address,     // Shipping address object
    couponCode,  // Optional coupon code
  } = body;

  // ── Validate inputs ──
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  if (items.some(item => !item || typeof item.variantId !== "string" || !Number.isSafeInteger(item.quantity) || item.quantity < 1)) {
    return NextResponse.json({ error: "Invalid cart item or quantity" }, { status: 400 });
  }

  if (!address || !address.fullName || !address.phone || !address.line1 || !address.city || !address.state || !address.pincode) {
    return NextResponse.json({ error: "Complete address is required" }, { status: 400 });
  }

  // ── Auth check ──
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Please log in to place an order" }, { status: 401 });
  }

  const storeSettings = await getStoreSettings();
  if (!storeSettings.onlinePaymentEnabled) {
    return NextResponse.json({ error: "Online payments are unavailable." }, { status: 503 });
  }
  const profile = await syncUserProfile(supabaseUser);
  const userId = profile.id;

  // ── Fetch variants with product details ──
  const variantIds = items.map((i: { variantId: string }) => i.variantId);
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true, product: { isPublished: true } },
    include: {
      product: {
        select: { id: true, name: true, slug: true, images: true },
      },
    },
  });

  if (variants.length !== variantIds.length) {
    return NextResponse.json({ error: "Some items are no longer available" }, { status: 400 });
  }

  // ── Build order items with price snapshot ──
  const orderItems = items.map((item: { variantId: string; quantity: number }) => {
    const variant = variants.find((v) => v.id === item.variantId)!;
    return {
      variantId: variant.id,
      productName: variant.product.name,
      variantSize: variant.size,
      variantColor: variant.color,
      variantOption: variant.optionValue
        ? `${variant.optionLabel ?? "Option"}: ${variant.optionValue}`
        : null,
      sku: variant.sku,
      fulfillmentType: variant.fulfillmentType,
      quantity: item.quantity,
      unitPrice: variant.price,
      totalPrice: variant.price * item.quantity,
    };
  });

  // ── Calculate totals ──
  const subtotal = orderItems.reduce(
    (sum: number, i: { totalPrice: number }) => sum + i.totalPrice,
    0
  );

  // Same admin-configurable rules as the COD path — if these two diverged the
  // customer would be charged a different total than the one displayed.
  const shippingAmount =
    subtotal >= storeSettings.freeShippingThreshold ? 0 : storeSettings.shippingCost;

  // ── Apply coupon if provided ──
  let discountAmount = 0;
  let couponId: string | null = null;
  let couponCodeSnapshot: string | null = null;

  if (couponCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: couponCode.toUpperCase() },
    });

    if (coupon && coupon.isActive && coupon.usageCount < (coupon.usageLimit || Infinity)) {
      const now = new Date();
      const notExpired = !coupon.expiresAt || coupon.expiresAt > now;
      const started = !coupon.startsAt || coupon.startsAt <= now;
      const meetsMin = !coupon.minOrderAmount || subtotal >= coupon.minOrderAmount;

      if (notExpired && started && meetsMin) {
        if (coupon.type === "PERCENTAGE") {
          discountAmount = Math.floor(subtotal * (coupon.value / 100));
          if (coupon.maxDiscount) {
            discountAmount = Math.min(discountAmount, coupon.maxDiscount);
          }
        } else {
          discountAmount = coupon.value;
        }
        couponId = coupon.id;
        couponCodeSnapshot = coupon.code;
      }
    }
  }

  discountAmount = Math.min(discountAmount, subtotal);
  const totalAmount = subtotal + shippingAmount - discountAmount;
  if (!Number.isSafeInteger(totalAmount) || totalAmount < 0 || totalAmount > 2147483647) {
    return NextResponse.json({ error: "Invalid order total" }, { status: 400 });
  }

  // ── Generate order number ──
  // Shared helper — avoids two divergent implementations (and the
  // 1-3 digit suffix the inline version could produce).
  const orderNumber = generateOrderNumber();

  // ── Format address ──
  const fullAddress = [address.line1, address.line2, address.city, address.state, address.pincode]
    .filter(Boolean)
    .join(", ");

  // ── Create Razorpay order ──
  const razorpay = getRazorpay();
  if (!razorpay) {
    return NextResponse.json(
      { error: "Payment gateway not configured. Please try COD." },
      { status: 503 }
    );
  }

  let razorpayOrder;
  try {
    razorpayOrder = await razorpay.orders.create({
      amount: totalAmount, // Already in paise
      currency: "INR",
      receipt: orderNumber,
      notes: {
        orderNumber,
        userId,
      },
    });
  } catch (err) {
    console.error("[Razorpay] Order creation failed:", err);
    return NextResponse.json(
      { error: "Payment gateway error. Please try again." },
      { status: 502 }
    );
  }

  // ── Create DB order (PENDING status until payment verified) ──
  const order = await prisma.$transaction(async (tx) => {
    const newOrder = await tx.order.create({
      data: {
        orderNumber,
        userId,
        status: "PENDING",
        paymentStatus: "PENDING",
        razorpayOrderId: razorpayOrder.id,
        subtotal,
        shippingAmount,
        discountAmount,
        totalAmount,
        couponId,
        couponCode: couponCodeSnapshot,
        shippingName: address.fullName,
        shippingPhone: address.phone,
        shippingAddress: fullAddress,
        shippingCity: address.city,
        shippingState: address.state,
        shippingPincode: address.pincode,
        items: {
          create: orderItems.map((item) => ({
            variant: { connect: { id: item.variantId } },
            productName: item.productName,
            variantSize: item.variantSize,
            variantColor: item.variantColor,
            variantOption: item.variantOption,
            sku: item.sku,
            fulfillmentType: item.fulfillmentType,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
          })),
        },
      },
    });

    return newOrder;
  });

  // ── Return Razorpay order details for client popup ──
  return NextResponse.json({
    razorpayOrderId: razorpayOrder.id,
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    amount: totalAmount,
    currency: "INR",
    orderNumber: order.orderNumber,
    orderId: order.id,
    customerName: profile.name || address.fullName,
    customerEmail: profile.email,
    customerPhone: address.phone,
  });
}
