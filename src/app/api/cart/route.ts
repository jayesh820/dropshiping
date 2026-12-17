// ============================================
// Cart API: GET / POST
// ============================================
// GET  → Fetch current user's cart items
// POST → Add item to cart (or update quantity)
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser, syncUserProfile } from "@/lib/auth";

// Helper: get or create cart for user
async function getOrCreateCart(userId: string) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
    });
  }

  return cart;
}

// ── GET: Fetch cart ──
export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ items: [] }, { status: 200 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const cart = await prisma.cart.findUnique({
    where: { userId: profile.id },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  images: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!cart) {
    return NextResponse.json({ items: [] }, { status: 200 });
  }

  // Serialize for the client
  const items = cart.items.map((ci) => ({
    cartItemId: ci.id,
    variantId: ci.variant.id,
    productId: ci.variant.product.id,
    productName: ci.variant.product.name,
    productSlug: ci.variant.product.slug,
    size: ci.variant.size,
    color: ci.variant.color,
    colorHex: ci.variant.colorHex || "#000",
    price: ci.variant.price,
    compareAtPrice: ci.variant.compareAtPrice,
    quantity: ci.quantity,
    image: ci.variant.product.images[0] || "",
    maxQuantity: Math.min(ci.variant.availableStock, 5),
    inStock: ci.variant.isActive && ci.variant.availableStock > 0,
  }));

  return NextResponse.json({ items }, { status: 200 });
}

// ── POST: Add item to cart ──
export async function POST(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const body = await request.json();
  const { variantId, quantity = 1 } = body;

  if (typeof variantId!=="string" || !variantId || !Number.isSafeInteger(quantity) || quantity<1) {
    return NextResponse.json({ error: "variantId is required" }, { status: 400 });
  }

  // Verify variant exists and is active
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId, product:{isPublished:true} },
  });

  if (!variant || !variant.isActive || (variant.fulfillmentType==="STOCKED" && variant.availableStock<quantity)) {
    return NextResponse.json({ error: "Variant not found or unavailable" }, { status: 404 });
  }

  const cart = await getOrCreateCart(profile.id);

  // Check if item already in cart
  const existingItem = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, variantId },
  });

  if (existingItem) {
    // Update quantity
    const newQty = Math.min(existingItem.quantity + quantity, 5);
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQty },
    });
  } else {
    // Add new item
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        variantId,
        quantity: Math.min(quantity, 5),
      },
    });
  }

  return NextResponse.json({ success: true }, { status: 200 });
}

// ── DELETE: Clear entire cart ──
export async function DELETE() {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const cart = await prisma.cart.findUnique({
    where: { userId: profile.id },
  });

  if (cart) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }

  return NextResponse.json({ success: true }, { status: 200 });
}
