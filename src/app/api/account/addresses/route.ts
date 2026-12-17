import { getCurrentUserWithProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validAddress } from "@/lib/checkout";

const list = (userId: string) =>
  prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      fullName: true,
      phone: true,
      label: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      state: true,
      pincode: true,
      isDefault: true,
    },
  });
export async function GET() {
  const user = await getCurrentUserWithProfile();
  if (!user) return new Response(null, { status: 401 });
  return Response.json(await list(user.profile.id));
}
export async function POST(request: Request) {
  const user = await getCurrentUserWithProfile();
  if (!user) return new Response(null, { status: 401 });
  const userId = user.profile.id;
  const body = await request.json().catch(() => null);
  const a = body?.address;
  const action = body?.action;
  if (
    !["save", "default", "delete"].includes(action) ||
    (action !== "save" && !a?.id) ||
    (a?.id !== undefined && typeof a.id !== "string") ||
    (action === "save" &&
      (!validAddress({
        ...a,
        line1: a?.addressLine1,
        line2: a?.addressLine2,
      }) ||
        typeof a.label !== "string" ||
        a.label.length > 60))
  )
    return new Response(null, { status: 400 });
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id=${userId} FOR UPDATE`;
    const rows = await tx.address.findMany({
      where: { userId },
      select: { id: true, isDefault: true },
    });
    const current = rows.find((r) => r.id === a.id);
    if (a.id && !current) return false;
    const where = { userId, id: a.id };
    if (action === "delete") {
      await tx.address.deleteMany({ where });
      const next = rows.find((r) => r.id !== a.id);
      if (current?.isDefault && next)
        await tx.address.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
    } else if (action === "default") {
      await tx.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
      await tx.address.updateMany({ where, data: { isDefault: true } });
    } else {
      const data = {
        fullName: a.fullName,
        phone: a.phone,
        label: a.label,
        addressLine1: a.addressLine1,
        addressLine2: a.addressLine2 || "",
        city: a.city,
        state: a.state,
        pincode: a.pincode,
      };
      if (current) await tx.address.updateMany({ where, data });
      else {
        if (rows.length >= 50) return false;
        await tx.address.create({
          data: { ...data, userId, isDefault: !rows.length },
        });
      }
    }
    return true;
  });
  return result
    ? Response.json(await list(userId))
    : new Response(null, { status: 409 });
}
