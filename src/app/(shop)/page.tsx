import Link from "next/link";
import Image from "next/image";
import ProductCard from "@/components/ui/ProductCard";
import DynamicHero from "@/components/sections/DynamicHero";
import HeroCarousel from "@/components/sections/HeroCarousel";
import CampaignBand from "@/components/sections/CampaignBand";
import { getAllProducts, computeProductMeta } from "@/lib/db/products";
import { getCategories } from "@/lib/db/categories";
import { getCarouselConfig } from "@/app/api/settings/carousel/route";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [products, categories, carousel] = await Promise.all([
    getAllProducts(), getCategories(), getCarouselConfig(),
  ]);
  const cards = carousel.cards.filter(c => c.isActive && (c.desktopImageUrl || c.mobileImageUrl));
  const catalogue = products.map(p => {
    const meta = computeProductMeta(p);
    return { id: p.id, slug: p.slug, name: p.name, featured: p.isFeatured, ...meta };
  });
  const picks = [...catalogue].sort((a,b) =>
    Number(a.isSoldOut) - Number(b.isSoldOut) || Number(b.featured) - Number(a.featured)
  ).slice(0,4);
  const fresh = catalogue.filter(p => !picks.includes(p)).sort((a,b) =>
    Number(b.isNew) - Number(a.isNew)
  ).slice(0,4);
  const collections = categories.filter(c => c._count.products > 0);

  function shelf(title: string, items: typeof picks, href: string) {
    if (!items.length) return null;
    return <section className="mx-auto max-w-7xl px-4 py-9 md:py-14">
      <div className="mb-6 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-3xl tracking-tight md:text-[42px]">{title}</h2>
        <Link className="text-xs border-b border-current pb-1 hover:text-volt" href={href}>View all ↗</Link>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-5 lg:grid-cols-4">
        {items.map(p => <ProductCard key={p.id} {...p} rating={p.avgRating} />)}
      </div>
    </section>;
  }
  return <>
    {cards.length ? <HeroCarousel cards={cards} autoplayMs={carousel.autoplayMs} /> : <DynamicHero />}
    <CampaignBand />
    {collections.length > 0 && <nav aria-label="Shop by category" className="border-y border-line bg-surface">
      <div className="mx-auto flex max-w-7xl gap-4 sm:gap-6 overflow-x-auto px-4 py-4 lg:justify-between">
        {collections.map(c => {
          const image = c.image || catalogue.find(p => p.categorySlug === c.slug)?.image;
          return <Link key={c.id} href={`/categories/${c.slug}`}
            className="group flex flex-col sm:flex-row shrink-0 items-center gap-2 sm:gap-3 font-medium text-[11px] sm:text-sm hover:text-volt">
            {image && <span className="relative h-12 w-12 rounded-full overflow-hidden bg-surface-2 md:h-14 md:w-14">
              <Image src={image} alt="" fill sizes="56px" className="object-cover transition-transform group-hover:scale-110" />
            </span>}
            {c.name}
          </Link>;
        })}
        <Link className="self-center shrink-0 text-xs font-semibold text-volt" href="/categories">All categories ↗</Link>
      </div>
    </nav>}
    {shelf("Tryrix picks", picks, "/shop")}
    {shelf("More to discover", fresh, "/shop?filter=new")}
    <div className="bg-surface-2">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-8 sm:grid-cols-3">
        {[
          ["/shipping","Delivery across India","See shipping details"],
          ["/returns","Returns & exchanges","Read the return policy"],
          ["/contact","Need a hand?","Contact Tryrix"],
        ].map(([url,title,action]) => <Link href={url} key={url} className="group sm:text-center">
          <p className="font-display text-xl">{title}</p>
          <p className="mt-1 text-xs text-muted group-hover:underline">{action} ↗</p>
        </Link>)}
      </div>
    </div>
  </>;
}
