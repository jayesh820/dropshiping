import { timingSafeEqual } from "node:crypto";
import { enabled, issue } from "@/lib/cj/client";
import { pollOrders } from "@/lib/cj/orders";
import { syncProduct } from "@/lib/cj/catalog";
import { prisma } from "@/lib/prisma";

export const maxDuration = 180;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = Buffer.from(request.headers.get("authorization") || "");
  const expected = Buffer.from("Bearer " + secret);
  if (
    !secret ||
    secret.length < 24 ||
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  )
    return new Response(null, { status: 401 });
  if (!enabled()) return Response.json({ enabled: false });
  const orders = await pollOrders();
  const recentFailures = await prisma.auditLog.findMany({
    where: {
      action: "cj.stock.error",
      createdAt: { gt: new Date(Date.now() - 600000) },
    },
    select: { entityId: true },
  });
  const products = await prisma.cjProduct.findMany({
    where: {
      productId: {
        notIn: recentFailures
          .map((r) => r.entityId)
          .filter((id): id is string => !!id),
      },
      syncedAt: { lt: new Date(Date.now() - 3600000) },
    },
    orderBy: { syncedAt: "asc" },
    take: 3,
  });
  let failures = 0;
  for (const p of products) {
    try {
      await syncProduct(p.pid, p.margin, undefined, true);
    } catch (e) {
      failures++;
      await prisma.auditLog.create({
        data: {
          action: "cj.stock.error",
          entity: "Product",
          entityId: p.productId,
          details: { error: issue(e) },
        },
      });
    }
  }
  return Response.json(
    { orders, products: products.length, failures },
    { status: failures ? 502 : 200 },
  );
}
