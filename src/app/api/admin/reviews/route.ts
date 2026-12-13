// ============================================
// Admin Reviews API
// ============================================
import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getAdminReviews } from "@/lib/db/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const reviews = await getAdminReviews();

  return NextResponse.json({
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title || "",
      body: r.body || "",
      status: r.status,
      author: r.guestAuthor || r.user?.name || "Anonymous",
      email: r.user?.email || "",
      product: r.product.name,
      productSlug: r.product.slug,
      verified: r.isVerifiedPurchase,
      date: r.createdAt.toISOString(),
    })),
  });
}

// PATCH — Update review status (approve/reject)
export async function PATCH(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { reviewId, status } = await request.json();

  if (!["APPROVED", "REJECTED", "PENDING"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  await prisma.review.update({
    where: { id: reviewId },
    data: { status },
  });

  return NextResponse.json({ success: true });
}

// DELETE — Delete review
export async function DELETE(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { reviewId } = await request.json();

  await prisma.review.delete({
    where: { id: reviewId },
  });

  return NextResponse.json({ success: true });
}
