// ============================================
// Orders Data Access Layer
// ============================================
// Server-side Prisma queries for orders.
// Used by the account pages to display order history.
// ============================================

import "server-only";
import { prisma } from "@/lib/prisma";
import { cache } from "react";

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  itemCount: number;
  createdAt: Date;
  items: {
    productName: string;
    variantSize: string | null;
    variantColor: string | null;
    variantOption: string | null;
    quantity: number;
    unitPrice: number;
  }[];
}

export interface OrderDetail extends OrderSummary {
  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  couponCode: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
}

/** Get all orders for a user (summary view) */
export const getOrdersByUserId = cache(async (userId: string): Promise<OrderSummary[]> => {
  const orders = await prisma.order.findMany({
    where: { userId },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      totalAmount: true,
      createdAt: true,
      items: {
        select: {
          productName: true,
          variantSize: true,
          variantColor: true,
          variantOption: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return orders.map((o) => ({
    ...o,
    itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
  }));
});

/** Get a single order by orderNumber (with full details) */
export const getOrderByNumber = cache(async (orderNumber: string, userId: string): Promise<OrderDetail | null> => {
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      subtotal: true,
      shippingAmount: true,
      discountAmount: true,
      totalAmount: true,
      createdAt: true,
      shippingName: true,
      shippingPhone: true,
      shippingAddress: true,
      shippingCity: true,
      shippingState: true,
      shippingPincode: true,
      couponCode: true,
      courierName: true,
      trackingNumber: true,
      trackingUrl: true,
      items: {
        select: {
          productName: true,
          variantSize: true,
          variantColor: true,
          variantOption: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
  });

  if (!order) return null;

  return {
    ...order,
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
  };
});

/** Get recent orders count (for dashboard/account) */
export const getOrderCount = cache(async (userId: string): Promise<number> => {
  return prisma.order.count({ where: { userId } });
});
