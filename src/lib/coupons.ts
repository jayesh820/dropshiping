import "server-only";
import { prisma } from "@/lib/prisma";

export async function quoteCoupon(
  code: string,
  subtotal: number,
  userId?: string,
) {
  if (
    !code.trim() ||
    code.length > 80 ||
    !Number.isSafeInteger(subtotal) ||
    subtotal <= 0
  )
    return null;
  const c = await prisma.coupon.findUnique({
    where: { code: code.trim().toUpperCase() },
  });
  const now = new Date();
  if (
    !c?.isActive ||
    c.startsAt > now ||
    (c.expiresAt && c.expiresAt <= now) ||
    subtotal < (c.minOrderAmount ?? 0) ||
    (c.usageLimit !== null && c.usageCount >= c.usageLimit)
  )
    return null;
  if (
    c.isCustomerSpecific &&
    (!userId ||
      !(await prisma.couponAssignment.findUnique({
        where: { couponId_userId: { couponId: c.id, userId } },
      })))
  )
    return null;
  if (
    userId &&
    c.perUserLimit > 0 &&
    (await prisma.order.count({
      where: {
        userId,
        couponId: c.id,
        status: { notIn: ["PENDING", "CANCELLED", "REFUNDED"] },
      },
    })) >= c.perUserLimit
  )
    return null;
  const discount =
    c.type === "PERCENTAGE"
      ? Math.min(
          Math.floor((subtotal * c.value) / 100),
          c.maxDiscount ?? subtotal,
        )
      : c.value;
  return {
    id: c.id,
    code: c.code,
    description: c.description,
    discount: Math.min(subtotal, Math.max(0, discount)),
  };
}
