// ============================================
// Jewellery Store — Database Seed Script
// ============================================
// Seeds a realistic jewellery catalogue for local development:
//   - Jewellery categories + a COMBO category (isCombo = true)
//   - Single-SKU products (size/color = null) — the jewellery default
//   - One product with a plating option axis (optionLabel/optionValue)
//   - One combo product with ComboComponent rows, so stock expansion
//     can be tested end to end
//
// Images are the client's sample photos, copied to /public/products.
// They are DEV SAMPLES (branded "AURA"), not production assets.
//
// Run: npx tsx prisma/seed.ts
// ============================================

import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Guard: never run this against a hosted database.
const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
if (!/(127\.0\.0\.1|localhost)/.test(dbUrl)) {
  console.error(
    "\n✖ REFUSING TO SEED: DATABASE_URL does not point at localhost.\n" +
      "  This script wipes the catalogue. Point .env at local Docker Supabase first.\n"
  );
  process.exit(1);
}

const img = (n: number) => `/products/IMG-20260912-WA${String(n).padStart(4, "0")}.jpg`;

// ₹ → paise
const rs = (rupees: number) => rupees * 100;

interface SeedProduct {
  name: string;
  slug: string;
  description: string;
  features: string[];
  images: string[];
  categorySlug: string;
  price: number; // rupees
  compareAt?: number; // rupees
  stock: number;
  tags: string[];
  isFeatured?: boolean;
  /** Optional plating axis — omit for single-SKU items */
  options?: { label: string; value: string; hex?: string }[];
}

const CATEGORIES = [
  {
    name: "Earrings",
    slug: "earrings",
    description: "Studs, hoops and drops for every day",
    sortOrder: 1,
    isCombo: false,
  },
  {
    name: "Jhumkas",
    slug: "jhumkas",
    description: "Traditional bells with a modern finish",
    sortOrder: 2,
    isCombo: false,
  },
  {
    name: "Bridal Sets",
    slug: "bridal-sets",
    description: "Statement pieces for the big day",
    sortOrder: 3,
    isCombo: false,
  },
  {
    name: "Necklaces",
    slug: "necklaces",
    description: "Chains, pendants and chokers",
    sortOrder: 4,
    isCombo: false,
  },
  {
    name: "Combo",
    slug: "combo",
    description: "All products in one bundle",
    sortOrder: 5,
    isCombo: true,
  },
];

