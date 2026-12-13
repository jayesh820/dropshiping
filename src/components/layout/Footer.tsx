import Link from "next/link";
import Wordmark from "@/components/ui/Wordmark";
import { BRAND } from "@/lib/brand";

const SHOP_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/shop?filter=new", label: "New Arrivals" },
  { href: "/shop?filter=bestsellers", label: "Top picks" },
  { href: "/categories", label: "Categories" },
];

const ACCOUNT_LINKS = [
  { href: "/auth/login", label: "Login" },
  { href: "/auth/signup", label: "Create Account" },
  { href: "/account/orders", label: "Track Order" },
  { href: "/account/wishlist", label: "Wishlist" },
];

const INFO_LINKS = [
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
  { href: "/shipping", label: "Shipping & Delivery" },
  { href: "/returns", label: "Returns & Exchange" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-bg">
      {/* ── Links grid ── */}
      <div className="mx-auto max-w-7xl px-4 py-12 md:py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4 md:gap-8">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <div className="mb-5">
              <Wordmark size="md" />
            </div>
            <p className="mb-5 max-w-xs text-sm leading-relaxed text-muted">
              {BRAND.description}
            </p>
          </div>
          {/* Shop links */}
          <FooterColumn title="Shop" links={SHOP_LINKS} />

          {/* Account links */}
          <FooterColumn title="Account" links={ACCOUNT_LINKS} />

          {/* Info links */}
          <FooterColumn title="Information" links={INFO_LINKS} />
        </div>
      </div>

      {/* ── Bottom bar ── */}
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 sm:flex-row">
          <p className="text-[11px] uppercase tracking-wider text-faint">
            © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-5 text-[11px] uppercase tracking-wider text-faint">
            <Link href="/privacy" className="transition-colors hover:text-paper">
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-paper">
              Terms
            </Link>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1 w-1 bg-volt" />
              tryrix.in
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <nav aria-label={title}>
      <h4 className="mb-4 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
        {title}
      </h4>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-sm text-muted transition-colors hover:text-volt"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
