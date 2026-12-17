// ============================================
// Admin — Refund an order
// ============================================
// POST /api/admin/orders/[id]/refund
// Body: { amount?: number (paise), reason?: string }
//
// Omit `amount` for a full refund of whatever remains. The double-refund guard
// lives in lib/payments/refund.ts, not here — so the webhook and any future
// caller get the same protection.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { refundOrder } from "@/lib/payments/refund";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if(!body || typeof body!=="object" || Array.isArray(body) || !("reason" in body || "amount" in body))return NextResponse.json({error:"Invalid refund request"},{status:400});

  const amount =
    body.amount === undefined || body.amount === null
      ? undefined
      : Number(body.amount);

  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) {
    return NextResponse.json(
      { error: "Refund amount must be a number greater than zero." },
      { status: 400 }
    );
  }

  const result = await refundOrder({
    orderId: id,
    amount,
    reason: typeof body.reason === "string" ? body.reason.trim() : undefined,
    actorEmail: supabaseUser.email,
  });

  if (!result.ok) {
    // 409: the request was well-formed but the order's state forbids it
    // (already refunded, nothing paid, concurrent refund).
    return NextResponse.json({ error: result.reason }, { status: 409 });
  }

  return NextResponse.json(result);
}
