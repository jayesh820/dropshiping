// ============================================
// Shop Page (Server Component Wrapper)
// ============================================
// Fetches all products from DB, then passes to client for filtering.
// ============================================

import { getAllProducts, computeProductMeta, getUniqueColors, getUniqueSizes } from "@/lib/db/products";
import { getCategories } from "@/lib/db/categories";
import ShopClient from "./ShopClient";

export const dynamic = "force-dynamic";

// Flat product shape for the client component
export interface ShopProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  hoverImage: string | null;
  isNew: boolean;
  isSoldOut: boolean;
  isFeatured: boolean;
  categorySlug: string;
  tags: string[];
  variantColors: string[];
  variantSizes: string[];
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const [rawProducts, categories, colors, sizes] = await Promise.all([
    getAllProducts(),
    getCategories(),
    getUniqueColors(),
    getUniqueSizes(),
  ]);

  // Flatten DB products into simple serializable objects for the client
  const products: ShopProduct[] = rawProducts.map((p) => {
    const meta = computeProductMeta(p);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: meta.price,
      compareAtPrice: meta.compareAtPrice,
      image: meta.image,
      hoverImage: meta.hoverImage,
      isNew: meta.isNew,
      isSoldOut: meta.isSoldOut,
      isFeatured: p.isFeatured,
      categorySlug: meta.categorySlug,
      tags: p.tags,
      // size/color are nullable since the jewellery conversion — drop nulls so
      // the filter facets never receive a blank entry.
      variantColors: [
        ...new Set(p.variants.map((v) => v.color).filter((c): c is string => !!c)),
      ],
      variantSizes: [
        ...new Set(
          p.variants
            .filter((v) => v.availableStock > 0)
            .map((v) => v.size)
            .filter((s): s is string => !!s)
        ),
      ],
    };
  });

  const categoryOptions = categories.map((c) => ({
    label: c.name,
    value: c.slug,
    count: c._count.products,
  }));

  const sizeOptions = sizes.map((s) => ({
    label: s,
    value: s,
  }));

  const colorOptions = colors.map((c) => ({
    label: c.color,
    value: c.color,
  }));

  return (
    <ShopClient
      key={filter || "all"}
      collection={filter}
      products={filter === "new" ? products.filter(p => p.isNew) : filter === "bestsellers" ? products.filter(p => p.isFeatured) : products}
      categoryOptions={categoryOptions}
      sizeOptions={sizeOptions}
      colorOptions={colorOptions}
    />
  );
}
