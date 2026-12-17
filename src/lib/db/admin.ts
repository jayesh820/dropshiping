// ============================================
// Admin Data Access Layer
// ============================================
// Server-side Prisma queries for the admin panel.
// Dashboard stats, orders, products, customers, etc.
// ============================================

import "server-only";
import { prisma } from "@/lib/prisma";
import { cache } from "react";

// ── Dashboard Stats ──

export const getDashboardStats = cache(async () => {
  const offset=330*60000;
  const now=new Date(Date.now()+offset);
  const startOfDay=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())-offset);
  const startOfMonth=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)-offset);

  const [
    totalProducts,
    totalOrders,
    ordersToday,
    ordersMonth,
    totalCustomers,
    pendingReviews,
    lowStockVariants,
    revenueMonth,
    lifetime,
    revenueDays,
    recentOrders,
    topProducts,
    orderStatusCounts,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: startOfDay } } }),
    prisma.order.count({ where: { createdAt: { gte: startOfMonth } } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.review.count({ where: { status: "PENDING" } }),
    prisma.productVariant.count({
      where: { isActive: true, availableStock: { lte: 5 }, fulfillmentType: "STOCKED" },
    }),
    prisma.order.aggregate({
      where: { createdAt: { gte: startOfMonth }, paymentStatus: "CAPTURED" },
      _sum: { totalAmount: true, refundedAmount:true }, _count:true,
    }),
    prisma.order.aggregate({
      where: { paymentStatus:"CAPTURED" }, _sum:{ totalAmount:true, refundedAmount:true },
    }),
    prisma.$queryRaw<{day:string;revenue:number}[]>`
      SELECT to_char("createdAt" + interval '5 hours 30 minutes','DD Mon') AS day,
        sum("totalAmount" - "refundedAmount")::float8 AS revenue FROM orders
      WHERE "paymentStatus"='CAPTURED' AND "createdAt">=${startOfMonth}
      GROUP BY 1 ORDER BY min("createdAt")`,
    prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        orderNumber: true,
        shippingName: true,
        totalAmount: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.orderItem.groupBy({
      by: ["productName"],
      where:{order:{paymentStatus:"CAPTURED"}},
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.order.groupBy({
      by: ["status"],
      _count: true,
    }),
  ]);

  const net = (s: typeof lifetime._sum) => (s.totalAmount ?? 0) - (s.refundedAmount ?? 0);
  const avgOrderValue = revenueMonth._count ? Math.round(net(revenueMonth._sum) / revenueMonth._count) : 0;

  return {
    totalProducts,
    totalOrders,
    ordersToday,
    ordersMonth,
    totalCustomers,
    pendingReviews,
    lowStockVariants,
    revenueMonth: net(revenueMonth._sum),
    totalRevenue: net(lifetime._sum),
    revenueDays,
    avgOrderValue,
    recentOrders: recentOrders.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
    })),
    topProducts: topProducts.map((p) => ({
      name: p.productName,
      units: p._sum.quantity || 0,
      revenue: p._sum.totalPrice || 0,
    })),
    orderStatusCounts: orderStatusCounts.map((s) => ({
      name: s.status,
      value: s._count,
    })),
  };
});

// ── Low Stock Variants ──

export const getLowStockVariants = cache(async () => {
  return prisma.productVariant.findMany({
    where: { isActive: true, availableStock: { lte: 5 }, fulfillmentType: "STOCKED" },
    select: {
      id: true,
      sku: true,
      size: true,
      color: true,
      optionLabel: true,
      optionValue: true,
      availableStock: true,
      product: { select: { name: true } },
    },
    orderBy: { availableStock: "asc" },
    take: 10,
  });
});

// ── Admin Orders ──

export const getAdminOrders = cache(async () => {
  return prisma.order.findMany({
    select: {
      id: true,
      orderNumber: true,
      shippingName: true,
      guestEmail: true,
      totalAmount: true,
      status: true,
      paymentStatus: true,
      createdAt: true,
      user: { select: { email: true, name: true } },
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
});

export const getAdminOrderById = cache(async (id: string) => {
  return prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          variant: {
            select: { id: true, product: { select: { slug: true, images: true } } },
          },
        },
      },
      user: { select: { name: true, email: true } },
      coupon: { select: { code: true, type: true, value: true } },
    },
  });
});

// ── Admin Products ──

export const getAdminProducts = cache(async () => {
  return prisma.product.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      images: true,
      isPublished: true,
      isFeatured: true,
      tags: true,
      createdAt: true,
      category: { select: { name: true } },
      variants: {
        select: {
          price: true,
          availableStock: true,
          isActive: true,
        },
      },
      _count: { select: { reviews: true } },
    },
    orderBy: { createdAt: "desc" },
  });
});

// ── Admin Categories ──

export const getAdminCategories = cache(async () => {
  return prisma.category.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isActive: true,
      sortOrder: true,
      isCombo: true,
      image: true,
      _count: { select: { products: true } },
    },
    orderBy: { sortOrder: "asc" },
  });
});

// ── Admin Customers ──

export const getAdminCustomers = cache(async () => {
  return prisma.user.findMany({
    where: { role: "CUSTOMER" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      _count: { select: { orders: true, reviews: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
});

// ── Admin Coupons ──

export const getAdminCoupons = cache(async () => {
  return prisma.coupon.findMany({
    select: {
      id: true,
      code: true,
      description: true,
      type: true,
      value: true,
      maxDiscount: true,
      minOrderAmount: true,
      usageLimit: true,
      usageCount: true,
      isActive: true,
      startsAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
});

// ── Admin Reviews ──

export const getAdminReviews = cache(async () => {
  return prisma.review.findMany({
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      status: true,
      guestAuthor: true,
      isVerifiedPurchase: true,
      createdAt: true,
      product: { select: { name: true, slug: true } },
      user: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
});
