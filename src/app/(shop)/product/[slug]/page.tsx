// ============================================
// Product Detail Page (Server Component)
// ============================================
// Fetches product from DB, generates SEO metadata,
// serializes data for the client component.
// ============================================

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getProductBySlug,
  getRelatedProducts,
  getAllProducts,
  computeProductMeta,
} from "@/lib/db/products";
import ProductDetailClient from "./ProductDetailClient";
import type {
  SerializedProduct,
  SerializedRelatedProduct,
} from "./ProductDetailClient";
import { BRAND } from "@/lib/brand";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return { title: `Product Not Found — ${BRAND.name}` };
  }

  const variants = product.variants;
  const price = variants.length > 0 ? Math.min(...variants.map((v) => v.price)) : 0;
  const priceDisplay = `₹${(price / 100).toLocaleString("en-IN")}`;
  const desc = product.description || "";

  return {
    title: `${product.name} — ${BRAND.name}`,
    description: `${desc.slice(0, 155)}…`,
    keywords: [
      product.name,
      product.category?.name || "Accessories",
      "accessories",
      `${BRAND.name}`,
      "gifts",
      ...product.tags,
    ],
    openGraph: {
      title: `${product.name} — ${priceDisplay}`,
      description: desc.slice(0, 155),
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} — ${priceDisplay}`,
      description: desc.slice(0, 155),
    },
  };
}

export async function generateStaticParams() {
  const products = await getAllProducts();
  return products.map((product) => ({
    slug: product.slug,
  }));
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const categorySlug = product.category?.slug || "uncategorized";

  // Fetch related products
  const rawRelated = await getRelatedProducts(product.id, categorySlug, 4);

  // Compute derived fields
  const activeVariants = product.variants.filter((v) => v.isActive && v.availableStock > 0);
  const allVariants = product.variants;
  const lowestPrice = allVariants.length > 0 ? Math.min(...allVariants.map((v) => v.price)) : 0;
  const highestCompare = allVariants.some((v) => v.compareAtPrice)
    ? Math.max(...allVariants.filter((v) => v.compareAtPrice).map((v) => v.compareAtPrice!))
    : null;

  const approvedReviews = product.reviews;
  const avgRating = approvedReviews.length > 0
    ? Math.round((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length) * 10) / 10
    : 0;

  // Serialize product for client component
  const serializedProduct: SerializedProduct = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    price: lowestPrice,
    compareAtPrice: highestCompare,
    image: product.images[0] || "",
    images: product.images,
    category: product.category?.name || "Uncategorized",
    categorySlug,
    description: product.description || "",
    features: product.features,
    variants: allVariants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      // Don't coerce to "#000" — a null hex means "no swatch", which the
      // selectors render as a text pill instead of a black square.
      colorHex: v.colorHex,
      optionLabel: v.optionLabel,
      optionValue: v.optionValue,
      optionHex: v.optionHex,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      inStock: v.isActive && v.availableStock > 0,
    })),
    reviews: approvedReviews.map((r) => ({
      id: r.id,
      author: r.guestAuthor || r.user?.name || "Anonymous",
      rating: r.rating,
      title: r.title,
      body: r.body,
      date: r.createdAt.toISOString(),
      verified: r.isVerifiedPurchase,
    })),
    avgRating,
    reviewCount: approvedReviews.length,
    tags: product.tags,
    isNew: product.tags.includes("new"),
    isSoldOut: activeVariants.length === 0,
  };

  // Serialize related products
  const serializedRelated: SerializedRelatedProduct[] = rawRelated.map((p) => {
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
    };
  });

  return <ProductDetailClient product={serializedProduct} relatedProducts={serializedRelated} />;
}
