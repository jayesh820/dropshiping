// ============================================
// Product Data Access Layer
// ============================================
// Server-side Prisma queries for products.
//
// All functions are "server-only" — they run in
// Server Components or API routes, never in the browser.
// ============================================

import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { cache } from "react";

// ── Types ──

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  images: string[];
  isFeatured: boolean;
  tags: string[];
  category: { name: string; slug: string } | null;
  variants: {
    price: number;
    compareAtPrice: number | null;
    size: string | null;
    color: string | null;
    colorHex: string | null;
    optionLabel: string | null;
    optionValue: string | null;
    optionHex: string | null;
    availableStock: number;
    isActive: boolean;
  }[];
  _count: { reviews: number };
  reviews: { rating: number }[];
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  features: string[];
  images: string[];
  isFeatured: boolean;
  tags: string[];
  createdAt: Date;
  category: { name: string; slug: string } | null;
  variants: {
    id: string;
    sku: string;
    size: string | null;
    color: string | null;
    colorHex: string | null;
    optionLabel: string | null;
    optionValue: string | null;
    optionHex: string | null;
    price: number;
    compareAtPrice: number | null;
    availableStock: number;
    isActive: boolean;
  }[];
  reviews: {
    id: string;
    rating: number;
    title: string | null;
    body: string | null;
    guestAuthor: string | null;
    isVerifiedPurchase: boolean;
    createdAt: Date;
    user: { name: string | null } | null;
  }[];
}

// ── Shared select objects ──

const productListSelect = {
  id: true,
  name: true,
  slug: true,
  images: true,
  isFeatured: true,
  tags: true,
  category: { select: { name: true, slug: true } },
  variants: {
    where: { isActive: true },
    select: {
      price: true,
      compareAtPrice: true,
      size: true,
      color: true,
      colorHex: true,
      optionLabel: true,
      optionValue: true,
      optionHex: true,
      availableStock: true,
      isActive: true,
    },
  },
  _count: { select: { reviews: true } },
  reviews: {
    where: { status: "APPROVED" as const },
    select: { rating: true },
  },
} as const;

const productDetailSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  features: true,
  images: true,
  isFeatured: true,
  tags: true,
  createdAt: true,
  category: { select: { name: true, slug: true } },
  variants: {
    where: { isActive: true },
    select: {
      id: true,
      sku: true,
      size: true,
      color: true,
      colorHex: true,
      optionLabel: true,
      optionValue: true,
      optionHex: true,
      price: true,
      compareAtPrice: true,
      availableStock: true,
      fulfillmentType: true,
      isActive: true,
    },
    // Postgres sorts NULLs last, so all-null jewellery variants would otherwise
    // land in arbitrary order — making the PDP's auto-selected default variant
    // flip between renders. The trailing `sku` guarantees a stable total order.
    orderBy: [
      { optionValue: "asc" },
      { color: "asc" },
      { size: "asc" },
      { sku: "asc" },
    ] as Prisma.ProductVariantOrderByWithRelationInput[],
  },
  reviews: {
    where: { status: "APPROVED" as const },
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      guestAuthor: true,
      isVerifiedPurchase: true,
      createdAt: true,
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" as const },
  },
};

// ── Helper: compute derived fields from product ──

export function computeProductMeta(product: ProductListItem) {
  const activeVariants = product.variants.filter((v) => v.isActive && v.availableStock > 0);
  const allVariants = product.variants;

  // Lowest price across active variants
  const price = allVariants.length > 0
    ? Math.min(...allVariants.map((v) => v.price))
    : 0;

  // Compare-at price (highest for strikethrough effect)
  const compareAtPrice = allVariants.some((v) => v.compareAtPrice)
    ? Math.max(...allVariants.filter((v) => v.compareAtPrice).map((v) => v.compareAtPrice!))
    : null;

  // Main image + hover image
  const image = product.images[0] || "";
  const hoverImage = product.images[1] || null;

  // Stock status
  const isSoldOut = activeVariants.length === 0;
  const isNew = product.tags.includes("new");

  // Average rating
  const approvedReviews = product.reviews;
  const avgRating = approvedReviews.length > 0
    ? Math.round((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length) * 10) / 10
    : 0;
  const reviewCount = product._count.reviews;

  // Swatches — prefer the generic option axis (jewellery, e.g. "Plating: Gold"),
  // falling back to the legacy colour axis. Null-valued variants are skipped so
  // a single-SKU product yields no swatches rather than one blank chip.
  // NOTE: the key stays `uniqueColors` so every existing consumer compiles.
  const swatchSource: [string, string | null][] = allVariants.some((v) => v.optionValue)
    ? allVariants
        .filter((v) => v.optionValue)
        .map((v) => [v.optionValue!, v.optionHex])
    : allVariants
        .filter((v) => v.color)
        .map((v) => [v.color!, v.colorHex]);

  const uniqueColors = Array.from(new Map(swatchSource).entries()).map(
    ([color, colorHex]) => ({ color, colorHex: colorHex || "#000" })
  );

  return {
    price,
    compareAtPrice,
    image,
    hoverImage,
    isSoldOut,
    isNew,
    avgRating,
    reviewCount,
    category: product.category?.name || "Uncategorized",
    categorySlug: product.category?.slug || "uncategorized",
    uniqueColors,
  };
}

