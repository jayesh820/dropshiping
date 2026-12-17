// ============================================
// Admin Products API
// ============================================
import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getAdminProducts } from "@/lib/db/admin";
import { prisma } from "@/lib/prisma";
import { buildSku } from "@/lib/sku";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const products = await getAdminProducts();

  return NextResponse.json({
    products: products.map((p) => {
      const activeVariants = p.variants.filter((v) => v.isActive);
      const lowestPrice = activeVariants.length > 0 ? Math.min(...activeVariants.map((v) => v.price)) : 0;
      const totalStock = activeVariants.reduce((sum, v) => sum + v.availableStock, 0);

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        image: p.images[0] || "",
        category: p.category?.name || "Uncategorized",
        price: lowestPrice,
        stock: totalStock,
        variants: p.variants.length,
        reviews: p._count.reviews,
        isPublished: p.isPublished,
        isFeatured: p.isFeatured,
        tags: p.tags,
        createdAt: p.createdAt.toISOString(),
      };
    }),
  });
}

// POST — Create a new product
export async function POST(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const {
    name, slug, description, categorySlug, tags, features,
    images, metaTitle, metaDescription, isPublished, isFeatured, variants,
    comboComponents,
  } = body;

  if (!name || !slug) {
    return NextResponse.json({ error: "Name and slug are required" }, { status: 400 });
  }

  if(!Array.isArray(variants)||!variants.length||variants.some(v=>!v || !Number.isFinite(Number(v.price)) || Number(v.price)<=0 || !Number.isSafeInteger(Number(v.stock)) || Number(v.stock)<0))
    return NextResponse.json({error:"Check variant prices and stock."},{status:400});
  // Find category by slug
  let categoryId: string | null = null;
  if (categorySlug) {
    const cat = await prisma.category.findUnique({ where: { slug: categorySlug } });
    if (cat) categoryId = cat.id;
  }

  const product = await prisma.product.create({
    data: {
      name,
      slug,
      description: description || "",
      categoryId,
      tags: tags || [],
      features: features?.filter((f: string) => f.trim()) || [],
      images: images?.filter((i: string) => i.trim()) || [],
      metaTitle: metaTitle || name,
      metaDescription: metaDescription || "",
      isPublished: isPublished || false,
      isFeatured: isFeatured || false,
      variants: {
        create: (variants || []).map((v: {
          size?: string; color?: string; colorHex?: string;
          optionLabel?: string; optionValue?: string; optionHex?: string;
          price: string; compareAtPrice: string; stock: string; sku: string;
        }, index: number) => ({
          // null rather than "Default" — see the PUT route for why.
          size: v.size?.trim() || null,
          color: v.color?.trim() || null,
          colorHex: v.colorHex || null,
          optionLabel: v.optionLabel?.trim() || null,
          optionValue: v.optionValue?.trim() || null,
          optionHex: v.optionHex || null,
          price: Math.round(Number(v.price) * 100), // ₹ to paise
          compareAtPrice: v.compareAtPrice ? Math.round(Number(v.compareAtPrice) * 100) : null,
          availableStock: Number(v.stock) || 0,
          sku: buildSku(slug, v, index),
        })),
      },
    },
  });

  // ── Combo components ──
  // Only meaningful for a product in a category flagged isCombo.
  if (Array.isArray(comboComponents) && comboComponents.length > 0) {
    await prisma.comboComponent.createMany({
      data: comboComponents
        .filter((c: { componentVariantId?: string }) => c?.componentVariantId)
        .map((c: { componentVariantId: string; quantity?: number }) => ({
          comboProductId: product.id,
          componentVariantId: c.componentVariantId,
          quantity: Math.max(1, Number(c.quantity) || 1),
        })),
      skipDuplicates: true,
    });
  }

  return NextResponse.json({ product: { id: product.id, slug: product.slug } }, { status: 201 });
}

// PATCH — Bulk publish/unpublish products
export async function PATCH(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { ids, action } = body as { ids: string[]; action: "publish" | "unpublish" };

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "No product IDs provided" }, { status: 400 });
  }

  if (action !== "publish" && action !== "unpublish") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  await prisma.product.updateMany({
    where: { id: { in: ids } },
    data: { isPublished: action === "publish" },
  });

  return NextResponse.json({ success: true, updated: ids.length });
}

// DELETE — Bulk delete products
export async function DELETE(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const idsParam = searchParams.get("ids");

  if (!idsParam) {
    return NextResponse.json({ error: "No product IDs provided" }, { status: 400 });
  }

  const ids = idsParam.split(",");

  const used=await prisma.product.findFirst({where:{id:{in:ids},variants:{some:{OR:[{orderItems:{some:{}}},{comboUsages:{some:{}}}]}}}});
  if(used) return NextResponse.json({error:"An order or combo uses this product. Unpublish it to preserve its history."},{status:409});

  // Delete related records first (variants, order items referencing variants, reviews)
  // Using a transaction for safety
  await prisma.$transaction(async (tx) => {
    // Delete reviews for these products
    await tx.review.deleteMany({
      where: { productId: { in: ids } },
    });

    // Delete variant-related data
    const variantIds = (await tx.productVariant.findMany({
      where: { productId: { in: ids } },
      select: { id: true },
    })).map((v) => v.id);

    // Delete cart items referencing these variants
    await tx.cartItem.deleteMany({
      where: { variantId: { in: variantIds } },
    });

    // Delete wishlist entries
    await tx.wishlistItem.deleteMany({
      where: { productId: { in: ids } },
    });

    // Delete variants
    await tx.productVariant.deleteMany({
      where: { productId: { in: ids } },
    });

    // Finally delete products
    await tx.product.deleteMany({
      where: { id: { in: ids } },
    });
  });

  return NextResponse.json({ success: true, deleted: ids.length });
}

