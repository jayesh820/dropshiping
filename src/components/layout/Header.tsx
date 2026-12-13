"use client";

// ============================================
// Header Component
// ============================================
// Sticky header: hamburger (mobile) → logo → nav / search / wishlist / cart.
//
// LOGIC FROZEN: scroll state, body scroll-lock, cart/wishlist
// counts from existing contexts, MobileMenu wiring.
// ============================================

import { useState, useEffect } from "react";
import Wordmark from "@/components/ui/Wordmark";
import Link from "next/link";
import SearchBar from "@/components/ui/SearchBar";
import UserMenu from "@/components/layout/UserMenu";
import MobileMenu from "@/components/layout/MobileMenu";
import { useCart } from "@/lib/cart/CartContext";
import { useWishlist } from "@/lib/wishlist/WishlistContext";

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { itemCount: cartCount } = useCart();
  const { itemCount: wishlistCount } = useWishlist();

  // Detect scroll for header background effect
  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 20);
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? "border-b border-line bg-bg/90 backdrop-blur-xl"
            : "border-b border-transparent bg-bg backdrop-blur-sm"
        }`}
      >
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex h-16 md:h-[76px] items-center justify-between">
            {/* Left: Hamburger (mobile) + Logo */}
            <div className="flex items-center gap-3">
              {/* Hamburger — mobile only */}
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-11 w-11 items-center justify-center text-muted transition-colors hover:text-paper lg:hidden"
                aria-label="Open menu"
                id="mobile-menu-toggle"
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {/* Logo */}
              <Wordmark size="sm" />
            </div>

            {/* Center: Nav links — desktop only */}
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
              <NavLink href="/shop">Shop All</NavLink>
              <NavLink href="/shop?filter=new">New Arrivals</NavLink>
              <NavLink href="/categories">Categories</NavLink>
              <NavLink href="/shop?filter=bestsellers">Top picks</NavLink>
            </nav>

            {/* Right: Search + UserMenu + Wishlist + Cart */}
            <div className="flex items-center gap-1">
              <SearchBar />

              {/* UserMenu — desktop only */}
              <div className="hidden lg:block">
                <UserMenu />
              </div>

              {/* Wishlist icon */}
              <Link
                href="/account/wishlist"
                className="relative hidden h-11 w-11 items-center justify-center text-muted transition-colors hover:text-volt sm:flex"
                aria-label={`Wishlist${wishlistCount > 0 ? ` (${wishlistCount} items)` : ""}`}
                id="wishlist-link"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="square"
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
                {wishlistCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center bg-volt px-1 text-[10px] font-bold text-bg">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Cart icon */}
              <Link
                href="/cart"
                className="relative flex h-11 w-11 items-center justify-center text-muted transition-colors hover:text-volt"
                aria-label={`Cart${cartCount > 0 ? ` (${cartCount} items)` : ""}`}
                id="cart-link"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="square"
                    d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                  />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center bg-volt px-1 text-[10px] font-bold text-bg">
                    {cartCount}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile menu drawer */}
      <MobileMenu
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
    </>
  );
}

// Nav link with volt underline on hover
function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group relative px-4 py-2 text-[13px] font-medium text-paper transition-colors hover:text-paper"
    >
      {children}
      <span
        aria-hidden="true"
        className="absolute inset-x-4 bottom-0 h-0.5 origin-left scale-x-0 bg-volt transition-transform group-hover:scale-x-100"
      />
    </Link>
  );
}
