// ============================================
// Homepage Carousel API
// ============================================
// GET — Public: the cards the storefront renders
// PUT — Admin-only: replace the whole card list
//
// Replaces the single-slide hero. Each card is a piece of artwork plus a
// destination; the client adds, reorders and removes them herself.
//
// Stored as one JSON blob in the existing SiteSetting table, the same pattern
// as hero and campaign — no new table, no migration.
//
// Two images per card by design: a wide one for desktop and a tall one for
// phones. A single wide banner letterboxes badly on a 390px screen, which is
// where ~99% of this store's traffic is.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CAROUSEL_KEY = "carousel_cards";

export interface CarouselCard {
  id: string;
  /** Wide artwork for desktop/tablet. */
  desktopImageUrl: string;
  /** Tall artwork for phones. Falls back to desktop if not set. */
  mobileImageUrl: string;
  /** Where a tap goes: "/shop", "/categories/jhumkas", "/product/x"… */
  link: string;
  /** Screen-reader text and the image alt. Not drawn on the card. */
  alt: string;
  isActive: boolean;
}

export interface CarouselConfig {
  cards: CarouselCard[];
  /** Auto-advance delay in ms. 0 disables auto-advance entirely. */
  autoplayMs: number;
}

const DEFAULT_CONFIG: CarouselConfig = { cards: [], autoplayMs: 5000 };

/** Shared by the storefront so the homepage can server-render the cards. */
export async function getCarouselConfig(): Promise<CarouselConfig> {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: CAROUSEL_KEY },
    });
    if (!setting) return DEFAULT_CONFIG;
    const parsed = JSON.parse(setting.value) as Partial<CarouselConfig>;
    return {
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      autoplayMs:
        typeof parsed.autoplayMs === "number" ? parsed.autoplayMs : 5000,
    };
  } catch {
    // A malformed blob must not take the homepage down — fall back to empty,
    // which renders the old hero instead.
    return DEFAULT_CONFIG;
  }
}

export async function GET() {
  return NextResponse.json(await getCarouselConfig());
}

export async function PUT(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const rawCards = (body as { cards?: unknown })?.cards;
  if (!Array.isArray(rawCards)) {
    return NextResponse.json({ error: "cards must be an array" }, { status: 400 });
  }
  if (rawCards.length > 12) {
    return NextResponse.json(
      { error: "You can have at most 12 cards. Remove some before adding more." },
      { status: 400 }
    );
  }

  const cards: CarouselCard[] = [];
  for (const [i, raw] of rawCards.entries()) {
    const c = raw as Partial<CarouselCard>;
    const desktop = String(c.desktopImageUrl ?? "").trim();
    const mobile = String(c.mobileImageUrl ?? "").trim();

    // A card with no artwork at all would render as an empty clickable gap.
    if (!desktop && !mobile) {
      return NextResponse.json(
        { error: `Card ${i + 1} has no image. Upload at least one before saving.` },
        { status: 400 }
      );
    }

    cards.push({
      id: String(c.id ?? `card-${Date.now()}-${i}`),
      desktopImageUrl: desktop,
      mobileImageUrl: mobile,
      // Relative paths only: an external URL here would let a mis-paste send
      // customers off-site from the homepage.
      link: normaliseLink(String(c.link ?? "/shop")),
      alt: String(c.alt ?? "").trim().slice(0, 200),
      isActive: c.isActive !== false,
    });
  }

  const rawAutoplay = Number((body as { autoplayMs?: unknown })?.autoplayMs);
  const autoplayMs =
    Number.isFinite(rawAutoplay) && rawAutoplay >= 0
      ? Math.min(Math.max(rawAutoplay, 0), 30000)
      : 5000;

  const config: CarouselConfig = { cards, autoplayMs };

  await prisma.siteSetting.upsert({
    where: { key: CAROUSEL_KEY },
    update: { value: JSON.stringify(config) },
    create: { key: CAROUSEL_KEY, value: JSON.stringify(config) },
  });

  return NextResponse.json(config);
}

/** Keep links internal and root-relative. */
function normaliseLink(link: string): string {
  const trimmed = link.trim();
  if (!trimmed || trimmed.startsWith("//") || trimmed.includes("\\")) return "/shop";
  // Strip any scheme/host someone pasted in; keep only the path.
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const path=new URL(trimmed).pathname;
      return path.startsWith("//")?"/shop":path;
    } catch {
      return "/shop";
    }
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}
