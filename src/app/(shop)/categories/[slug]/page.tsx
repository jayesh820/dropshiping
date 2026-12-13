// ============================================
// Category Page (Server Component)
// ============================================
// Fetches category products from DB and passes to client.
// ============================================

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductsByCategory, computeProductMeta, getUniqueSizes } from "@/lib/db/products";
import { getCategoryBySlug, getCategories } from "@/lib/db/categories";
import CategoryClient from "./CategoryClient";
import { BRAND } from "@/lib/brand";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  const name = category?.name || slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  return {
    title: `${name} — ${BRAND.name}`,
    description: category?.description || `Shop ${name} at ${BRAND.name}. Explore the collection.`,
  };
}

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ slug: c.slug }));
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;

  const [category, rawProducts, sizes] = await Promise.all([
    getCategoryBySlug(slug),
    getProductsByCategory(slug),
    getUniqueSizes(),
  ]);

  // For virtual categories (new-arrivals, bestsellers), category may be null
  if (!category && rawProducts.length === 0) {
    notFound();
  }

  const categoryName = category?.name || slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const categoryDesc = category?.description || "";

  // Flatten products for the client
  const products = rawProducts.map((p) => {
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
      // `size` is nullable since the jewellery conversion — drop nulls.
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

  return (
    <CategoryClient
      categoryName={categoryName}
      categorySlug={slug}
      categoryDesc={categoryDesc}
      products={products}
      sizes={sizes}
    />
  );
}
