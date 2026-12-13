// ============================================
// Inventory Service Layer
// ============================================
// Stock movement for orders, including COMBO expansion.
//
// POLICY (client decision): overselling is ALLOWED.
// Stock is permitted to go negative — that is the signal the admin acts on
// (surfaced in the dashboard low-stock panel as an OVERSOLD row). We do NOT
// block or throw, because a failed order costs a real sale; a negative number
// costs a phone call.
//
// WHERE THIS IS CALLED FROM (the two paths are NOT symmetric):
//   • COD      → api/orders/route.ts, inside the order-creation transaction.
//   • Razorpay → api/payments/verify/route.ts, inside the capture transaction.
//     NOT create-order: that route writes a PENDING order *before* the customer
//     pays, so deducting there would burn stock on every abandoned checkout.
// ============================================

import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export interface StockMovement {
  variantId: string;
  quantity: number;
}

/**
 * Expand ordered variants into the variants whose stock should actually move.
 *
 * A combo product holds no stock of its own: selling one deducts its
 * COMPONENTS. Any ordered variant belonging to a product with ComboComponent
 * rows is replaced by those components, multiplied by the ordered quantity.
 * Everything else passes through untouched.
 *
 * Quantities for the same variant are summed, so a component appearing in two
 * different combos in one cart produces a single correct decrement.
 */
export async function expandComboComponents(
  tx: Prisma.TransactionClient,
  items: StockMovement[]
): Promise<StockMovement[]> {
  if (items.length === 0) return [];

  // Which ordered variants belong to combo products?
  const orderedVariants = await tx.productVariant.findMany({
    where: { id: { in: items.map((i) => i.variantId) } },
    select: {
      id: true,
      product: {
        select: {
          comboComponents: {
            select: { componentVariantId: true, quantity: true },
          },
        },
      },
    },
  });

  const comboMap = new Map<string, { componentVariantId: string; quantity: number }[]>();
  for (const v of orderedVariants) {
    const components = v.product.comboComponents;
    if (components.length > 0) comboMap.set(v.id, components);
  }

  // Merge into a single movement per variant
  const merged = new Map<string, number>();
  const add = (variantId: string, qty: number) =>
    merged.set(variantId, (merged.get(variantId) ?? 0) + qty);

  for (const item of items) {
    const components = comboMap.get(item.variantId);
    if (components) {
      for (const c of components) {
        add(c.componentVariantId, c.quantity * item.quantity);
      }
    } else {
      add(item.variantId, item.quantity);
    }
  }

  return Array.from(merged.entries()).map(([variantId, quantity]) => ({
    variantId,
    quantity,
  }));
}

/**
 * Decrement stock for the given movements, inside an existing transaction.
 *
 * Concurrency: the decrement is expressed as a single UPDATE evaluated by
 * Postgres under a row lock, so two simultaneous orders cannot lose an update.
 * No raised isolation level is needed.
 *
 * Only STOCKED variants move; PRINT_ON_DEMAND ones are ignored by design.
 * Items are sorted by id so every transaction takes row locks in the same
 * order — this prevents deadlocks on multi-item orders.
 */
export async function deductStock(
  tx: Prisma.TransactionClient,
  items: StockMovement[]
): Promise<void> {
  const ordered = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

  for (const { variantId, quantity } of ordered) {
    if (quantity <= 0) continue;
    await tx.productVariant.updateMany({
      where: { id: variantId, fulfillmentType: "STOCKED" },
      data: { availableStock: { decrement: quantity } },
    });
  }
}

/**
 * Convenience: expand combos then deduct, in one call.
 */
export async function applyStockForOrder(
  tx: Prisma.TransactionClient,
  items: StockMovement[]
): Promise<void> {
  const movements = await expandComboComponents(tx, items);
  await deductStock(tx, movements);
}

/**
 * Return stock to shelf — the exact inverse of deductStock().
 *
 * Used when an order is refunded or cancelled. Shares the same ordering and
 * row-lock properties, so it is safe alongside concurrent orders.
 *
 * NOTE ON OVERSELLING: stock is allowed to go negative (client decision), so a
 * restock may simply bring a variant back from -2 to 0. That is correct — the
 * negative recorded a real shortfall and refunding it genuinely clears it.
 */
export async function restockItems(
  tx: Prisma.TransactionClient,
  items: StockMovement[]
): Promise<void> {
  const ordered = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

  for (const { variantId, quantity } of ordered) {
    if (quantity <= 0) continue;
    await tx.productVariant.updateMany({
      where: { id: variantId, fulfillmentType: "STOCKED" },
      data: { availableStock: { increment: quantity } },
    });
  }
}

/**
 * Convenience: expand combos then restock, in one call.
 * Mirrors applyStockForOrder() so a refund returns exactly what the sale took.
 */
export async function restoreStockForOrder(
  tx: Prisma.TransactionClient,
  items: StockMovement[]
): Promise<void> {
  const movements = await expandComboComponents(tx, items);
  await restockItems(tx, movements);
}
