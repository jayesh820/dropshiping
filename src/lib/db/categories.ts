// ============================================
// Category Data Access Layer
// ============================================
// Server-side Prisma queries for categories.
// ============================================

import "server-only";
import { prisma } from "@/lib/prisma";
import { cache } from "react";

export interface CategoryWithCount {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  sortOrder: number;
  _count: { products: number };
}

/** Get all active categories with product counts */
export const getCategories = cache(async (): Promise<CategoryWithCount[]> => {
  const rows = await prisma.category.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      image: true,
      sortOrder: true,
      products: { where: { isPublished: true }, take: 1, orderBy: { createdAt: "desc" }, select: { images: true } },
      _count: {
        select: {
          products: { where: { isPublished: true } },
        },
      },
    },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map(({ products, ...category }) => ({
    ...category,
    image: category.image || products[0]?.images[0] || null,
  }));
});

/** Get a single category by slug */
export const getCategoryBySlug = cache(async (slug: string) => {
  return prisma.category.findUnique({
    where: { slug, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      image: true,
    },
  });
});
