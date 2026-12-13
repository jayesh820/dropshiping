// ============================================
// Cart Item API: PATCH / DELETE
// ============================================
// PATCH → Update item quantity
// DELETE → Remove item from cart
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser, syncUserProfile } from "@/lib/auth";

interface Params {
  params: Promise<{ variantId: string }>;
}

// ── PATCH: Update quantity ──
export async function PATCH(request: NextRequest, { params }: Params) {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const { variantId } = await params;
  const body = await request.json();
  const { quantity } = body;

  if (typeof quantity !== "number" || quantity < 0) {
    return NextResponse.json({ error: "Invalid quantity" }, { status: 400 });
  }

  const cart = await prisma.cart.findUnique({
    where: { userId: profile.id },
  });

  if (!cart) {
    return NextResponse.json({ error: "Cart not found" }, { status: 404 });
  }

  const cartItem = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, variantId },
  });

  if (!cartItem) {
    return NextResponse.json({ error: "Item not in cart" }, { status: 404 });
  }

  if (quantity === 0) {
    await prisma.cartItem.delete({ where: { id: cartItem.id } });
  } else {
    await prisma.cartItem.update({
      where: { id: cartItem.id },
      data: { quantity: Math.min(quantity, 5) },
    });
  }

  return NextResponse.json({ success: true }, { status: 200 });
}

// ── DELETE: Remove item ──
export async function DELETE(_request: NextRequest, { params }: Params) {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const { variantId } = await params;

  const cart = await prisma.cart.findUnique({
    where: { userId: profile.id },
  });

  if (!cart) {
    return NextResponse.json({ error: "Cart not found" }, { status: 404 });
  }

  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id, variantId },
  });

  return NextResponse.json({ success: true }, { status: 200 });
}
