// ============================================
// Coupon Validation API
// ============================================
// POST → Validate a coupon code against the DB
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { code, subtotal } = body;

  if (!code) {
    return NextResponse.json({ error: "Coupon code is required" }, { status: 400 });
  }

  const coupon = await prisma.coupon.findUnique({
    where: { code: code.toUpperCase() },
  });

  if (!coupon || !coupon.isActive) {
    return NextResponse.json({ error: "Invalid coupon code" }, { status: 400 });
  }

  // Check usage limit
  if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
    return NextResponse.json({ error: "This coupon has been fully redeemed" }, { status: 400 });
  }

  // Check dates
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    return NextResponse.json({ error: "This coupon is not yet active" }, { status: 400 });
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
  }

  // Check minimum order
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    const minDisplay = `₹${(coupon.minOrderAmount / 100).toLocaleString("en-IN")}`;
    return NextResponse.json({ error: `Minimum order ${minDisplay} required for this coupon` }, { status: 400 });
  }

  // Calculate discount
  let discount = 0;
  if (coupon.type === "PERCENTAGE") {
    discount = Math.floor(subtotal * (coupon.value / 100));
    if (coupon.maxDiscount) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.value;
  }

  return NextResponse.json({
    code: coupon.code,
    discount,
    description: coupon.description,
  }, { status: 200 });
}
