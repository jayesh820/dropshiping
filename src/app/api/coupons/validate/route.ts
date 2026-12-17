import { quoteCoupon } from "@/lib/coupons";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const { code, subtotal } = (await request.json().catch(() => null)) ?? {};
  if (typeof code !== "string" || !Number.isSafeInteger(subtotal))
    return Response.json({ error: "Invalid coupon request" }, { status: 400 });
  const user = await getUser();
  const profile = user
    ? await prisma.user.findUnique({
        where: { supabaseId: user.id },
        select: { id: true },
      })
    : null;
  const result = await quoteCoupon(code, subtotal, profile?.id);
  if (!result)
    return Response.json(
      { error: "Coupon unavailable for this cart or account." },
      { status: 400 },
    );
  return Response.json({
    code: result.code,
    discount: result.discount,
    description: result.description,
  });
}
