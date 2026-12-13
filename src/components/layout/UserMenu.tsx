"use client";

// ============================================
// User Menu Component
// ============================================
// Shows in the header:
// - Logged out: "Login" / "Sign Up" buttons
// - Logged in: avatar + dropdown (My Account, My Orders, Logout)
//
// LOGIC FROZEN: Supabase auth subscription + logout.
// ============================================

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import type { User, AuthChangeEvent, Session } from "@supabase/supabase-js";

export default function UserMenu() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Check auth state on mount and listen for changes
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    // If Supabase is not configured, show logged-out state
    if (!supabase) {
      queueMicrotask(() => {
        if (!cancelled) setLoading(false);
      });
      return () => { cancelled = true; };
    }

    // Get initial user
    const initUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!cancelled) {
        setUser(data.user);
        setLoading(false);
      }
    };
    initUser();

    // Listen for auth state changes (login, logout, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setDropdownOpen(false);
    router.push("/");
    router.refresh();
  }

  // Loading state
  if (loading) {
    return (
      <div className="h-8 w-8 animate-pulse bg-surface-2" />
    );
  }

  // Logged out — show auth buttons
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/auth/login"
          className="px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-muted transition-colors hover:text-paper"
        >
          Login
        </Link>
        <Link
          href="/auth/signup"
          className="border border-volt bg-volt px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
        >
          Sign Up
        </Link>
      </div>
    );
  }

  // Logged in — show avatar + dropdown
  const displayName =
    user.user_metadata?.full_name || user.user_metadata?.name || user.email;
  const initial = (displayName || "U").charAt(0).toUpperCase();
  const avatarUrl = user.user_metadata?.avatar_url;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setDropdownOpen(!dropdownOpen)}
        className="group flex items-center gap-2"
        aria-label="User menu"
        aria-expanded={dropdownOpen}
        id="user-menu-button"
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={displayName || "User"}
            width={32}
            height={32}
            className="h-8 w-8 border border-line-strong object-cover transition-colors group-hover:border-volt"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center border border-line-strong font-display text-sm text-volt transition-colors group-hover:border-volt">
            {initial}
          </div>
        )}
        <svg
          className={`h-3.5 w-3.5 text-muted transition-transform ${
            dropdownOpen ? "rotate-180 text-volt" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="square" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {dropdownOpen && (
        <div className="absolute right-0 z-50 mt-2 w-56 border border-line-strong bg-bg py-1 shadow-hard-sm">
          {/* User info */}
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold text-paper">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-faint">{user.email}</p>
          </div>

          {/* Menu items */}
          <div className="py-1">
            <Link
              href="/account"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted transition-colors hover:bg-surface hover:text-paper"
            >
              <svg
                className="h-4 w-4 text-faint"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path strokeLinecap="square" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              My Account
            </Link>
            <Link
              href="/account/orders"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted transition-colors hover:bg-surface hover:text-paper"
            >
              <svg
                className="h-4 w-4 text-faint"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path strokeLinecap="square" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              My Orders
            </Link>
            <Link
              href="/account/wishlist"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted transition-colors hover:bg-surface hover:text-paper"
            >
              <svg
                className="h-4 w-4 text-faint"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path strokeLinecap="square" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              Wishlist
            </Link>
          </div>

          {/* Logout */}
          <div className="border-t border-line py-1">
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-danger transition-colors hover:bg-surface"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path strokeLinecap="square" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
