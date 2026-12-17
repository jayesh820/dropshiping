import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

async function revoke(form: FormData) {
  "use server";
  const { profile } = await requireAdmin();
  const id = String(form.get("id"));
  if (id === profile.id || form.get("confirm") !== "on") return;
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE role='ADMIN' ORDER BY id FOR UPDATE`;
    const actor = await tx.user.findUnique({ where: { id: profile.id } });
    if (actor?.role !== "ADMIN") return;
    await tx.user.update({
      where: { id, role: "ADMIN" },
      data: { role: "CUSTOMER" },
    });
    await tx.auditLog.create({
      data: {
        action: "admin.revoked",
        entity: "User",
        entityId: id,
        userId: profile.id,
      },
    });
  });
  revalidatePath("/admin/team");
}
export default async function Team() {
  const { profile } = await requireAdmin();
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN" },
    select: { id: true, email: true },
  });
  return (
    <section className="space-y-5 text-paper">
      <h1 className="text-2xl font-bold">Administrators</h1>
      <p>
        To grant access, verify the new account and run the private create-admin
        command on the server.
      </p>
      {admins.map((a) => (
        <form
          action={revoke}
          key={a.id}
          className="flex flex-wrap gap-4 border-t border-line py-4"
        >
          <span>{a.email}</span>
          {a.id === profile.id ? (
            "Your account"
          ) : (
            <>
              <input type="hidden" name="id" value={a.id} />
              <label>
                <input required type="checkbox" name="confirm" /> Confirm
                removal
              </label>
              <button className="text-volt">Revoke admin access</button>
            </>
          )}
        </form>
      ))}
    </section>
  );
}
