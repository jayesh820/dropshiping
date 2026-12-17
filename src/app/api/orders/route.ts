// ============================================
// Orders API: POST (Create Order)
// ============================================
// Creates a real Order + OrderItems in the database.
// Requires the same verified customer as the checkout page.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { quoteCoupon } from "@/lib/coupons";
import { validAddress } from "@/lib/checkout";
import { prepareCheckout } from "@/lib/cj/orders";
import { issue } from "@/lib/cj/client";
import { prisma } from "@/lib/prisma";
import { checkoutNumber, canAllocate } from "@/lib/orders/checkout";
import { applyStockForOrder } from "@/lib/inventory";
import { getStoreSettings } from "@/app/api/settings/store/route";
import { sendOrderEmails } from "@/lib/notifications/orderEmails";
import { variantLabel } from "@/lib/utils";
import { getUser, syncUserProfile } from "@/lib/auth";

// ── POST: Create order ──
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) ?? {};
  const {
    items, // Array of { variantId, quantity }
    address, // Shipping address object
    paymentMethod,
    couponCode, // Optional coupon code
  } = body;

  if (paymentMethod !== "cod") {
    return NextResponse.json(
      { error: "Use Razorpay checkout for online payments." },
      { status: 400 },
    );
  }
  // Validate items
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

  // ── Payment method must be one the store actually offers ──
  // Enforced HERE, not just hidden in the checkout UI: a disabled method must
  // be rejected server-side or it can be re-enabled from the browser.
  const storeSettings = await getStoreSettings();
  if (!storeSettings.codEnabled) {
    return NextResponse.json(
      {
        error:
          "Cash on Delivery is not available right now. Please pay online.",
      },
      { status: 400 },
    );
  }

  // Check if user is logged in
  let userId: string | null = null;
  const supabaseUser = await getUser();

  if (supabaseUser) {
    const profile = await syncUserProfile(supabaseUser);
    userId = profile.id;
  } else {
    return NextResponse.json(
      { error: "Sign in before placing an order" },
      { status: 401 },
    );
  }

  // Fetch all variants with product details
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

  // Validate all variants exist
  if (variants.length !== variantIds.length) {
    return NextResponse.json(
      { error: "Some items are no longer available" },
      { status: 400 },
    );
  }

  // Build order items with price snapshot
  let fulfillment;
  try {
    fulfillment = await prepareCheckout(items, address.pincode, true);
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

  // Calculate totals
  const subtotal = orderItems.reduce(
    (sum: number, i: { totalPrice: number }) => sum + i.totalPrice,
    0,
  );

  // Shipping rules are admin-configurable (was hardcoded ₹999 / ₹49).
  const shippingAmount =
    subtotal >= storeSettings.freeShippingThreshold
      ? 0
      : storeSettings.shippingCost;

  // Apply coupon if provided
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
    totalAmount < 0 ||
    totalAmount > 2147483647
  ) {
    return NextResponse.json({ error: "Invalid order total" }, { status: 400 });
  }

  // Format full address string for snapshot
  const fullAddress = [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  const orderNumber = checkoutNumber(body.checkoutId, [
    userId,
    "cod",
    orderItems,
    address,
    couponId,
    totalAmount,
  ]);
  const prior = await prisma.order.findUnique({ where: { orderNumber } });
  if (prior) {
    if (
      prior.userId !== userId ||
      prior.status !== "CONFIRMED" ||
      Date.now() - prior.createdAt.getTime() > 900000
    )
      return NextResponse.json(
        { error: "Check order history before starting a new checkout." },
        { status: 409 },
      );
    return NextResponse.json({
      orderId: prior.orderNumber,
      total: prior.totalAmount,
      status: prior.status,
    });
  }

  // Create order + items in a transaction
  const order = await prisma
    .$transaction(async (tx) => {
      if (!(await canAllocate(tx, items, couponId, userId))) return null;
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          fulfillment,
          userId,
          guestEmail: null,
          status: "CONFIRMED",
          paymentStatus: "PENDING",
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

      // Deduct stock (COD orders are confirmed on creation).
      await applyStockForOrder(
        tx,
        orderItems.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      );

      // Increment coupon usage
      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { usageCount: { increment: 1 } },
        });
      }

      // Clear user's cart if logged in
      if (userId) {
        const cart = await tx.cart.findUnique({ where: { userId } });
        if (cart) {
          await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        }
      }

      await tx.auditLog.create({
        data: {
          action: "order.CONFIRMED",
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

  // ── Confirmation emails (best-effort) ──
  // Deliberately AFTER the transaction and never awaited into the failure
  // path: the order is already committed, and a mail outage must not turn a
  // successful order into an error for the customer.
  const recipient = supabaseUser?.email;
  if (recipient) {
    await sendOrderEmails({
      orderNumber: order.orderNumber,
      customerName: address.fullName,
      customerEmail: recipient,
      items: orderItems.map((i) => ({
        productName: i.productName,
        variantLabel: variantLabel({
          optionText: i.variantOption,
          size: i.variantSize,
          color: i.variantColor,
        }),
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      subtotal,
      shippingAmount,
      discountAmount,
      totalAmount,
      paymentMethod: "cod",
      shippingAddress: fullAddress,
      shippingCity: address.city,
      shippingState: address.state,
      shippingPincode: address.pincode,
      shippingPhone: address.phone,
    });
  }

  return NextResponse.json(
    {
      orderId: order.orderNumber,
      total: order.totalAmount,
      status: order.status,
    },
    { status: 201 },
  );
}
