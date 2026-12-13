// ============================================
// Admin Orders API
// ============================================
import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getAdminOrders } from "@/lib/db/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orders = await getAdminOrders();

  return NextResponse.json({
    orders: orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customer: o.user?.name || o.shippingName,
      email: o.user?.email || o.guestEmail || "",
      items: o._count.items,
      total: o.totalAmount,
      payment: o.paymentStatus,
      status: o.status,
      date: o.createdAt.toISOString(),
    })),
  });
}

// PATCH — Update order status
export async function PATCH(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { orderId, status } = await request.json();

  const validStatuses = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updateData: Record<string, unknown> = { status };
  if (status === "SHIPPED") updateData.shippedAt = new Date();
  if (status === "DELIVERED") updateData.deliveredAt = new Date();

  const order = await prisma.order.update({
    where: { id: orderId },
    data: updateData,
  });

  return NextResponse.json({ orderNumber: order.orderNumber, status: order.status });
}
