import { prisma } from "@/lib/prisma";

export const HERO_KEY = "hero_config";

export interface HeroConfig {
  desktopImageUrl: string;
  mobileImageUrl: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  ctaLink: string;
}

export const DEFAULT_CONFIG: HeroConfig = {
  desktopImageUrl: "",
  mobileImageUrl: "",
  headline: "Small details.\nBig impact.",
  subheadline:
    "Explore handpicked accessories, everyday favourites and gifts worth keeping.",
  ctaText: "Shop the collection",
  ctaLink: "/shop",
};

export async function getHeroConfig(): Promise<HeroConfig> {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: HERO_KEY },
    });

    if (setting) {
      const config = JSON.parse(setting.value) as HeroConfig;
      return { ...DEFAULT_CONFIG, ...config };
    }

    return DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
}
