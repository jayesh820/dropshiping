import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cj, enabled, issue } from "@/lib/cj/client";
import { syncProduct } from "@/lib/cj/catalog";
import { processOrder } from "@/lib/cj/orders";

export const maxDuration = 120;
async function act(form: FormData) {
  "use server";
  const { profile } = await requireAdmin();
  const type = String(form.get("action"));
  const id = String(form.get("id") || "").trim();
  let message = "Sync finished. Check the updated status below.";
  try {
    if (type === "test") {
      await cj("product/getCategory");
      message = "CJ authenticated. Category request succeeded.";
    } else if (type === "sync") {
      await syncProduct(
        id,
        Number(form.get("margin")),
        String(form.get("category") || ""),
      );
      message = "Product synced. Check publication and stock below.";
    } else if (type === "order") await processOrder(id, true);
    else return;
    await prisma.auditLog.create({
      data: {
        userId: profile.id,
        entity: "CJ",
        entityId: id,
        action: "admin.cj." + type,
      },
    });
  } catch (e) {
    message = issue(e);
  }
  redirect("/admin/cj?message=" + encodeURIComponent(message));
}
const button = "rounded bg-volt text-bg px-4 py-2 text-sm font-semibold";
const panel = "space-y-4 rounded-lg border border-line bg-surface p-5";
export default async function CJ({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  await requireAdmin();
  const { message } = await searchParams;
  const ready =
    enabled() && !!process.env.CJ_API_KEY && Number(process.env.CJ_USD_INR) > 0;
  const [products, jobs, categories, history, failures] = ready
    ? await Promise.all([
        prisma.cjProduct.findMany({
          include: { product: { select: { name: true, isPublished: true } } },
          orderBy: { syncedAt: "desc" },
        }),
        prisma.cjFulfillment.findMany({
          where: { state: { not: "AWAITING_PAYMENT" } },
          include: {
            order: { select: { orderNumber: true, trackingNumber: true } },
          },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.category.findMany({
          where: { isActive: true, isCombo: false },
          orderBy: { name: "asc" },
        }),
        prisma.auditLog.findMany({
          where: { entity: "Order", action: { startsWith: "cj." } },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.auditLog.findMany({
          where: { action: "cj.stock.error" },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ])
    : [[], [], [], [], []];
  return (
    <div className="space-y-6 text-paper">
      <h1 className="text-2xl font-bold">CJ Dropshipping</h1>
      {message && (
        <p role="status" className={panel}>
          {message}
        </p>
      )}
      {!ready ? (
        <p className={panel}>
          Setup required. Apply the supplier migration and configure CJ_API_KEY,
          CJ_USD_INR, CJ_ENABLED and CRON_SECRET on the server. Then restart.
        </p>
      ) : (
        <>
          <section className={panel}>
            <form action={act} className="flex flex-wrap items-center gap-4">
              <button name="action" value="test" className={button}>
                Test connection
              </button>
              <span>
                Configured · {process.env.CJ_ORIGIN || "CN"} to India · ₹
                {process.env.CJ_USD_INR} per USD
              </span>
            </form>
            <h2 className="text-lg font-semibold">Import a product</h2>
            <form action={act} className="flex flex-wrap items-end gap-3">
              <label>
                CJ product ID
                <input
                  required
                  name="id"
                  className="admin-input"
                  maxLength={100}
                />
              </label>
              <label>
                Gross margin %
                <input
                  required
                  name="margin"
                  type="number"
                  min="0"
                  max="95"
                  className="admin-input"
                />
              </label>
              <label>
                Category
                <select name="category" className="admin-input">
                  <option value="">Use CJ category or keep current</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button className={button} name="action" value="sync">
                Import and publish
              </button>
            </form>
            <p className="text-sm text-muted">
              Prices exclude freight and fees. Full sync replaces supplier copy,
              images, SKUs, prices and stock. Scheduled stock updates preserve
              local prices and copy.
            </p>
          </section>
          <section className={panel}>
            <h2 className="font-semibold">
              Linked products · {products.length}
            </h2>
            {products.map((p) => (
              <form
                key={p.pid}
                action={act}
                className="flex flex-wrap items-center gap-3 border-t border-line pt-3"
              >
                <div className="min-w-0 flex-1 break-words">
                  <Link
                    className="text-volt"
                    href={"/admin/products/" + p.productId}
                  >
                    {p.product.name}
                  </Link>
                  <p className="text-sm">
                    {p.product.isPublished ? "Published" : "Draft"} · {p.pid} ·{" "}
                    {p.syncedAt.toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}{" "}
                    IST
                  </p>
                  {failures.some(
                    (f) =>
                      f.entityId === p.productId && f.createdAt > p.syncedAt,
                  ) && (
                    <p role="alert">
                      Last stock refresh failed. Check CJ and retry.
                    </p>
                  )}
                  <details>
                    <summary>Sample shipping quotes</summary>
                    {(
                      p.freight as {
                        carrier: string;
                        usd: number;
                        days: string;
                      }[]
                    ).map((q, i) => (
                      <p key={i}>
                        {q.carrier} · USD {q.usd} · {q.days} days
                      </p>
                    ))}
                  </details>
                </div>
                <input type="hidden" name="id" value={p.pid} />
                <label>
                  Margin %
                  <input
                    className="admin-input"
                    type="number"
                    min="0"
                    max="95"
                    name="margin"
                    defaultValue={p.margin}
                    required
                  />
                </label>
                <button className={button} name="action" value="sync">
                  Full sync
                </button>
              </form>
            ))}
          </section>
          <section className={panel}>
            <h2 className="font-semibold">Fulfillment · {jobs.length}</h2>
            <p>
              Approve and pay supplier orders in CJ. Resolve refunds and
              confirmed cancellations there before retrying.
            </p>
            {jobs.map((j) => (
              <form
                key={j.orderId}
                action={act}
                className="space-y-2 border-t border-line pt-3 break-words"
              >
                <Link className="text-volt" href={"/admin/orders/" + j.orderId}>
                  {j.order.orderNumber}
                </Link>
                <p>
                  {j.state} · CJ {j.remoteId || "pending"} · {j.remoteStatus} ·{" "}
                  {j.order.trackingNumber} · {j.attempts} consecutive failures
                </p>
                {j.error && <p role="alert">{j.error}</p>}
                <input type="hidden" name="id" value={j.orderId} />
                {!["DONE", "CANCELLED", "RUNNING"].includes(j.state) && (
                  <button className={button} name="action" value="order">
                    Retry or refresh
                  </button>
                )}
                <details>
                  <summary>Recent history</summary>
                  {history
                    .filter((h) => h.entityId === j.orderId)
                    .map((h) => (
                      <p key={h.id}>
                        {h.createdAt.toISOString()} · {h.action} ·{" "}
                        {JSON.stringify(h.details)}
                      </p>
                    ))}
                </details>
              </form>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