const PRODUCTS: SeedProduct[] = [
  {
    name: "Aura Pearl Drop Jhumka",
    slug: "aura-pearl-drop-jhumka",
    description:
      "Antique-finish jhumkas set with a rose quartz centre and freshwater pearls. Lightweight enough for all-day wear.",
    features: ["Antique gold finish", "Nickel free", "Rose quartz centre", "Length: 6.5 cm"],
    images: [img(3), img(4), img(5)],
    categorySlug: "jhumkas",
    price: 1299,
    compareAt: 1899,
    stock: 24,
    tags: ["new", "bestseller"],
    isFeatured: true,
  },
  {
    name: "Emerald Bell Jhumka",
    slug: "emerald-bell-jhumka",
    description:
      "Green stone centre framed by golden bells. A festive classic that pairs with both saree and kurta.",
    features: ["Traditional ethnic design", "Skin friendly", "Long lasting finish"],
    images: [img(2), img(6)],
    categorySlug: "jhumkas",
    price: 899,
    compareAt: 1399,
    stock: 18,
    tags: ["bestseller"],
    isFeatured: true,
  },
  {
    name: "Ruby Cascade Ear Cuff",
    slug: "ruby-cascade-ear-cuff",
    description:
      "A sweeping ear cuff studded with multicoloured marquise stones, finished with an oval ruby drop.",
    features: ["Ear cuff style", "Multi-stone detailing", "Secure clip fit"],
    images: [img(22), img(23)],
    categorySlug: "earrings",
    price: 2499,
    compareAt: 3299,
    stock: 12,
    tags: ["new"],
    isFeatured: true,
  },
  {
    name: "Meenakari Peacock Jhumka",
    slug: "meenakari-peacock-jhumka",
    description:
      "Hand-painted meenakari work in peacock blue and green, with a fine pearl fringe.",
    features: ["Hand-painted meenakari", "Pearl fringe", "Push-back closure"],
    images: [img(7), img(8)],
    categorySlug: "jhumkas",
    price: 1599,
    stock: 15,
    tags: ["new"],
  },
  {
    name: "Kundan Bridal Choker Set",
    slug: "kundan-bridal-choker-set",
    description:
      "A full bridal choker with matching earrings and maang tikka. Uncut kundan stones in a gold-tone setting.",
    features: ["Choker + earrings + tikka", "Uncut kundan stones", "Adjustable dori"],
    images: [img(18), img(19), img(24)],
    categorySlug: "bridal-sets",
    price: 8999,
    compareAt: 12999,
    stock: 6,
    tags: ["bridal", "premium"],
    isFeatured: true,
  },
  {
    name: "Temple Coin Necklace",
    slug: "temple-coin-necklace",
    description:
      "South-Indian temple jewellery inspired coin necklace with an antique matte finish.",
    features: ["Temple jewellery design", "Antique matte finish", "Adjustable length"],
    images: [img(20), img(21)],
    categorySlug: "necklaces",
    price: 3499,
    compareAt: 4499,
    stock: 9,
    tags: ["bestseller"],
  },
  {
    name: "Classic Solitaire Studs",
    slug: "classic-solitaire-studs",
    description:
      "Everyday solitaire studs in a choice of plating. Hypoallergenic posts, secure butterfly backs.",
    features: ["Hypoallergenic posts", "Everyday wear", "Gift box included"],
    images: [img(9), img(10)],
    categorySlug: "earrings",
    price: 599,
    compareAt: 999,
    stock: 40,
    tags: ["new", "everyday"],
    // The plating axis — exercises the multi-variant path
    options: [
      { label: "Plating", value: "Gold", hex: "#D4AF37" },
      { label: "Plating", value: "Rose Gold", hex: "#B76E79" },
      { label: "Plating", value: "Silver", hex: "#C0C0C0" },
    ],
  },
  {
    name: "Pearl Halo Drops",
    slug: "pearl-halo-drops",
    description: "Freshwater pearl drops ringed with micro zircons.",
    features: ["Freshwater pearls", "Micro zircon halo", "Light weight"],
    images: [img(11), img(12)],
    categorySlug: "earrings",
    price: 1199,
    stock: 22,
    tags: ["bestseller"],
  },
  {
    name: "Antique Lakshmi Haar",
    slug: "antique-lakshmi-haar",
    description: "A long temple haar featuring Lakshmi motifs and ruby-tone stones.",
    features: ["Long haar", "Lakshmi motif", "Ruby-tone stones"],
    images: [img(13), img(14)],
    categorySlug: "necklaces",
    price: 5499,
    compareAt: 6999,
    stock: 5,
    tags: ["premium"],
  },
  {
    name: "Polki Statement Earrings",
    slug: "polki-statement-earrings",
    description: "Oversized polki earrings with a pearl drop edge — built for a reception look.",
    features: ["Polki stones", "Statement size", "Ear-wire support chain"],
    images: [img(15), img(16)],
    categorySlug: "bridal-sets",
    price: 4299,
    compareAt: 5499,
    stock: 7,
    tags: ["bridal"],
  },
  {
    name: "Minimal Gold Hoops",
    slug: "minimal-gold-hoops",
    description: "Slim everyday hoops with a brushed gold finish.",
    features: ["22mm diameter", "Brushed finish", "Snap closure"],
    images: [img(17)],
    categorySlug: "earrings",
    price: 749,
    compareAt: 1099,
    stock: 35,
    tags: ["everyday", "new"],
  },
  {
    name: "Rose Quartz Pendant Chain",
    slug: "rose-quartz-pendant-chain",
    description: "A single rose quartz teardrop on a fine gold-tone chain.",
    features: ["Natural rose quartz", "18 inch chain", "Lobster clasp"],
    images: [img(25)],
    categorySlug: "necklaces",
    price: 1099,
    stock: 20,
    tags: ["new"],
  },
];

// The combo: an ordinary product in the isCombo category.
// Its components are referenced by product slug; quantities are per combo.
const COMBOS = [
  {
    name: "Festive 3-Piece Combo",
    slug: "festive-3-piece-combo",
    description:
      "Three of our best-selling festive pieces in one bundle — a jhumka, a pair of studs and a pendant chain. Save over buying separately.",
    features: ["3 pieces included", "Gift-ready packaging", "Best value bundle"],
    images: [img(3), img(9), img(25)],
    price: 2799,
    compareAt: 3947,
    tags: ["combo", "new"],
    isFeatured: true,
    components: [
      { productSlug: "aura-pearl-drop-jhumka", quantity: 1 },
      { productSlug: "classic-solitaire-studs", quantity: 1 },
      { productSlug: "rose-quartz-pendant-chain", quantity: 1 },
    ],
  },
];

