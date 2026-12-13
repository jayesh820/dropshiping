"use client";

// ============================================
// Button Component
// ============================================
// Reusable button with variants, sizes, and loading state.
// Brutalist system: square edges, hard offset shadow on hover.
// API is frozen — see DESIGN.md for styling conventions.
// ============================================

import { forwardRef } from "react";
import Link from "next/link";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonBaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

type ButtonAsButton = ButtonBaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonBaseProps> & {
    href?: never;
  };

type ButtonAsLink = ButtonBaseProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof ButtonBaseProps> & {
    href: string;
  };

type ButtonProps = ButtonAsButton | ButtonAsLink;

// Soft, retail-appropriate buttons. The previous set used brutalist offset
// shadows and a translate-on-hover; that reads as streetwear poster, not
// jewellery. Radii come from the token scale.
const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "btn-gradient text-surface font-semibold border border-volt-strong rounded-lg transition-all duration-200 hover:shadow-hard-sm-volt active:scale-[0.99]",
  secondary:
    "bg-surface border border-line-strong text-paper font-semibold rounded-lg transition-colors duration-200 hover:border-volt hover:text-volt",
  ghost:
    "bg-transparent border border-transparent text-muted font-semibold rounded-lg transition-colors duration-200 hover:text-volt",
  danger:
    "bg-transparent border border-danger/40 text-danger font-semibold rounded-lg transition-colors duration-200 hover:border-danger hover:bg-danger/10",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-3.5 py-2 text-xs",
  md: "px-5 py-2.5 text-sm",
  // min-h keeps the primary CTA above the 44px mobile tap-target floor
  lg: "px-7 py-3.5 text-base min-h-[48px]",
};

const Button = forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonProps
>(function Button(props, ref) {
  const {
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    children,
    className = "",
    ...rest
  } = props;

  const baseStyles =
    "inline-flex items-center justify-center gap-2 tracking-[0.02em] transition-all duration-200 select-none disabled:opacity-40 disabled:pointer-events-none";

  const combinedClassName = `${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${fullWidth ? "w-full" : ""} ${className}`;

  const content = loading ? (
    <>
      <svg
        className="animate-spin h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
        />
      </svg>
      {children}
    </>
  ) : (
    children
  );

  if ("href" in rest && rest.href) {
    const { href, ...linkRest } = rest;
    return (
      <Link
        href={href}
        ref={ref as React.Ref<HTMLAnchorElement>}
        className={combinedClassName}
        {...linkRest}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      className={combinedClassName}
      disabled={loading || (rest as ButtonAsButton).disabled}
      {...(rest as ButtonAsButton)}
    >
      {content}
    </button>
  );
});

export default Button;
