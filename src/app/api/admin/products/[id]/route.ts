// ============================================
// Admin Single Product API
// ============================================
import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildSku } from "@/lib/sku";

// GET — Fetch single product with all details
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { slug: true, name: true } },
      variants: {
        where:{isActive:true},
        orderBy: { createdAt: "asc" },
      },
      comboComponents: {
        include: {
          componentVariant: {
            select: {
              id: true,
              sku: true,
              size: true,
              color: true,
              optionLabel: true,
              optionValue: true,
              price: true,
              availableStock: true,
              product: { select: { name: true, images: true } },
            },
          },
        },
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      categorySlug: product.category?.slug || "",
      tags: product.tags,
      features: product.features,
      images: product.images,
      metaTitle: product.metaTitle,
      metaDescription: product.metaDescription,
      isPublished: product.isPublished,
      isFeatured: product.isFeatured,
      variants: product.variants.map((v) => ({
        id: v.id,
        size: v.size ?? "",
        color: v.color ?? "",
        colorHex: v.colorHex ?? "",
        optionLabel: v.optionLabel ?? "",
        optionValue: v.optionValue ?? "",
        optionHex: v.optionHex ?? "",
        price: (v.price / 100).toString(),
        compareAtPrice: v.compareAtPrice ? (v.compareAtPrice / 100).toString() : "",
        stock: v.availableStock.toString(),
        sku: v.sku,
      })),
      comboComponents: product.comboComponents.map((c) => ({
        componentVariantId: c.componentVariantId,
        quantity: c.quantity,
        productName: c.componentVariant.product.name,
        image: c.componentVariant.product.images[0] ?? null,
        sku: c.componentVariant.sku,
        variantLabel:
          [
            c.componentVariant.optionValue
              ? `${c.componentVariant.optionLabel ?? "Option"}: ${c.componentVariant.optionValue}`
              : null,
            c.componentVariant.size,
            c.componentVariant.color,
          ]
            .filter(Boolean)
            .join(" / ") || null,
        price: c.componentVariant.price,
        stock: c.componentVariant.availableStock,
      })),
    },
  });
}

// PUT — Update product
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const {
    name, slug, description, categorySlug, tags, features,
    images, metaTitle, metaDescription, isPublished, isFeatured, variants,
    comboComponents,
  } = body;

  const source=await prisma.product.findUnique({where:{id},select:{tags:true}});
  const imported=source?.tags.includes("CJ");
  if(!source || !Array.isArray(variants) || variants.some(v=>!v || !Number.isFinite(Number(v.price)) || Number(v.price)<=0 || !Number.isSafeInteger(Number(v.stock)) || Number(v.stock)<0))
    return NextResponse.json({error:"Check product, selling prices and inventory."},{status:400});
  if(imported && (!Array.isArray(variants)||variants.some(v=>!v.id||v.id.startsWith("var-"))||comboComponents?.length))
    return NextResponse.json({error:"Import supplier variants through CJ."},{status:400});
  // Find category
  let categoryId: string | null = null;
  if (categorySlug) {
    const cat = await prisma.category.findUnique({ where: { slug: categorySlug } });
    if (cat) categoryId = cat.id;
  }

  await prisma.$transaction(async (tx) => {
    // Update product fields
    await tx.product.update({
      where: { id },
      data: {
        name,
        slug,
        description: description || "",
        categoryId,
        tags: imported?Array.from(new Set([...(tags||[]),"CJ"])):tags||[],
        features: features?.filter((f: string) => f.trim()) || [],
        images: images?.filter((i: string) => i.trim()) || [],
        metaTitle: metaTitle || name,
        metaDescription: metaDescription || "",
        isPublished: isPublished ?? false,
        isFeatured: isFeatured ?? false,
      },
    });

    // Sync variants: delete removed, update existing, create new
    const existingVariants = await tx.productVariant.findMany({
      where: { productId:id,isActive:true },
      select: { id: true,sku:true },
    });
    const existingIds = existingVariants.map((v) => v.id);
    const incomingIds = (variants || [])
      .filter((v: { id: string }) => v.id && !v.id.startsWith("var-"))
      .map((v: { id: string }) => v.id);

    // Delete variants that are no longer present
    const toDelete = existingIds.filter((eid: string) => !incomingIds.includes(eid));
    if (toDelete.length > 0) {
      await tx.cartItem.deleteMany({ where: { variantId: { in: toDelete } } });
      await tx.productVariant.updateMany({where:{id:{in:toDelete}},data:{isActive:false}});
    }

    // Update existing variants & create new ones
    for (const [index, v] of (variants || []).entries()) {
      const variantData = {
        // null, not "Default" — a literal "Default" would pollute
        // getUniqueColors() and render a bogus colour facet on the shop page.
        size: v.size?.trim() || null,
        color: v.color?.trim() || null,
        colorHex: v.colorHex || null,
        optionLabel: v.optionLabel?.trim() || null,
        optionValue: v.optionValue?.trim() || null,
        optionHex: v.optionHex || null,
        price: Math.round(Number(v.price) * 100),
        compareAtPrice: v.compareAtPrice ? Math.round(Number(v.compareAtPrice) * 100) : null,
        availableStock: Number(v.stock) || 0,
        sku: (imported && existingVariants.find(row=>row.id===v.id)?.sku) || buildSku(slug, v, index),
      };

      if (v.id && !v.id.startsWith("var-") && existingIds.includes(v.id)) {
        // Update existing
        await tx.productVariant.update({
          where: { id: v.id },
          data: variantData,
        });
      } else {
        // Create new
        await tx.productVariant.create({
          data: { ...variantData, productId: id },
        });
      }
    }

    // ── Combo components (replace-all) ──
    // Only meaningful when the product sits in a category flagged isCombo.
    // Sent as [{ componentVariantId, quantity }].
    if (Array.isArray(comboComponents)) {
      await tx.comboComponent.deleteMany({ where: { comboProductId: id } });
      for (const c of comboComponents) {
        if (!c?.componentVariantId) continue;
        await tx.comboComponent.create({
          data: {
            comboProductId: id,
            componentVariantId: c.componentVariantId,
            quantity: Math.max(1, Number(c.quantity) || 1),
          },
        });
      }
    }
  });

  return NextResponse.json({ success: true });
}
