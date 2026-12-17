// ============================================
// Payment: Create Razorpay Order
// ============================================
// POST — Creates a Razorpay order + a PENDING DB order.
// The Razorpay order ID is stored in the DB order for verification.
//
// Flow:
// 1. Client sends cart items + address → this route
// 2. Create a Razorpay order with the server-calculated amount.
// 3. Save a pending order and its fulfillment snapshot.
// 4. Return razorpayOrderId to the client → opens checkout popup
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { quoteCoupon } from "@/lib/coupons";
import { validAddress } from "@/lib/checkout";
import { prepareCheckout } from "@/lib/cj/orders";
import { issue } from "@/lib/cj/client";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/app/api/settings/store/route";
import { checkoutNumber, canAllocate } from "@/lib/orders/checkout";
import { getUser, syncUserProfile } from "@/lib/auth";
import { getRazorpay } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) ?? {};
  const {
    items, // Array of { variantId, quantity }
    address, // Shipping address object
    couponCode, // Optional coupon code
  } = body;

  // ── Validate inputs ──
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  if (
    items.length > 100 ||
    items.some(
      (item) =>
        !item ||
        typeof item.variantId !== "string" ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 999,
    )
  ) {
    return NextResponse.json(
      { error: "Invalid cart item or quantity" },
      { status: 400 },
    );
  }

  if (
    !validAddress(address) ||
    (couponCode != null && typeof couponCode !== "string")
  ) {
    return NextResponse.json(
      { error: "Enter a valid address, mobile number and six-digit PIN code" },
      { status: 400 },
    );
  }

  // ── Auth check ──
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json(
      { error: "Please log in to place an order" },
      { status: 401 },
    );
  }

  const storeSettings = await getStoreSettings();
  if (!storeSettings.onlinePaymentEnabled) {
    return NextResponse.json(
      { error: "Online payments are unavailable." },
      { status: 503 },
    );
  }
  const profile = await syncUserProfile(supabaseUser);
  const userId = profile.id;

  // ── Fetch variants with product details ──
  const variantIds = items.map((i: { variantId: string }) => i.variantId);
  const variants = await prisma.productVariant.findMany({
    where: {
      id: { in: variantIds },
      isActive: true,
      product: { isPublished: true },
    },
    include: {
      product: {
        select: { id: true, name: true, slug: true, images: true },
      },
    },
  });

  if (variants.length !== variantIds.length) {
    return NextResponse.json(
      { error: "Some items are no longer available" },
      { status: 400 },
    );
  }

  // ── Build order items with price snapshot ──
  let fulfillment;
  try {
    fulfillment = await prepareCheckout(items, address.pincode, false);
  } catch (e) {
    return NextResponse.json({ error: issue(e) }, { status: 409 });
  }

  const orderItems = items.map(
    (item: { variantId: string; quantity: number }) => {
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
    },
  );

  // ── Calculate totals ──
  const subtotal = orderItems.reduce(
    (sum: number, i: { totalPrice: number }) => sum + i.totalPrice,
    0,
  );

  // Same admin-configurable rules as the COD path — if these two diverged the
  // customer would be charged a different total than the one displayed.
  const shippingAmount =
    subtotal >= storeSettings.freeShippingThreshold
      ? 0
      : storeSettings.shippingCost;

  // ── Apply coupon if provided ──
  const coupon = couponCode
    ? await quoteCoupon(couponCode, subtotal, userId)
    : null;
  if (couponCode && !coupon)
    return NextResponse.json(
      { error: "Coupon unavailable. Review your cart." },
      { status: 409 },
    );
  const discountAmount = coupon?.discount ?? 0;
  const couponId = coupon?.id ?? null;
  const couponCodeSnapshot = coupon?.code ?? null;
  const totalAmount = subtotal + shippingAmount - discountAmount;
  if (body.expectedTotal !== undefined && body.expectedTotal !== totalAmount)
    return NextResponse.json(
      { error: "The price changed. Reload your cart before paying." },
      { status: 409 },
    );
  if (
    !Number.isSafeInteger(totalAmount) ||
    totalAmount < 100 ||
    totalAmount > 2147483647
  ) {
    return NextResponse.json({ error: "Invalid order total" }, { status: 400 });
  }

  const orderNumber = checkoutNumber(body.checkoutId, [
    userId,
    "online",
    orderItems,
    address,
    couponId,
    totalAmount,
  ]);
  const prior = await prisma.order.findUnique({ where: { orderNumber } });
  if (prior) {
    if (
      prior.userId !== userId ||
      prior.status !== "PENDING" ||
      Date.now() - prior.createdAt.getTime() > 900000
    )
      return NextResponse.json(
        { error: "Check order history before starting a new checkout." },
        { status: 409 },
      );
    return NextResponse.json({
      orderId: prior.id,
      orderNumber,
      amount: prior.totalAmount,
      currency: "INR",
      razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      razorpayOrderId: prior.razorpayOrderId,
      customerName: address.fullName,
      customerEmail: profile.email,
      customerPhone: address.phone,
    });
  }

  // ── Format address ──
  const fullAddress = [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  // ── Create Razorpay order ──
  const razorpay = getRazorpay();
  if (!razorpay) {
    return NextResponse.json(
      { error: "Payment gateway not configured. Please try COD." },
      { status: 503 },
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
  } catch {
    console.error("[Razorpay] Order creation failed");
    return NextResponse.json(
      { error: "Payment gateway error. Please try again." },
      { status: 502 },
    );
  }

  // ── Create DB order (PENDING status until payment verified) ──
  const order = await prisma
    .$transaction(async (tx) => {
      if (!(await canAllocate(tx, items, couponId, userId))) return null;
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId,
          fulfillment,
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

      await tx.auditLog.create({
        data: {
          action: "order.PENDING",
          entity: "Order",
          entityId: newOrder.id,
        },
      });
      return newOrder;
    })
    .catch((e) => {
      if (e?.code === "P2002") return null;
      throw e;
    });
  if (!order)
    return NextResponse.json(
      {
        error:
          "Stock or coupon is reserved, or checkout already started. Check your orders.",
      },
      { status: 409 },
    );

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
