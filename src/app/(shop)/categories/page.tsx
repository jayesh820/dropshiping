import Link from "next/link";
import Image from "next/image";
import { getCategories } from "@/lib/db/categories";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { focalCrop } from "@/lib/image/cloudinary";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const categories = await getCategories();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:py-20">
      {/* Header */}
      <div className="mb-12 md:mb-16">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Categories" },
          ]}
        />
        <p className="mb-3 mt-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-muted">
          <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-volt" />
          Collections
        </p>
        <h1 className="font-display text-[clamp(2.75rem,7vw,5.5rem)] uppercase leading-[0.9] tracking-tight text-paper">
          Shop By Category
        </h1>
      </div>

      {/* Category Grid */}
      {categories.length > 0 ? (
        <RevealStagger className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat, i) => (
            <RevealItem key={cat.id}>
              <Link
                href={`/categories/${cat.slug}`}
                className="group relative block aspect-[4/3] overflow-hidden border border-line bg-surface transition-colors duration-300 hover:border-volt"
              >
                {/* Image */}
                <div className="absolute inset-0">
                  {cat.image ? (
                    <Image
                      // 4:3 card. Same delivery-time repair as the homepage
                      // circles — see lib/image/cloudinary.ts.
                      src={focalCrop(cat.image, { width: 800, height: 600 })}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover opacity-85 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-surface">
                      <span className="text-outline font-display text-8xl uppercase">
                        {cat.name.charAt(0)}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/25 to-transparent" />
                </div>

                {/* Index */}
                <span
                  aria-hidden="true"
                  className="absolute left-4 top-4 font-display text-sm tracking-widest text-paper/60"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>

                {/* Content overlay */}
                <div className="absolute inset-x-0 bottom-0 p-5 md:p-6">
                  <h2 className="font-display text-2xl uppercase leading-none tracking-wide text-paper transition-colors group-hover:text-volt md:text-3xl">
                    {cat.name}
                  </h2>
                  <p className="mt-2 text-[11px] uppercase tracking-[0.25em] text-muted">
                    {cat._count.products}{" "}
                    {cat._count.products === 1 ? "Style" : "Styles"}
                  </p>
                </div>
              </Link>
            </RevealItem>
          ))}
        </RevealStagger>
      ) : (
        <div className="py-20 text-center">
          <h2 className="text-outline font-display text-[clamp(2.5rem,6vw,4rem)] uppercase leading-none">
            Coming Soon
          </h2>
          <p className="mt-4 text-sm text-muted">
            No categories yet. Check back soon.
          </p>
        </div>
      )}
    </div>
  );
}
