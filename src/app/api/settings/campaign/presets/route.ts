// ============================================
// Campaign quick-starts (presets) — settings API
// ============================================
// GET  (public)     — the admin page lists these alongside the built-ins
// PUT  (admin only) — replace the saved list
//
// The four built-in quick-starts (Diwali, Valentine's, Rakhi, Bridal) are a
// hardcoded array in the admin page, which is why the client could not add her
// own. These are HER presets, stored in the database, and are shown after the
// built-ins. The built-ins are left in code deliberately: they are the safety
// net if she ever clears her own list.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { CampaignPreset } from "../route";

const PRESETS_KEY = "campaign_presets";

export async function GET() {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: PRESETS_KEY },
    });
    if (!setting) return NextResponse.json({ presets: [] });
    const parsed = JSON.parse(setting.value);
    return NextResponse.json({
      presets: Array.isArray(parsed?.presets) ? parsed.presets : [],
    });
  } catch {
    return NextResponse.json({ presets: [] });
  }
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

  const raw = (body as { presets?: unknown })?.presets;
  if (!Array.isArray(raw)) {
    return NextResponse.json({ error: "presets must be an array" }, { status: 400 });
  }
  if (raw.length > 24) {
    return NextResponse.json(
      { error: "You can save at most 24 quick-starts." },
      { status: 400 }
    );
  }

  const presets: CampaignPreset[] = raw.map((p, i) => {
    const preset = p as Partial<CampaignPreset>;
    return {
      id: String(preset.id ?? `preset-${Date.now()}-${i}`),
      name: String(preset.name ?? "Untitled").trim().slice(0, 40) || "Untitled",
      config: (preset.config ?? {}) as CampaignPreset["config"],
    };
  });

  await prisma.siteSetting.upsert({
    where: { key: PRESETS_KEY },
    update: { value: JSON.stringify({ presets }) },
    create: { key: PRESETS_KEY, value: JSON.stringify({ presets }) },
  });

  return NextResponse.json({ presets });
}
