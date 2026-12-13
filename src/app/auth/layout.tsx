// ============================================
// Auth Layout
// ============================================
// Shared layout for all auth pages (login, signup, etc.)
// Centered card on ink black with volt accents.
// ============================================

import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${BRAND.name} — Account`,
  description: `Sign in or create your ${BRAND.name} account`,
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-bg px-4 py-8">
      {/* Background accents */}
      <div aria-hidden="true" className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-volt/[0.07] blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-volt/[0.05] blur-3xl" />

      {/* Wordmark */}
      <Link href="/" className="group relative z-10 mb-10 text-center">
        <h1 className="font-display text-4xl font-semibold leading-none tracking-[0.02em] text-paper md:text-5xl">
          {BRAND.name}
        </h1>
        <p className="mt-2 text-[10px] uppercase tracking-[0.35em] text-faint transition-colors group-hover:text-volt">
          {BRAND.tagline}
        </p>
      </Link>

      {/* Auth card */}
      <div className="relative z-10 w-full max-w-md">
        <div className="border border-line-strong bg-bg p-6 shadow-hard-sm md:p-8">
          {children}
        </div>
      </div>

      {/* Footer */}
      <p className="relative z-10 mt-10 text-[11px] uppercase tracking-wider text-faint">
        © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
      </p>
    </div>
  );
}