// ════════════════════════════════════════════════
// QUERY FUNCTIONS (cached with React cache)
// ════════════════════════════════════════════════

/** Get all published products */
export const getAllProducts = cache(async (): Promise<ProductListItem[]> => {
  return prisma.product.findMany({
    where: { isPublished: true },
    select: productListSelect,
    orderBy: { createdAt: "desc" },
  });
});

/** Get a single product by slug with full details */
export const getProductBySlug = cache(async (slug: string): Promise<ProductDetail | null> => {
  return prisma.product.findUnique({
    where: { slug, isPublished: true },
    select: productDetailSelect,
  }) as Promise<ProductDetail | null>;
});

/** Get featured products (homepage) */
export const getFeaturedProducts = cache(async (limit = 8): Promise<ProductListItem[]> => {
  return prisma.product.findMany({
    where: { isPublished: true, isFeatured: true },
    select: productListSelect,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
});

/** Get new arrivals (tagged "new") */
export const getNewArrivals = cache(async (limit = 8): Promise<ProductListItem[]> => {
  return prisma.product.findMany({
    where: {
      isPublished: true,
      tags: { has: "new" },
    },
    select: productListSelect,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
});

/** Get products by category slug */
export const getProductsByCategory = cache(async (categorySlug: string): Promise<ProductListItem[]> => {
  // Special "virtual" categories
  if (categorySlug === "new-arrivals") {
    return getNewArrivals(50);
  }
  if (categorySlug === "bestsellers") {
    return prisma.product.findMany({
      where: {
        isPublished: true,
        OR: [
          { tags: { has: "bestseller" } },
          { isFeatured: true },
        ],
      },
      select: productListSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  return prisma.product.findMany({
    where: {
      isPublished: true,
      category: { slug: categorySlug },
    },
    select: productListSelect,
    orderBy: { createdAt: "desc" },
  });
});

/** Search products by query */
export const searchProducts = cache(async (query: string): Promise<ProductListItem[]> => {
  const q = query.trim();
  if (!q) return [];

  return prisma.product.findMany({
    where: {
      isPublished: true,
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { tags: { has: q.toLowerCase() } },
        { category: { name: { contains: q, mode: "insensitive" } } },
      ],
    },
    select: productListSelect,
    orderBy: { createdAt: "desc" },
  });
});

/** Get related products (same category, excluding current) */
export const getRelatedProducts = cache(async (productId: string, categorySlug: string, limit = 4): Promise<ProductListItem[]> => {
  return prisma.product.findMany({
    where: {
      isPublished: true,
      id: { not: productId },
      category: { slug: categorySlug },
    },
    select: productListSelect,
    take: limit,
  });
});

/** Get unique colors across all active variants */
export const getUniqueColors = cache(async (): Promise<{ color: string; colorHex: string }[]> => {
  const variants = await prisma.productVariant.findMany({
    // `color` is nullable since the jewellery conversion. Without this guard
    // `distinct` emits a null bucket that renders as a blank filter chip.
    where: { isActive: true, color: { not: null }, product: { isPublished: true } },
    select: { color: true, colorHex: true },
    distinct: ["color"],
  });
  return variants
    .filter((v): v is typeof v & { color: string } => v.color !== null)
    .map((v) => ({ color: v.color, colorHex: v.colorHex || "#000" }));
});

/** Get unique sizes */
export const getUniqueSizes = cache(async (): Promise<string[]> => {
  const variants = await prisma.productVariant.findMany({
    // `size` is nullable since the jewellery conversion — see getUniqueColors.
    // A pure jewellery catalogue returns [], and FilterSidebar then hides the
    // Size facet entirely (it renders only when the array is non-empty).
    where: { isActive: true, size: { not: null }, product: { isPublished: true } },
    select: { size: true },
    distinct: ["size"],
  });
  // Sort legacy clothing sizes in standard order; unknown sizes sort last.
  const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
  const rank = (s: string) => {
    const i = sizeOrder.indexOf(s);
    return i === -1 ? sizeOrder.length : i;
  };
  return variants
    .filter((v): v is typeof v & { size: string } => v.size !== null)
    .map((v) => v.size)
    .sort((a, b) => rank(a) - rank(b));
});
