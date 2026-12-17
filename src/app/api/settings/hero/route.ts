// ============================================
// Hero Settings API
// ============================================
// GET — Public: returns hero config for the storefront
// PUT — Admin-only: updates hero config in DB
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CONFIG, HERO_KEY, getHeroConfig, type HeroConfig } from "@/lib/db/hero";

export async function GET() {
  return NextResponse.json(await getHeroConfig());
}

// PUT — Admin-only: update hero config
export async function PUT(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();

  if(body.ctaLink && (typeof body.ctaLink!=="string" || !body.ctaLink.startsWith("/") || body.ctaLink.startsWith("//") || body.ctaLink.includes("\\")))
    return NextResponse.json({error:"Choose an internal page."},{status:400});
  const config: HeroConfig = {
    desktopImageUrl: body.desktopImageUrl || "",
    mobileImageUrl: body.mobileImageUrl || "",
    headline: body.headline || DEFAULT_CONFIG.headline,
    subheadline: body.subheadline || DEFAULT_CONFIG.subheadline,
    ctaText: body.ctaText || DEFAULT_CONFIG.ctaText,
    ctaLink: body.ctaLink || DEFAULT_CONFIG.ctaLink,
  };

  await prisma.siteSetting.upsert({
    where: { key: HERO_KEY },
    update: { value: JSON.stringify(config) },
    create: { key: HERO_KEY, value: JSON.stringify(config) },
  });

  return NextResponse.json({ success: true, config });
}
