// ============================================
// Admin Coupons API
// ============================================
import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getAdminCoupons } from "@/lib/db/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const coupons = await getAdminCoupons();

  return NextResponse.json({
    coupons: coupons.map((c) => ({
      ...c,
      startsAt: c.startsAt?.toISOString() || null,
      expiresAt: c.expiresAt?.toISOString() || null,
    })),
  });
}

// POST — Create coupon
export async function POST(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { code, description, type, value, maxDiscount, minOrderAmount, usageLimit, expiresAt } = body;

  if (!code || !type || value === undefined || value === null) {
    return NextResponse.json({ error: "Code, type, and value are required" }, { status: 400 });
  }

  // Value is already in the correct unit from the frontend:
  // - PERCENTAGE: raw number (e.g. 20 for 20%)
  // - FLAT: already in paise from frontend conversion
  // `code` is @unique — without this check a duplicate throws P2002 and reaches
  // the admin as an unexplained 500.
  const existing = await prisma.coupon.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: `A coupon with the code ${code.toUpperCase()} already exists.` },
      { status: 409 }
    );
  }

  const coupon = await prisma.coupon.create({
    data: {
      code: code.toUpperCase(),
      description: description || null,
      type,
      value: Math.round(Number(value)),
      maxDiscount: maxDiscount ? Math.round(Number(maxDiscount)) : null,
      minOrderAmount: minOrderAmount ? Math.round(Number(minOrderAmount)) : null,
      usageLimit: usageLimit ? Number(usageLimit) : null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });

  return NextResponse.json({
    coupon: {
      ...coupon,
      startsAt: coupon.startsAt?.toISOString() || null,
      expiresAt: coupon.expiresAt?.toISOString() || null,
    },
  }, { status: 201 });
}

// PUT — Update an existing coupon.
//
// Before this existed the only way to correct a coupon was to delete and
// recreate it. Deleting is destructive in a way that is not obvious: orders
// reference the coupon, so removing it loses the record of what discount was
// actually given on past sales. Editing keeps that history intact.
//
// `usageCount` is deliberately NOT editable — it is a fact about what has
// already happened, not a setting.
export async function PUT(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const {
    id,
    code,
    description,
    type,
    value,
    maxDiscount,
    minOrderAmount,
    usageLimit,
    expiresAt,
    isActive,
  } = body;

  if (!id) {
    return NextResponse.json({ error: "Coupon ID is required" }, { status: 400 });
  }
  if (!code || !type || value === undefined || value === null) {
    return NextResponse.json(
      { error: "Code, type, and value are required" },
      { status: 400 }
    );
  }

  const current = await prisma.coupon.findUnique({
    where: { id },
    select: { id: true, usageCount: true },
  });
  if (!current) {
    return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  }

  // Renaming onto another coupon's code would throw P2002; catch it here so
  // the admin gets a sentence instead of a 500.
  const clash = await prisma.coupon.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true },
  });
  if (clash && clash.id !== id) {
    return NextResponse.json(
      { error: `Another coupon already uses the code ${code.toUpperCase()}.` },
      { status: 409 }
    );
  }

  // A usage limit below what has already been redeemed would silently disable
  // the coupon and look like a bug. Refuse it and say why.
  const nextLimit = usageLimit ? Number(usageLimit) : null;
  if (nextLimit !== null && nextLimit < current.usageCount) {
    return NextResponse.json(
      {
        error: `This coupon has already been used ${current.usageCount} time(s), so the usage limit cannot be set below ${current.usageCount}.`,
      },
      { status: 400 }
    );
  }

  const coupon = await prisma.coupon.update({
    where: { id },
    data: {
      code: code.toUpperCase(),
      description: description || null,
      type,
      value: Math.round(Number(value)),
      maxDiscount: maxDiscount ? Math.round(Number(maxDiscount)) : null,
      minOrderAmount: minOrderAmount ? Math.round(Number(minOrderAmount)) : null,
      usageLimit: nextLimit,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      ...(typeof isActive === "boolean" ? { isActive } : {}),
    },
  });

  return NextResponse.json({
    coupon: {
      ...coupon,
      startsAt: coupon.startsAt?.toISOString() || null,
      expiresAt: coupon.expiresAt?.toISOString() || null,
    },
  });
}

// DELETE — Delete coupon
export async function DELETE(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const couponId = searchParams.get("id");

  if (!couponId) {
    return NextResponse.json({ error: "Coupon ID is required" }, { status: 400 });
  }

  // A coupon that has been used is referenced by orders. Deleting it would
  // either fail on the foreign key or lose the record of what discount those
  // customers actually received. Deactivating keeps the history and stops
  // future use, which is what "remove this coupon" almost always means.
  const coupon = await prisma.coupon.findUnique({
    where: { id: couponId },
    select: { usageCount: true, code: true },
  });
  if (!coupon) {
    return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  }
  if (coupon.usageCount > 0) {
    return NextResponse.json(
      {
        error: `${coupon.code} has been used on ${coupon.usageCount} order(s), so deleting it would lose that discount history. Switch it off instead — it will stop working immediately.`,
      },
      { status: 409 }
    );
  }

  try {
    await prisma.coupon.delete({
      where: { id: couponId },
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete coupon" }, { status: 500 });
  }
}
