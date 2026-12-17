// ============================================
// Supabase Browser Client
// ============================================
// Use this in Client Components (marked with "use client").
// Creates a Supabase client that runs in the browser.
//
// SECURITY:
// - Uses ONLY the anon key (NEXT_PUBLIC_ prefixed — safe for browser)
// - Anon key respects Row Level Security (RLS)
// - NEVER import the service role key in client components
// ============================================

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

export function createClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Return null if Supabase is not configured yet (dev setup phase)
  if (typeof window === "undefined" || !url || !anonKey) {
    return null;
  }

  // Reuse the same client instance to avoid creating multiple GoTrue clients
  if (!cachedClient) {
    cachedClient = createBrowserClient(url, anonKey,{cookieOptions:{sameSite:"lax",secure:window.location.protocol==="https:"}});
  }

  return cachedClient;
}
