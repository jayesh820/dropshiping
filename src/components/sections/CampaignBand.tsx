// ============================================
// Seasonal Campaign Band
// ============================================
// Homepage band the client edits herself from /admin/settings/campaign —
// Diwali, Valentine's, Rakhi, Friendship Day. Renders nothing when inactive,
// so switching a campaign off is one checkbox and leaves no empty space.
//
// Server component: the copy is fetched at request time, so an edit in admin
// shows on the next page load with no deploy.
// ============================================

import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_CAMPAIGN,
  type CampaignConfig,
} from "@/app/api/settings/campaign/route";

// Preset themes — the client picks a swatch, never types a hex.
const THEMES: Record<CampaignConfig["theme"], { band: string; text: string; sub: string; btn: string }> = {
  festive: {
    band: "bg-[#7d1f2b]",
    text: "text-[#fdf3ef]",
    sub: "text-[#f0cfd2]",
    btn: "bg-[#fdf3ef] text-[#7d1f2b] hover:bg-white",
  },
  rose: {
    band: "bg-blush",
    text: "text-volt-strong",
    sub: "text-volt",
    btn: "btn-gradient text-surface",
  },
  // NOTE: theme names are unchanged on purpose — renaming them would orphan
  // any campaign the client has already saved (the value is stored in the DB).
  gold: {
    band: "bg-[#8a6a27]",
    text: "text-[#fdf8ec]",
    sub: "text-[#e8d5a8]",
    btn: "bg-[#fdf8ec] text-[#8a6a27] hover:bg-white",
  },
  evergreen: {
    band: "bg-[#1f4d3a]",
    text: "text-[#f0f7f2]",
    sub: "text-[#bcd9c8]",
    btn: "bg-[#f0f7f2] text-[#1f4d3a] hover:bg-white",
  },
};

async function getCampaign(): Promise<CampaignConfig> {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: "campaign_band" },
    });
    if (!setting) return DEFAULT_CAMPAIGN;
    return { ...DEFAULT_CAMPAIGN, ...JSON.parse(setting.value) };
  } catch {
    return DEFAULT_CAMPAIGN;
  }
}

export default async function CampaignBand() {
  const campaign = await getCampaign();
  if (!campaign.isActive || !campaign.headline) return null;

  const theme = THEMES[campaign.theme] ?? THEMES.festive;

  const useImage =
    campaign.backgroundType === "image" && Boolean(campaign.backgroundImageUrl);
  const mobileBg =
    campaign.backgroundImageMobileUrl || campaign.backgroundImageUrl;

  // ── Image background, artwork only ──
  // The whole band is the image and the image is the link. Nothing is drawn
  // over it, so wording must already be part of the artwork.
  if (useImage && !campaign.showText) {
    return (
      <section>
        <Link href={campaign.ctaLink} className="block" aria-label={campaign.headline || campaign.ctaText}>
          <span className="relative block aspect-[4/5] w-full sm:hidden">
            <Image src={mobileBg} alt={campaign.headline || ""} fill sizes="100vw" className="object-cover" />
          </span>
          <span className="relative hidden aspect-[16/6] w-full sm:block">
            <Image src={campaign.backgroundImageUrl} alt={campaign.headline || ""} fill sizes="100vw" className="object-cover" />
          </span>
        </Link>
      </section>
    );
  }

  // ── Image background with text over it ──
  // A scrim sits between the photo and the words: light artwork would other-
  // wise swallow pale text entirely, and its strength is client-controlled.
  if (useImage) {
    return (
      <section className="relative isolate flex min-h-[340px] items-center justify-center overflow-hidden px-4 py-14 md:min-h-[380px] md:py-20">
        <span className="absolute inset-0 -z-20 block sm:hidden">
          <Image src={mobileBg} alt="" fill sizes="100vw" className="object-cover" />
        </span>
        <span className="absolute inset-0 -z-20 hidden sm:block">
          <Image src={campaign.backgroundImageUrl} alt="" fill sizes="100vw" className="object-cover" />
        </span>
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-black"
          style={{ opacity: campaign.overlayOpacity / 100 }}
        />
        <div className="mx-auto max-w-3xl text-center">
          {campaign.eyebrow && (
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-white/85">
              {campaign.eyebrow}
            </p>
          )}
          <h2 className="font-display text-2xl leading-tight text-white md:text-4xl">
            {campaign.headline}
          </h2>
          {campaign.subcopy && (
            <p className="mx-auto mt-3 max-w-xl text-sm text-white/85 md:text-base">
              {campaign.subcopy}
            </p>
          )}
          <Link
            href={campaign.ctaLink}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-lg bg-white px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-white/90"
          >
            {campaign.ctaText}
          </Link>
        </div>
      </section>
    );
  }

  // ── Solid colour (the original behaviour) ──
  return (
    <section className={`${theme.band} px-4 py-10 md:py-14`}>
      <div className="mx-auto max-w-3xl text-center">
        {campaign.eyebrow && (
          <p className={`mb-2 text-[11px] font-semibold uppercase tracking-[0.28em] ${theme.sub}`}>
            {campaign.eyebrow}
          </p>
        )}
        <h2 className={`font-display text-2xl leading-tight md:text-4xl ${theme.text}`}>
          {campaign.headline}
        </h2>
        {campaign.subcopy && (
          <p className={`mx-auto mt-3 max-w-xl text-sm md:text-base ${theme.sub}`}>
            {campaign.subcopy}
          </p>
        )}
        <Link
          href={campaign.ctaLink}
          className={`mt-6 inline-flex min-h-[44px] items-center rounded-lg px-6 py-3 text-sm font-semibold transition-colors ${theme.btn}`}
        >
          {campaign.ctaText}
        </Link>
      </div>
    </section>
  );
}
