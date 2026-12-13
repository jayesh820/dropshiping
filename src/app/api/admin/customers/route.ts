// ============================================
// Admin Customers API
// ============================================
import { NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getAdminCustomers } from "@/lib/db/admin";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const customers = await getAdminCustomers();

  return NextResponse.json({
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name || "Anonymous",
      email: c.email,
      phone: c.phone || "—",
      orders: c._count.orders,
      reviews: c._count.reviews,
      joinedAt: c.createdAt.toISOString(),
    })),
  });
}
