// ============================================
// Search Results Page
// ============================================
// Server component that fetches search results from DB.
// Data query unchanged. Presentation redesigned.
// ============================================

import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ProductCard from "@/components/ui/ProductCard";
import Button from "@/components/ui/Button";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { searchProducts, computeProductMeta } from "@/lib/db/products";

interface Props {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: Props) {
  const { q: query = "" } = await searchParams;

  const rawResults = query ? await searchProducts(query) : [];

  const results = rawResults.map((p) => {
    const meta = computeProductMeta(p);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: meta.price,
      compareAtPrice: meta.compareAtPrice,
      image: meta.image,
      hoverImage: meta.hoverImage,
      isNew: meta.isNew,
      isSoldOut: meta.isSoldOut,
      category: meta.category,
      categorySlug: meta.categorySlug,
    };
  });

  return (
    <>
      {/* ── Header band ── */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-10 md:py-16">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Search" },
            ]}
          />

          {query ? (
            <>
              <h1 className="mt-2 font-display text-[clamp(2rem,5vw,4rem)] uppercase leading-[0.95] tracking-tight text-paper">
                Results for <span className="text-volt">&ldquo;{query}&rdquo;</span>
              </h1>
              <p className="mt-3 text-[11px] uppercase tracking-[0.25em] text-muted">
                {results.length} {results.length === 1 ? "Product" : "Products"}{" "}
                Found
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-2 font-display text-[clamp(2.75rem,7vw,5.5rem)] uppercase leading-[0.9] tracking-tight text-paper">
                Search
              </h1>
              <p className="mt-3 max-w-md text-sm text-muted">
                Use the search bar above to find your next fit.
              </p>
            </>
          )}
        </div>
      </section>

      {/* ── Results ── */}
      <section className="mx-auto max-w-7xl px-4 py-12 md:py-16">
        {query && results.length > 0 ? (
          <RevealStagger
            gap={0.05}
            className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4"
          >
            {results.map((product) => (
              <RevealItem key={product.id}>
                <ProductCard
                  id={product.id}
                  name={product.name}
                  slug={product.slug}
                  price={product.price}
                  compareAtPrice={product.compareAtPrice}
                  image={product.image}
                  hoverImage={product.hoverImage}
                  isNew={product.isNew}
                  isSoldOut={product.isSoldOut}
                  category={product.category}
                  categorySlug={product.categorySlug}
                />
              </RevealItem>
            ))}
          </RevealStagger>
        ) : query ? (
          /* No results */
          <div className="flex flex-col items-center justify-center py-16 text-center md:py-24">
            <h2 className="text-outline font-display text-[clamp(2.5rem,6vw,4.5rem)] uppercase leading-none">
              No Results
            </h2>
            <p className="mt-4 max-w-md text-sm text-muted">
              We couldn&apos;t find anything for &ldquo;{query}&rdquo;. Try a
              different keyword or browse the full collection.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button href="/shop" variant="primary" size="md">
                Browse All Products
              </Button>
              <Button href="/categories/new-arrivals" variant="secondary" size="md">
                New Arrivals
              </Button>
            </div>

            {/* Suggested searches */}
            <div className="mt-10">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-faint">
                Popular Searches
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  "earrings",
                  "graphic",
                  "black",
                  "bridal set",
                  "lavender",
                ].map((term) => (
                  <Link
                    key={term}
                    href={`/search?q=${encodeURIComponent(term)}`}
                    className="border border-line px-3.5 py-2.5 text-xs uppercase tracking-wider text-muted transition-colors hover:border-volt hover:text-volt"
                  >
                    {term}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* No query */
          <div className="flex flex-col items-center justify-center py-16 text-center md:py-24">
            <h2 className="font-display text-[clamp(2rem,5vw,3.5rem)] uppercase leading-none text-paper">
              What are you looking for?
            </h2>
            <p className="mt-4 max-w-md text-sm text-muted">
              Search by product name, category, or style.
            </p>

            {/* Suggested searches */}
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {[
                "jhumkas",
                "graphic",
                "bridal set",
                "black",
                "sage green",
                "minimal",
              ].map((term) => (
                <Link
                  key={term}
                  href={`/search?q=${encodeURIComponent(term)}`}
                  className="border border-line px-3.5 py-2.5 text-xs uppercase tracking-wider text-muted transition-colors hover:border-volt hover:text-volt"
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
