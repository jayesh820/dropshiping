// ============================================
// Supabase Server Client
// ============================================
// Use in Server Components, API routes, Server Actions, and middleware.
//
// Two clients available:
// 1. createClient()        — uses user's session cookies (respects RLS)
// 2. createServiceClient() — uses service role key (bypasses RLS)
//
// SECURITY:
// - createClient() is safe — uses the same anon key as browser, but
//   reads the user's session from cookies for authenticated queries
// - createServiceClient() bypasses ALL Row Level Security.
//   Only use for admin operations (user management, etc.)
//   The SUPABASE_SERVICE_ROLE_KEY has NO NEXT_PUBLIC_ prefix = server-only
// ============================================

import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Server client with the current user's session (via cookies).
 * Respects Row Level Security — queries run as the authenticated user.
 * Use this for normal server-side operations.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions:{sameSite:"lax",secure:process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://")??false},
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // setAll called from a Server Component (read-only context).
            // This is fine — middleware handles session refresh.
          }
        },
      },
    }
  );
}

/**
 * Service role client — bypasses Row Level Security entirely.
 * ONLY use for admin operations that genuinely need to bypass RLS:
 * - Managing users (e.g., listing all users, deleting users)
 * - System-level operations
 *
 * NEVER expose this client or its key to the browser.
 */
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
