"use client";

// ============================================
// Wishlist Context
// ============================================
// Client-side wishlist with localStorage persistence.
// Wishlists a product (not variant) — user picks size/color
// when moving to cart. Mirrors Prisma Wishlist/WishlistItem.
//
// When auth is connected, this will sync with server-side
// wishlist via API calls.
// ============================================

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

// ── Types ──

export interface WishlistItem {
  productId: string;
  productName: string;
  productSlug: string;
  price: number; // in paise
  compareAtPrice?: number | null;
  image: string;
  category: string;
  categorySlug: string;
  addedAt: string; // ISO date
}

interface WishlistContextValue {
  items: WishlistItem[];
  itemCount: number;
  addItem: (item: Omit<WishlistItem, "addedAt">) => void;
  removeItem: (productId: string) => void;
  toggleItem: (item: Omit<WishlistItem, "addedAt">) => void;
  isWishlisted: (productId: string) => boolean;
  clearWishlist: () => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

// ── Storage Key ──

// NOTE: the `tryrix_*` localStorage keys below are DELIBERATELY unchanged.
// They are opaque browser-storage identifiers, never shown to a customer.
// Renaming them would silently discard every existing cart / saved address
// on the next visit. They are not branding — leave them.
const WISHLIST_STORAGE_KEY = "tryrix_wishlist";

// ── Provider ──

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const stored = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        }
      } catch {
        localStorage.removeItem(WISHLIST_STORAGE_KEY);
      }
      setIsHydrated(true);
    });
    return () => { cancelled = true; };
  }, []);

  // Persist on change
  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
    }
  }, [items, isHydrated]);

  // ── Operations ──

  const addItem = useCallback(
    (newItem: Omit<WishlistItem, "addedAt">) => {
      setItems((prev) => {
        if (prev.some((item) => item.productId === newItem.productId)) {
          return prev; // Already wishlisted
        }
        return [...prev, { ...newItem, addedAt: new Date().toISOString() }];
      });
    },
    []
  );

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const toggleItem = useCallback(
    (item: Omit<WishlistItem, "addedAt">) => {
      setItems((prev) => {
        const exists = prev.some((i) => i.productId === item.productId);
        if (exists) {
          return prev.filter((i) => i.productId !== item.productId);
        }
        return [...prev, { ...item, addedAt: new Date().toISOString() }];
      });
    },
    []
  );

  const isWishlisted = useCallback(
    (productId: string) =>
      items.some((item) => item.productId === productId),
    [items]
  );

  const clearWishlist = useCallback(() => {
    setItems([]);
  }, []);

  return (
    <WishlistContext.Provider
      value={{
        items: isHydrated ? items : [],
        itemCount: isHydrated ? items.length : 0,
        addItem,
        removeItem,
        toggleItem,
        isWishlisted,
        clearWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

// ── Hook ──

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return context;
}
