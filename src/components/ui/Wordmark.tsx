import Link from "next/link";
import { BRAND } from "@/lib/brand";

interface WordmarkProps {
  /** Visual size. `sm` for headers, `lg` for auth/footer moments. */
  size?: "sm" | "md" | "lg";
  /** Render inside a link to home. Off for places already inside a link. */
  href?: string | null;
  className?: string;
}

const sizeStyles = {
  sm: "text-[25px] lg:text-[30px]",
  md: "text-2xl",
  lg: "text-3xl",
} as const;

export default function Wordmark({
  size = "sm",
  href = "/",
  className = "",
}: WordmarkProps) {
  const mark = (
    <span
      className={`font-display font-semibold uppercase tracking-[0.14em] text-paper ${sizeStyles[size]} ${className}`}
    >
      {BRAND.name}
    </span>
  );

  if (!href) return mark;

  return (
    <Link href={href} className="shrink-0" aria-label={`${BRAND.name} — home`}>
      {mark}
    </Link>
  );
}
