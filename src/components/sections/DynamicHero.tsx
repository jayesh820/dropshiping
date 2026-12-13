import { getHeroConfig } from "@/lib/db/hero";
import Image from "next/image";
import Link from "next/link";

export default async function DynamicHero() {
  const config = await getHeroConfig();
  const [title, ...accent] = config.headline.split("\n");
  const desktop = config.desktopImageUrl || config.mobileImageUrl || "/tryrix-edit.webp";
  return (
    <section className="grid bg-[#f2eadf] md:grid-cols-[45fr_55fr]">
      <div className="flex flex-col items-start justify-center px-6 py-8 md:py-14 md:pl-[max(4vw,calc((100vw-1248px)/2))] lg:pr-10">
        <span className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[.24em] text-volt">
          <span className="w-8 border-t border-current" />The Tryrix edit
        </span>
        <h1 className="font-display mt-4 text-[clamp(2.65rem,5.4vw,5.6rem)] font-normal leading-[1.02] tracking-[-.045em]">
          {title}
          {accent.length > 0 && <em className="block text-volt">{accent.join(" ")}</em>}
        </h1>
        <p className="mt-4 max-w-sm text-sm leading-6 text-muted lg:text-base lg:leading-7">{config.subheadline}</p>
        <div className="mt-6 flex items-center gap-5 lg:mt-8">
          <Link className="inline-flex items-center gap-6 rounded-sm bg-paper px-5 py-4 text-xs font-semibold text-bg transition-colors hover:bg-volt md:px-7" href={config.ctaLink}>
            {config.ctaText}
            <svg aria-hidden width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M0 7h17m-6-6 6 6-6 6"/></svg>
          </Link>
          <Link href="/shop?filter=new" className="border-b border-paper pb-1 text-xs font-medium hover:text-volt">New arrivals</Link>
        </div>
      </div>
      <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[clamp(400px,35vw,630px)]">
        <Image src={desktop} alt="" priority fill sizes="(max-width: 767px) 100vw, 55vw"
          className={`object-cover ${config.mobileImageUrl ? "hidden md:block" : ""}`} />
        {config.mobileImageUrl && <Image src={config.mobileImageUrl} alt="" fill sizes="100vw" priority className="object-cover md:hidden" />}
      </div>
    </section>
  );
}
