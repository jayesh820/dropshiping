// ============================================
// Admin Dashboard API
// ============================================
// GET → Fetch dashboard stats from DB
// ============================================

import { enabled } from "@/lib/cj/client";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getDashboardStats, getLowStockVariants } from "@/lib/db/admin";
import { variantLabel } from "@/lib/utils";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const admin = await isAdmin(supabaseUser.id);
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [stats, lowStock] = await Promise.all([
    getDashboardStats(),
    getLowStockVariants(),
  ]);

  return NextResponse.json({
    ...stats,
    cjStatus:enabled()?await prisma.cjFulfillment.count({where:{state:{in:["RETRY","FAILED","REVIEW"]}}}).then(n=>n+" needing attention").catch(()=>"Migration required"):"Setup required",
    // Jewellery is largely single-SKU, so size/color are usually null. This
    // interpolated them straight into the string, which rendered literally as
    // "Antique Lakshmi Haar — null / null" on the dashboard. variantLabel()
    // returns null when there is nothing to show, so the product name stands
    // alone; a plating variant still gets its "Plating: Gold" suffix.
    lowStock: lowStock.map((v) => {
      const label = variantLabel({
        optionText: v.optionValue
          ? `${v.optionLabel ?? "Option"}: ${v.optionValue}`
          : null,
        size: v.size,
        color: v.color,
      });
      return {
        name: label ? `${v.product.name} — ${label}` : v.product.name,
        stock: v.availableStock,
        sku: v.sku,
      };
    }),
  });
}
