// ============================================
// Seasonal Campaign Band — settings API
// ============================================
// GET  (public)      — the storefront reads the current campaign
// PUT  (admin only)  — the client edits copy, colour and link herself
//
// PROJECT_BRIEF.md: "Seasonal campaign sections with editable emotional copy —
// Diwali, Valentine's, Rakhi, Friendship Day. She must be able to change the
// text, the colour, and the link herself without a developer."
//
// Stored as one JSON blob in the existing SiteSetting key-value table (the
// same pattern the hero banner already uses) — no new table for what is a
// single editable record.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const SETTING_KEY = "campaign_band";

export interface CampaignConfig {
  /** Master switch — off hides the band entirely */
  isActive: boolean;
  /** Small label above the headline, e.g. "Diwali Collection" */
  eyebrow: string;
  /** The emotional line, e.g. "Light up her Diwali" */
  headline: string;
  /** Supporting sentence */
  subcopy: string;
  ctaText: string;
  ctaLink: string;
  /** One of the preset themes — kept as a name, not a raw hex, so the
      client picks from swatches rather than typing colour codes. */
  theme: "festive" | "rose" | "gold" | "evergreen";

  // ── Background (added 2026-09-14 on client request) ──
  /** "colour" uses the theme swatch; "image" uses backgroundImageUrl. */
  backgroundType: "colour" | "image";
  /** Wide banner behind the band. Ignored when backgroundType is "colour". */
  backgroundImageUrl: string;
  /** Optional taller crop for phones. Falls back to the desktop image. */
  backgroundImageMobileUrl: string;
  /**
   * Draw the headline/subcopy/button over the image, or let the artwork speak
   * for itself. Off = the whole band is just the clickable image.
   */
  showText: boolean;
  /**
   * How much to darken an image so overlaid text stays readable (0-80%).
   * Ignored when showText is false or the background is a colour.
   */
  overlayOpacity: number;
}

/** A quick-start the client saved herself, on top of the four built-ins. */
export interface CampaignPreset {
  id: string;
  name: string;
  config: Partial<CampaignConfig>;
}

export const DEFAULT_CAMPAIGN: CampaignConfig = {
  isActive: false,
  eyebrow: "Festive Collection",
  headline: "Something special for someone special",
  subcopy: "Handpicked pieces and gift-ready combos for the season.",
  ctaText: "Shop the collection",
  ctaLink: "/shop",
  theme: "festive",
  backgroundType: "colour",
  backgroundImageUrl: "",
  backgroundImageMobileUrl: "",
  showText: true,
  overlayOpacity: 35,
};

export async function GET() {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: SETTING_KEY },
    });
    if (!setting) return NextResponse.json(DEFAULT_CAMPAIGN);
    return NextResponse.json({
      ...DEFAULT_CAMPAIGN,
      ...(JSON.parse(setting.value) as Partial<CampaignConfig>),
    });
  } catch {
    // Never let a malformed value break the homepage.
    return NextResponse.json(DEFAULT_CAMPAIGN);
  }
}

export async function PUT(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as Partial<CampaignConfig>;

  // Only same-site links — an editable field that accepts any URL is an
  // open-redirect waiting to happen.
  const link = body.ctaLink?.trim() || DEFAULT_CAMPAIGN.ctaLink;
  if (!link.startsWith("/") || link.startsWith("//")) {
    return NextResponse.json(
      { error: "The link must be a page on this site, starting with /" },
      { status: 400 }
    );
  }

  const config: CampaignConfig = {
    isActive: Boolean(body.isActive),
    eyebrow: (body.eyebrow ?? "").trim().slice(0, 60),
    headline: (body.headline ?? "").trim().slice(0, 120),
    subcopy: (body.subcopy ?? "").trim().slice(0, 200),
    ctaText: (body.ctaText ?? "").trim().slice(0, 40) || DEFAULT_CAMPAIGN.ctaText,
    ctaLink: link,
    theme: (["festive", "rose", "gold", "evergreen"] as const).includes(
      body.theme as CampaignConfig["theme"]
    )
      ? (body.theme as CampaignConfig["theme"])
      : DEFAULT_CAMPAIGN.theme,

    // An "image" background with no image would render an empty band, so fall
    // back to the colour theme rather than showing the customer nothing.
    backgroundType:
      body.backgroundType === "image" && (body.backgroundImageUrl ?? "").trim()
        ? "image"
        : "colour",
    backgroundImageUrl: (body.backgroundImageUrl ?? "").trim(),
    backgroundImageMobileUrl: (body.backgroundImageMobileUrl ?? "").trim(),
    showText: body.showText !== false,
    overlayOpacity: clampOverlay(body.overlayOpacity),
  };

  await prisma.siteSetting.upsert({
    where: { key: SETTING_KEY },
    update: { value: JSON.stringify(config) },
    create: { key: SETTING_KEY, value: JSON.stringify(config) },
  });

  return NextResponse.json(config);
}

/** Keep the scrim in a range that is actually useful: 0 = none, 80 = very dark. */
function clampOverlay(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_CAMPAIGN.overlayOpacity;
  return Math.min(Math.max(Math.round(n), 0), 80);
}