async function main() {
  console.log("→ Wiping existing catalogue (products, variants, reviews, carts)…");

  // OrderItem.variantId is NOT NULL, so any variant referenced by a historical
  // order cannot be deleted — orders must never lose their product reference.
  // On a dev database we clear orders first so the reseed is repeatable.
  // (This is local-only: the guard at the top of this file refuses to run
  // against anything other than localhost.)
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();

  // Order matters: children first.
  await prisma.comboComponent.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.review.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();

  console.log("→ Seeding categories…");
  for (const c of CATEGORIES) {
    await prisma.category.create({ data: { ...c, isActive: true } });
  }

  console.log("→ Seeding products…");
  for (const p of PRODUCTS) {
    const category = await prisma.category.findUnique({
      where: { slug: p.categorySlug },
    });

    // Single-SKU is the jewellery default: size/color stay null and the
    // PDP auto-selects the only variant, so it is buyable in one click.
    const variants = p.options
      ? p.options.map((o) => ({
          sku: `${p.slug}-${o.value}`.toUpperCase().replace(/[^A-Z0-9-]/g, "-"),
          size: null,
          color: null,
          colorHex: null,
          optionLabel: o.label,
          optionValue: o.value,
          optionHex: o.hex ?? null,
          price: rs(p.price),
          compareAtPrice: p.compareAt ? rs(p.compareAt) : null,
          availableStock: Math.ceil(p.stock / p.options!.length),
          isActive: true,
        }))
      : [
          {
            sku: p.slug.toUpperCase(),
            size: null,
            color: null,
            colorHex: null,
            optionLabel: null,
            optionValue: null,
            optionHex: null,
            price: rs(p.price),
            compareAtPrice: p.compareAt ? rs(p.compareAt) : null,
            availableStock: p.stock,
            isActive: true,
          },
        ];

    await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        features: p.features,
        images: p.images,
        categoryId: category?.id ?? null,
        isPublished: true,
        isFeatured: p.isFeatured ?? false,
        tags: p.tags,
        metaTitle: p.name,
        metaDescription: p.description.slice(0, 155),
        variants: { create: variants },
      },
    });
  }

  console.log("→ Seeding combo products…");
  const comboCategory = await prisma.category.findUnique({
    where: { slug: "combo" },
  });

  for (const c of COMBOS) {
    const combo = await prisma.product.create({
      data: {
        name: c.name,
        slug: c.slug,
        description: c.description,
        features: c.features,
        images: c.images,
        categoryId: comboCategory?.id ?? null,
        isPublished: true,
        isFeatured: c.isFeatured,
        tags: c.tags,
        metaTitle: c.name,
        metaDescription: c.description.slice(0, 155),
        // The combo carries its own sellable variant. Its stock is NOT the
        // constraint — components are deducted on sale, and combos are always
        // purchasable per client decision.
        variants: {
          create: [
            {
              sku: c.slug.toUpperCase(),
              size: null,
              color: null,
              colorHex: null,
              optionLabel: null,
              optionValue: null,
              optionHex: null,
              price: rs(c.price),
              compareAtPrice: c.compareAt ? rs(c.compareAt) : null,
              availableStock: 999,
              isActive: true,
            },
          ],
        },
      },
    });

    // Link components — always to a specific VARIANT (stock lives there).
    for (const comp of c.components) {
      const product = await prisma.product.findUnique({
        where: { slug: comp.productSlug },
        include: { variants: { orderBy: { sku: "asc" }, take: 1 } },
      });
      const variant = product?.variants[0];
      if (!variant) {
        console.warn(`  ! component not found: ${comp.productSlug}`);
        continue;
      }
      await prisma.comboComponent.create({
        data: {
          comboProductId: combo.id,
          componentVariantId: variant.id,
          quantity: comp.quantity,
        },
      });
    }
  }

  const [catCount, prodCount, varCount, comboCount] = await Promise.all([
    prisma.category.count(),
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.comboComponent.count(),
  ]);

  console.log("\n✓ Seed complete");
  console.log(`  categories       ${catCount}`);
  console.log(`  products         ${prodCount}`);
  console.log(`  variants         ${varCount}`);
  console.log(`  combo components ${comboCount}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
