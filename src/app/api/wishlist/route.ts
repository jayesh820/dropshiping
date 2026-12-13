// ============================================
// Wishlist API: GET / POST / DELETE
// ============================================
// GET    → Fetch current user's wishlist items
// POST   → Add product to wishlist (toggle)
// DELETE → Clear entire wishlist
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser, syncUserProfile } from "@/lib/auth";

// Helper: get or create wishlist for user
async function getOrCreateWishlist(userId: string) {
  let wishlist = await prisma.wishlist.findUnique({
    where: { userId },
  });

  if (!wishlist) {
    wishlist = await prisma.wishlist.create({
      data: { userId },
    });
  }

  return wishlist;
}

// ── GET: Fetch wishlist ──
export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ items: [] }, { status: 200 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: profile.id },
    include: {
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              images: true,
              tags: true,
              category: { select: { name: true, slug: true } },
              variants: {
                where: { isActive: true },
                select: {
                  price: true,
                  compareAtPrice: true,
                  availableStock: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!wishlist) {
    return NextResponse.json({ items: [] }, { status: 200 });
  }

  const items = wishlist.items.map((wi) => {
    const p = wi.product;
    const activeVariants = p.variants.filter((v) => v.availableStock > 0);
    const price = p.variants.length > 0
      ? Math.min(...p.variants.map((v) => v.price))
      : 0;
    const compareAtPrice = p.variants.some((v) => v.compareAtPrice)
      ? Math.max(...p.variants.filter((v) => v.compareAtPrice).map((v) => v.compareAtPrice!))
      : null;

    return {
      productId: p.id,
      productName: p.name,
      productSlug: p.slug,
      price,
      compareAtPrice,
      image: p.images[0] || "",
      category: p.category?.name || "Uncategorized",
      categorySlug: p.category?.slug || "uncategorized",
      addedAt: wi.createdAt.toISOString(),
      isSoldOut: activeVariants.length === 0,
    };
  });

  return NextResponse.json({ items }, { status: 200 });
}

// ── POST: Toggle product in wishlist ──
export async function POST(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const body = await request.json();
  const { productId } = body;

  if (!productId) {
    return NextResponse.json({ error: "productId is required" }, { status: 400 });
  }

  const wishlist = await getOrCreateWishlist(profile.id);

  // Check if already wishlisted
  const existing = await prisma.wishlistItem.findFirst({
    where: { wishlistId: wishlist.id, productId },
  });

  if (existing) {
    // Remove (toggle off)
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return NextResponse.json({ wishlisted: false }, { status: 200 });
  }

  // Add (toggle on)
  await prisma.wishlistItem.create({
    data: { wishlistId: wishlist.id, productId },
  });

  return NextResponse.json({ wishlisted: true }, { status: 200 });
}

// ── DELETE: Clear wishlist ──
export async function DELETE() {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await syncUserProfile(supabaseUser);
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: profile.id },
  });

  if (wishlist) {
    await prisma.wishlistItem.deleteMany({ where: { wishlistId: wishlist.id } });
  }

  return NextResponse.json({ success: true }, { status: 200 });
}
