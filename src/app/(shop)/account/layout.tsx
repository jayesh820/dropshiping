"use client";

// ============================================
// Account Layout
// ============================================
// Sidebar navigation for account pages.
// Desktop: sticky rail. Mobile: horizontal tabs.
// Presentation only — no data logic here.
// ============================================

import { usePathname } from "next/navigation";
import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";

const ACCOUNT_NAV = [
  {
    label: "Profile",
    href: "/account",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
        <path strokeLinecap="square" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
  {
    label: "Orders",
    href: "/account/orders",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
        <path strokeLinecap="square" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    label: "Addresses",
    href: "/account/addresses",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
        <path strokeLinecap="square" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="square" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: "Wishlist",
    href: "/account/wishlist",
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
        <path strokeLinecap="square" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
      </svg>
    ),
  },
];

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Account" },
        ]}
      />

      <h1 className="mb-10 mt-2 font-display text-[clamp(2.25rem,5vw,4rem)] uppercase leading-none tracking-tight text-paper">
        My Account
      </h1>

      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Sidebar — desktop */}
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav aria-label="Account navigation" className="sticky top-24 space-y-1 border-l border-line pl-1">
            {ACCOUNT_NAV.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 border-l-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isActive
                      ? "-ml-px border-volt bg-volt-dim text-volt"
                      : "-ml-px border-transparent text-muted hover:border-line-strong hover:text-paper"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Horizontal tabs — mobile */}
        <nav
          aria-label="Account navigation"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden"
        >
          {ACCOUNT_NAV.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                  isActive
                    ? "border-volt bg-volt text-bg"
                    : "border-line-strong text-muted hover:border-paper hover:text-paper"
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Main content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
