"use client";

// ============================================
// Search Bar Component
// ============================================
// Expandable search: icon-only trigger, full-screen input.
//
// LOGIC FROZEN: navigates to /search?q= (contract the
// search page depends on).
// ============================================

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

interface SearchBarProps {
  className?: string;
}

export default function SearchBar({ className = "" }: SearchBarProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim()) {
      // TODO: Connect to Postgres full-text search
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      setIsOpen(false);
      setQuery("");
    }
  }

  return (
    <div className={`relative ${className}`}>
      {/* Search icon button (always visible) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex h-11 w-11 items-center justify-center text-muted transition-colors hover:text-volt"
          aria-label="Search"
          id="search-toggle"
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
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </button>
      )}

      {/* Expanded search input */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-bg/80 backdrop-blur-sm"
            onClick={() => {
              setIsOpen(false);
              setQuery("");
            }}
          />

          {/* Search bar */}
          <div className="animate-fade-in fixed inset-x-0 top-0 z-50 border-b border-line bg-bg/95 p-4 backdrop-blur-xl">
            <form
              onSubmit={handleSubmit}
              className="mx-auto flex max-w-2xl items-center gap-3"
              role="search"
            >
              <svg
                className="h-5 w-5 shrink-0 text-volt"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products and categories..."
                aria-label="Search products"
                className="flex-1 bg-transparent font-display text-xl uppercase tracking-wide text-paper placeholder:text-faint focus:outline-none md:text-2xl"
                id="search-input"
              />
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setQuery("");
                }}
                className="flex h-10 w-10 items-center justify-center border border-line-strong text-muted transition-colors hover:border-volt hover:text-volt"
                aria-label="Close search"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
