import { prisma } from "@/lib/prisma";
import { cj, CjError, freight } from "./client";

type Item = {
  pid: string;
  productNameEn: string;
  description: string;
  categoryName: string;
  status: string;
  productImageSet: string[];
  variants: {
    vid: string;
    variantSku: string;
    variantKey: string;
    variantImage: string;
    variantSellPrice: number;
    variantWeight: number;
  }[];
};
type Inventory = {
  variantInventories: {
    vid: string;
    inventory: { countryCode: string; totalInventory: number }[];
  }[];
};

export function retail(usd: number, rate: number, margin: number) {
  const price = Math.ceil((usd * rate * 10000) / (100 - margin));
  if (
    !Number.isInteger(margin) ||
    margin < 0 ||
    margin > 95 ||
    !Number.isSafeInteger(price) ||
    price < 1 ||
    price > 2147483647
  )
    throw new CjError("Check USD conversion, variant cost and margin (0–95%).");
  return price;
}
function image(src: string) {
  const url = typeof src === "string" ? URL.parse(src) : null;
  return url?.protocol === "https:" &&
    !url.port &&
    !url.username &&
    !url.password &&
    ["cf.cjdropshipping.com", "cbu01.alicdn.com"].includes(url.hostname)
    ? url.href
    : null;
}
export async function syncProduct(
  pid: string,
  margin: number,
  categoryId?: string,
  inventoryOnly = false,
) {
  if (!/^[\w-]{1,100}$/.test(pid)) throw new CjError("Invalid product ID.");
  const rate = Number(process.env.CJ_USD_INR);
  const origin = process.env.CJ_ORIGIN || "CN";
  if (!/^[A-Z]{2}$/.test(origin)) throw new CjError("Invalid origin.");
  const previous = await prisma.cjProduct.findUnique({ where: { pid } });
  if (inventoryOnly && !previous)
    throw new CjError("Product no longer linked.");
  const p = await cj<Item>("product/query?pid=" + encodeURIComponent(pid));
  if (!p || p.pid !== pid) throw new CjError("CJ product ID mismatch.");
  if (String(p.status) !== "3" || !p.variants?.length) {
    if (previous && p.status != null)
      await prisma.productVariant.updateMany({
        where: { productId: previous.productId },
        data: { availableStock: 0, isActive: false },
      });
    throw new CjError("Product is unavailable for sale.");
  }
  const stock = await cj<Inventory>(
    "product/stock/getInventoryByPid?pid=" + encodeURIComponent(pid),
  );
  if (!Array.isArray(stock?.variantInventories))
    throw new CjError("Missing CJ inventory.");
  const variants = p.variants.map((v) => {
    if (!v.vid || !v.variantSku)
      throw new CjError("Missing variant identifier.");
    const levels =
      stock.variantInventories.find((s) => s.vid === v.vid)?.inventory ?? [];
    const availableStock = levels
      .filter((s) => s.countryCode === origin)
      .reduce((n, s) => n + Number(s.totalInventory), 0);
    if (!Number.isSafeInteger(availableStock) || availableStock < 0)
      throw new CjError("Invalid stock.");
    return {
      vid: v.vid,
      costUsd: +v.variantSellPrice,
      sku: v.variantSku,
      optionLabel: "Variant",
      optionValue: v.variantKey || v.variantSku,
      image: image(v.variantImage),
      weightGrams: Math.round(+v.variantWeight) || null,
      availableStock,
      price: retail(+v.variantSellPrice, rate, margin),
    };
  });
  if (new Set(variants.map((v) => v.vid)).size !== variants.length)
    throw new CjError("Duplicate CJ variant.");
  const images = Array.from(
    new Set(
      [
        ...(p.productImageSet || []).map(image),
        ...variants.map((v) => v.image),
      ].filter((x): x is string => !!x),
    ),
  );
  if (!p.productNameEn || !images.length)
    throw new CjError("Missing product title or trusted images.");
  const sample = variants.find((v) => v.availableStock) ?? variants[0];
  const quotes = await freight(origin, [{ vid: sample.vid, quantity: 1 }]);
  if (!quotes.length && !previous)
    throw new CjError("CJ has no shipping method to India.");
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.cjProduct.findUnique({ where: { pid } });
      if (
        inventoryOnly &&
        existing &&
        previous &&
        existing.syncedAt > previous.syncedAt
      )
        return existing.productId;
      if (previous && !existing) throw new CjError("Product was removed.");
      const category = p.categoryName?.split(">").pop()?.trim() || "Imported";
      if (!categoryId && !existing) {
        const slug = "cj-" + category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        categoryId = (
          await tx.category.upsert({
            where: { slug },
            create: { slug, name: category },
            update: {},
          })
        ).id;
      }
      const details = {
        name: p.productNameEn,
        description: (p.description || "")
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
        images,
        categoryId: categoryId || undefined,
      };
      const data = {
        origin,
        margin: inventoryOnly && existing ? existing.margin : margin,
        freight: quotes,
        syncedAt: new Date(),
      };
      const productId =
        existing?.productId ??
        (
          await tx.product.create({
            data: {
              ...details,
              slug: "cj-" + pid.toLowerCase(),
              features: [],
              tags: ["CJ"],
              isPublished: true,
              supplier: { create: { pid, ...data } },
            },
          })
        ).id;
      if (existing) {
        if (!inventoryOnly)
          await tx.product.update({ where: { id: productId }, data: details });
        await tx.cjProduct.update({ where: { pid }, data });
      }
      await tx.productVariant.updateMany({
        where: {
          productId,
          supplier: { is: { vid: { notIn: variants.map((v) => v.vid) } } },
        },
        data: { isActive: false, availableStock: 0 },
      });
      for (const { vid, costUsd, ...v } of variants) {
        const link = await tx.cjVariant.findUnique({
          where: { vid },
          include: { variant: true },
        });
        if (link && link.variant.productId !== productId)
          throw new CjError("CJ variant belongs to another product.");
        const availability = {
          availableStock: quotes.length ? v.availableStock : 0,
          isActive: !!quotes.length,
        };
        if (link) {
          await tx.productVariant.update({
            where: { id: link.variantId },
            data: {
              ...(!inventoryOnly ? v : {}),
              ...availability,
              supplier: { update: { costUsd } },
            },
          });
        } else
          await tx.productVariant.create({
            data: {
              ...v,
              ...availability,
              productId,
              supplier: { create: { vid, costUsd } },
            },
          });
      }
      return productId;
    },
    { timeout: 30000 },
  );
}
