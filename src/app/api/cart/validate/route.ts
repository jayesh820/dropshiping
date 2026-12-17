// ============================================
// Cart validation
// ============================================
// POST { variantIds: string[] } → which of these are still buyable, and what
// they cost right now.
//
// WHY THIS EXISTS
// The cart lives in the browser's localStorage and holds a SNAPSHOT of each
// item — name, price, image — taken when it was added. Nothing re-checks that
// snapshot, so an item whose product was deleted, unpublished or deactivated
// keeps rendering in the cart forever.
//
// That is not only cosmetic. Both order paths reject the whole order with
// "Some items are no longer available" if any variant fails to resolve, so a
// customer with one stale line could fill in their address, press Pay, and hit
// a wall that names no item and offers no way forward. This lets the cart find
// out and fix itself BEFORE checkout.
//
// Deliberately public (no auth): guests have carts too, and this returns only
// what the product pages already show.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const variantIds = (body as { variantIds?: unknown })?.variantIds;
  if (!Array.isArray(variantIds) || variantIds.some((v) => typeof v !== "string")) {
    return NextResponse.json({ error: "variantIds must be an array of strings" }, { status: 400 });
  }

  // Nothing to check — don't hit the database.
  if (variantIds.length === 0) {
    return NextResponse.json({ valid: [], removed: [] });
  }

  // Cap the work: a cart this large is a malformed or hostile request, not a
  // real shopper.
  if (variantIds.length > 100) {
    return NextResponse.json({ error: "Too many items" }, { status: 400 });
  }

  const variants = await prisma.productVariant.findMany({
    where: {
      id: { in: variantIds as string[] },
      isActive: true,
      product: { isPublished: true },
    },
    select: {
      id: true,
      price: true,
      availableStock: true,
      fulfillmentType: true,
      product: { select: { name: true,tags:true } },
    },
  });

  const buyable=variants.filter(v=>v.fulfillmentType!=="STOCKED"||v.availableStock>0);
  const found = new Map(buyable.map((v) => [v.id, v]));

  return NextResponse.json({
    // Current price is returned so the cart can correct a stale snapshot
    // rather than showing one number and charging another.
    valid: buyable.map((v) => ({
      variantId: v.id,
      price: v.price,
      name: v.product.name,
      onlineOnly:v.product.tags.includes("CJ"),
      // Combos and print-on-demand items are never "out of stock"; only
      // STOCKED variants track inventory.
      inStock: v.fulfillmentType !== "STOCKED" || v.availableStock > 0,
    })),
    // Anything the database no longer offers: deleted, unpublished, or
    // deactivated. The cart drops these and tells the customer.
    removed: (variantIds as string[]).filter((id) => !found.has(id)),
  });
}
