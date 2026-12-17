// ============================================
// Store Settings — GET (public) / PUT (admin)
// ============================================
// The settings the client changes without a developer: whether COD is on,
// free-shipping threshold, flat shipping cost, and contact details.
//
// Phase 7 requirement: "COD — the client may enable it. Make it a
// configuration toggle, not a code change."
//
// Also fixes /admin/settings, which previously rendered a full form and then
// saved nothing at all — zero fetch calls in the page.
//
// Stored as one JSON blob in the existing SiteSetting table, matching the hero
// and campaign pattern. No new table for a single editable record.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isRazorpayConfigured } from "@/lib/razorpay";

const SETTING_KEY = "store_settings";

export interface StoreSettings {
  /** Cash on Delivery offered at checkout */
  codEnabled: boolean;
  /** Online payment (Razorpay) offered at checkout */
  onlinePaymentEnabled: boolean;
  /** Order total (paise) above which shipping is free */
  freeShippingThreshold: number;
  /** Flat shipping charge (paise) below the threshold */
  shippingCost: number;
  /** Shown on contact//legal pages and in emails */
  supportEmail: string;
  supportPhone: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  codEnabled: true,
  onlinePaymentEnabled: true,
  freeShippingThreshold: 99900, // ₹999
  shippingCost: 4900, // ₹49
  supportEmail: "",
  supportPhone: "",
};

/** Read settings server-side (used by checkout and the order APIs). */
export async function getStoreSettings(): Promise<StoreSettings> {
  const row=await prisma.siteSetting.findUnique({where:{key:SETTING_KEY}});
  const settings:StoreSettings=row?{...DEFAULT_STORE_SETTINGS,...JSON.parse(row.value)}:DEFAULT_STORE_SETTINGS;
  return { ...settings, onlinePaymentEnabled: settings.onlinePaymentEnabled && isRazorpayConfigured() };
}

export async function GET() {
  return NextResponse.json(await getStoreSettings());
}

export async function PUT(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(()=>null)) as Partial<StoreSettings>;
  if(!body || typeof body.codEnabled!=="boolean" || typeof body.onlinePaymentEnabled!=="boolean" ||
    (body.supportEmail && (typeof body.supportEmail!=="string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.supportEmail))) ||
    (body.supportPhone && typeof body.supportPhone!=="string"))
    return NextResponse.json({error:"Check store settings and support email."},{status:400});

  const codEnabled = Boolean(body.codEnabled);
  const onlinePaymentEnabled = Boolean(body.onlinePaymentEnabled);

  // Turning both off would leave customers unable to pay at all — the kind of
  // mistake that is easy to make and expensive to notice.
  if (!codEnabled && (!onlinePaymentEnabled || !isRazorpayConfigured())) {
    return NextResponse.json(
      {
        error:
          "At least one payment method must stay switched on, otherwise customers cannot check out.",
      },
      { status: 400 }
    );
  }

  const toPaise = (value: unknown, fallback: number) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
  };

  const settings: StoreSettings = {
    codEnabled,
    onlinePaymentEnabled,
    freeShippingThreshold: toPaise(
      body.freeShippingThreshold,
      DEFAULT_STORE_SETTINGS.freeShippingThreshold
    ),
    shippingCost: toPaise(body.shippingCost, DEFAULT_STORE_SETTINGS.shippingCost),
    supportEmail: (body.supportEmail ?? "").trim().slice(0, 120),
    supportPhone: (body.supportPhone ?? "").trim().slice(0, 30),
  };

  await prisma.siteSetting.upsert({
    where: { key: SETTING_KEY },
    update: { value: JSON.stringify(settings) },
    create: { key: SETTING_KEY, value: JSON.stringify(settings) },
  });

  return NextResponse.json(settings);
}
