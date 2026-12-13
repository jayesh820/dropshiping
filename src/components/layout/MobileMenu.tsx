"use client";

// ============================================
// Mobile Menu (Slide-in Drawer)
// ============================================
// Left-side slide-in menu for mobile navigation.
//
// LOGIC FROZEN: Supabase auth subscription, logout,
// escape-key close, nav/account link data.
// ============================================

import { useEffect, useRef, useState } from "react";
import Wordmark from "@/components/ui/Wordmark";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User, AuthChangeEvent, Session } from "@supabase/supabase-js";

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

const NAV_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/shop?filter=new", label: "New Arrivals" },
  { href: "/categories", label: "Categories" },
  { href: "/shop?filter=bestsellers", label: "Top picks" },
];

const ACCOUNT_LINKS = [
  { href: "/account", label: "My Account", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
  { href: "/account/orders", label: "My Orders", icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" },
  { href: "/account/wishlist", label: "Wishlist", icon: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" },
];

export default function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Check auth state
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => {
        setAuthLoading(false);
      });
      return;
    }

    const initUser = async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      setAuthLoading(false);
    };
    initUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleLogout = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    onClose();
    router.push("/");
    router.refresh();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-bg/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Menu panel */}
      <div
        ref={menuRef}
        className="animate-slide-in-left absolute bottom-0 left-0 top-0 flex w-[300px] flex-col border-r border-line bg-bg"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line p-4">
          <span onClick={onClose}>
            <Wordmark size="sm" />
          </span>
          <button
            onClick={onClose}
            className="p-1.5 text-muted transition-colors hover:text-volt"
            aria-label="Close menu"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 overflow-y-auto py-5">
          <div className="px-2">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
              Shop
            </p>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={onClose}
                className="flex items-center px-3 py-3 font-display text-lg uppercase tracking-wide text-paper transition-colors hover:bg-surface hover:text-volt"
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="my-4 border-t border-line" />

          <div className="px-2">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
              Account
            </p>
            {ACCOUNT_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={onClose}
                className="flex items-center gap-3 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted transition-colors hover:bg-surface hover:text-paper"
              >
                <svg
                  className="h-4 w-4 text-faint"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d={link.icon} />
                </svg>
                {link.label}
              </Link>
            ))}
          </div>
        </nav>

        {/* Auth buttons at bottom */}
        <div className="space-y-2 border-t border-line p-4">
          {authLoading ? (
            <div className="flex justify-center py-2">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-volt border-t-transparent" />
            </div>
          ) : user ? (
            <>
              <div className="mb-1 flex items-center gap-3 px-1 py-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-volt/40 bg-volt-dim font-display text-sm text-volt">
                  {(user.user_metadata?.full_name || user.email || "U").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-paper">
                    {user.user_metadata?.full_name || user.email?.split("@")[0]}
                  </p>
                  <p className="truncate text-[11px] text-faint">{user.email}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="block w-full border border-danger/40 py-2.5 text-center text-xs font-bold uppercase tracking-[0.15em] text-danger transition-colors hover:bg-danger/10"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                onClick={onClose}
                className="block w-full border border-line-strong py-2.5 text-center text-xs font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:border-paper"
              >
                Login
              </Link>
              <Link
                href="/auth/signup"
                onClick={onClose}
                className="block w-full border border-volt bg-volt py-2.5 text-center text-xs font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
