// ============================================
// Admin — Variant Search (combo component picker)
// ============================================
// GET /api/admin/variants?q=jhumka
//
// Returns purchasable variants for attaching to a combo. Combo components
// point at a VARIANT, not a product, because stock lives on the variant —
// for a single-SKU jewellery item the picker resolves to its only variant,
// so it still feels like picking a product.
//
// Products that are themselves combos are excluded: nesting a combo inside
// a combo would make stock expansion recursive.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  const variants = await prisma.productVariant.findMany({
    where: {
      isActive: true,
      // Never offer a combo as a component of another combo.
      product: {
        NOT: {tags:{has:"CJ"}},
        category: { isCombo: false },
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { slug: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
    },
    select: {
      id: true,
      sku: true,
      size: true,
      color: true,
      optionLabel: true,
      optionValue: true,
      price: true,
      availableStock: true,
      product: {
        select: { name: true, images: true, category: { select: { name: true } } },
      },
    },
    orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
    take: 40,
  });

  return NextResponse.json({
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      productName: v.product.name,
      categoryName: v.product.category?.name ?? "Uncategorised",
      image: v.product.images[0] ?? null,
      // One human-readable line describing which variant this is.
      variantLabel:
        [v.optionValue ? `${v.optionLabel ?? "Option"}: ${v.optionValue}` : null, v.size, v.color]
          .filter(Boolean)
          .join(" / ") || null,
      price: v.price,
      stock: v.availableStock,
    })),
  });
}
