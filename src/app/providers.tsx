"use client";

// ============================================
// App Providers
// ============================================
// Client component that wraps the app with all
// context providers (Cart, Wishlist, Toast, etc.)
// ============================================

import { useEffect } from "react";
import { CartProvider } from "@/lib/cart/CartContext";
import { WishlistProvider } from "@/lib/wishlist/WishlistContext";
import { ToastProvider } from "@/components/ui/ToastProvider";

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(()=>{
    if(location.pathname!=="/auth/reset-password" &&
       new URLSearchParams(location.hash.slice(1)).get("type")==="recovery"){
      location.replace("/auth/reset-password"+location.hash);
    }
  },[]);
  return (
    <ToastProvider>
      <CartProvider>
        <WishlistProvider>{children}</WishlistProvider>
      </CartProvider>
    </ToastProvider>
  );
}
