import { createHash } from "node:crypto";
import { generateOrderNumber } from "@/lib/utils";
import { expandComboComponents, type StockMovement } from "@/lib/inventory";
import type { Prisma } from "@/generated/prisma/client";

export function checkoutNumber(id: unknown, fields: unknown[]) {
  if (typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id))
    return generateOrderNumber();
  return (
    "TRX-" +
    createHash("sha256")
      .update(JSON.stringify([id, ...fields]))
      .digest("hex")
      .slice(0, 24)
      .toUpperCase()
  );
}

// Lock in a stable order. Pending online orders hold units for 15 minutes.
export async function canAllocate(
  tx: Prisma.TransactionClient,
  items: StockMovement[],
  couponId: string | null,
  userId: string,
) {
  const movements = await expandComboComponents(tx, items);
  const since = new Date(Date.now() - 15 * 60000);
  if (couponId) {
    await tx.$queryRaw`SELECT id FROM coupons WHERE id=${couponId} FOR UPDATE`;
    const coupon = await tx.coupon.findUniqueOrThrow({
      where: { id: couponId },
    });
    const held = await tx.order.count({
      where: { couponId, status: "PENDING", createdAt: { gte: since } },
    });
    if (
      coupon.usageLimit !== null &&
      held + coupon.usageCount >= coupon.usageLimit
    )
      return false;
    if (
      coupon.perUserLimit > 0 &&
      (await tx.order.count({
        where: {
          couponId,
          userId,
          OR: [
            { status: "PENDING", createdAt: { gte: since } },
            {
              status: {
                in: ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"],
              },
            },
          ],
        },
      })) >= coupon.perUserLimit
    )
      return false;
  }
  for (const part of movements.sort((a, b) =>
    a.variantId.localeCompare(b.variantId),
  )) {
    const [v] = await tx.$queryRaw<
      {
        availableStock: number;
        reservedStock: number;
        fulfillmentType: string;
      }[]
    >`
      SELECT "availableStock","reservedStock","fulfillmentType" FROM product_variants
      WHERE id=${part.variantId} AND "isActive" FOR UPDATE`;
    if (!v) return false;
    if (v.fulfillmentType !== "STOCKED") continue;
    const pending = await tx.orderItem.findMany({
      where: {
        order: { status: "PENDING", createdAt: { gte: since } },
        OR: [
          { variantId: part.variantId },
          {
            variant: {
              product: {
                comboComponents: {
                  some: { componentVariantId: part.variantId },
                },
              },
            },
          },
        ],
      },
      select: { variantId: true, quantity: true },
    });
    const held =
      (await expandComboComponents(tx, pending)).find(
        (m) => m.variantId === part.variantId,
      )?.quantity ?? 0;
    if (v.availableStock - v.reservedStock - held < part.quantity) return false;
  }
  return true;
}
