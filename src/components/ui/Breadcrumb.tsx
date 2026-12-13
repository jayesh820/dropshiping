// ============================================
// Breadcrumb Component
// ============================================
// Home > Category > Product breadcrumb trail.
// API frozen. Uppercase micro-labels per DESIGN.md.
// ============================================

import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string; // Last item has no href (current page)
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
}

export default function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="py-3">
      <ol className="flex flex-wrap items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-faint">
        {items.map((item, index) => (
          <li key={index} className="flex items-center gap-1.5">
            {/* Separator */}
            {index > 0 && (
              <span aria-hidden="true" className="text-faint/60">
                /
              </span>
            )}

            {/* Link or current page */}
            {item.href ? (
              <Link
                href={item.href}
                className="whitespace-nowrap transition-colors hover:text-volt"
              >
                {item.label}
              </Link>
            ) : (
              <span
                aria-current="page"
                className="max-w-[220px] truncate whitespace-nowrap font-medium text-muted"
              >
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
