"use client";

// ============================================
// Cart Context
// ============================================
// Client-side cart state with localStorage persistence.
// Mirrors the Prisma Cart/CartItem shape so switching to
// DB-backed cart later is a simple swap.
//
// When Supabase + Prisma is connected, this context will
// sync with the server-side cart via API calls instead
// of localStorage.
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

export interface CartItem {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  // Variant axes are all optional since the jewellery conversion: a single-SKU
  // item has none. Old localStorage carts (which always carried size/color)
  // still parse fine, so existing customer carts are not invalidated.
  size?: string | null;
  color?: string | null;
  colorHex?: string | null;
  /** Pre-joined generic option for display, e.g. "Plating: Gold" */
  optionText?: string | null;
  price: number; // in paise
  compareAtPrice?: number | null;
  quantity: number;
  image: string;
  maxQuantity: number;
}

interface CartContextValue {
  isHydrated: boolean;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  isInCart: (variantId: string) => boolean;
  /**
   * Items silently dropped on load because the store no longer sells them.
   * The cart fixes itself, but the customer must be TOLD — an item vanishing
   * with no explanation reads as the site losing their basket.
   */
  removedNotice: string[];
  dismissRemovedNotice: () => void;
  getItemQuantity: (variantId: string) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

// ── Storage Key ──

// NOTE: the `tryrix_*` localStorage keys below are DELIBERATELY unchanged.
// They are opaque browser-storage identifiers, never shown to a customer.
// Renaming them would silently discard every existing cart / saved address
// on the next visit. They are not branding — leave them.
const CART_STORAGE_KEY = "tryrix_cart";

// ── Provider ──

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [removedNotice, setRemovedNotice] = useState<string[]>([]);

  // Load cart from localStorage on mount
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const stored = localStorage.getItem(CART_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        }
      } catch {
        localStorage.removeItem(CART_STORAGE_KEY);
      }
      setIsHydrated(true);
    });
    return () => { cancelled = true; };
  }, []);

  // ── Re-check the saved cart against the database, once, after hydrating ──
  //
  // localStorage holds a SNAPSHOT taken when the item was added. Nothing
  // re-reads it, so a product that has since been deleted, unpublished or
  // deactivated keeps rendering in the cart indefinitely — and then the order
  // API rejects the WHOLE order with "Some items are no longer available",
  // naming no item, at the moment the customer presses Pay.
  //
  // Catching it here means the dead line is gone before checkout, and the
  // price shown is the price that will actually be charged.
  useEffect(() => {
    if (!isHydrated || items.length === 0) return;

    let cancelled = false;
    const variantIds = items.map((i) => i.variantId);

    fetch("/api/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantIds }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;

        const removed: string[] = data.removed ?? [];
        const priceById = new Map<string, number>(
          (data.valid ?? []).map((v: { variantId: string; price: number }) => [
            v.variantId,
            v.price,
          ])
        );

        if (removed.length === 0) {
          // Still correct a stale price if one drifted.
          setItems((prev) =>
            prev.some((i) => priceById.get(i.variantId) !== i.price)
              ? prev.map((i) => ({
                  ...i,
                  price: priceById.get(i.variantId) ?? i.price,
                }))
              : prev
          );
          return;
        }

        setItems((prev) => {
          const dropped = prev.filter((i) => removed.includes(i.variantId));
          if (dropped.length) {
            setRemovedNotice(dropped.map((i) => i.productName));
          }
          return prev
            .filter((i) => !removed.includes(i.variantId))
            .map((i) => ({ ...i, price: priceById.get(i.variantId) ?? i.price }));
        });
      })
      .catch(() => {
        // Offline or the API is down: leave the cart exactly as it is. A
        // network blip must never empty someone's basket.
      });

    return () => {
      cancelled = true;
    };
    // Runs once per page load, not on every quantity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated]);

  const dismissRemovedNotice = useCallback(() => setRemovedNotice([]), []);

  // Persist to localStorage on change (after hydration)
  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  }, [items, isHydrated]);

  // ── Cart Operations ──

  const addItem = useCallback(
    (newItem: Omit<CartItem, "quantity"> & { quantity?: number }) => {
      setItems((prev) => {
        const existing = prev.find(
          (item) => item.variantId === newItem.variantId
        );

        if (existing) {
          // Update quantity of existing item
          const newQty = Math.min(
            existing.quantity + (newItem.quantity || 1),
            newItem.maxQuantity
          );
          return prev.map((item) =>
            item.variantId === newItem.variantId
              ? { ...item, quantity: newQty }
              : item
          );
        }

        // Add new item
        return [...prev, { ...newItem, quantity: newItem.quantity || 1 }];
      });
    },
    []
  );

  const removeItem = useCallback((variantId: string) => {
    setItems((prev) => prev.filter((item) => item.variantId !== variantId));
  }, []);

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.variantId !== variantId));
      return;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: Math.min(quantity, item.maxQuantity) }
          : item
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const isInCart = useCallback(
    (variantId: string) => items.some((item) => item.variantId === variantId),
    [items]
  );

  const getItemQuantity = useCallback(
    (variantId: string) =>
      items.find((item) => item.variantId === variantId)?.quantity || 0,
    [items]
  );

  // ── Computed Values ──

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        isHydrated,
        items: isHydrated ? items : [],
        itemCount: isHydrated ? itemCount : 0,
        subtotal,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        isInCart,
        getItemQuantity,
        removedNotice,
        dismissRemovedNotice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

// ── Hook ──

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
