// ============================================
// Section Header
// ============================================
// Editorial section heading: eyebrow label + large
// Anton display title + optional right-aligned action.
// Server-compatible (no hooks). Presentational only.
// ============================================

import Link from "next/link";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  /** Optional right-side link (e.g. "VIEW ALL →") */
  action?: {
    label: string;
    href: string;
  };
  className?: string;
}

export default function SectionHeader({
  eyebrow,
  title,
  action,
  className = "",
}: SectionHeaderProps) {
  return (
    <div
      className={`mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-12 ${className}`}
    >
      <div>
        {eyebrow && (
          <p className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-muted">
            <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-volt" />
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-[clamp(2rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-paper">
          {title}
        </h2>
      </div>

      {action && (
        <Link
          href={action.href}
          className="group hidden items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-paper transition-colors hover:text-volt sm:flex"
        >
          {action.label}
          <svg
            aria-hidden="true"
            className="h-4 w-4 transition-transform group-hover:translate-x-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="square" d="M5 12h14m-6-6l6 6-6 6" />
          </svg>
        </Link>
      )}
    </div>
  );
}
