// ============================================
// Middleware
// ============================================
// Runs on every matching request before it hits a page or API route.
//
// Responsibilities:
// 1. Refresh Supabase auth session (expired tokens get renewed)
// 2. Protect /admin/* routes (must be authenticated — role check in layout)
// 3. Protect /account/* and /checkout routes (must be authenticated)
//
// NOTE: Prisma cannot run in Edge Middleware (uses Node.js APIs).
// Admin ROLE check happens in admin/layout.tsx (server component).
// Middleware only checks authentication (has a valid session).
// This is still secure — double-layered protection:
//   Middleware: blocks unauthenticated → admin/layout: blocks non-admins
// ============================================

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Routes that require authentication
const PROTECTED_ROUTES = ["/account", "/checkout"];

// Routes that require authentication (role check happens in layout)
const ADMIN_ROUTES = ["/admin"];

// Routes that should redirect TO home if user IS authenticated
const AUTH_ROUTES = ["/auth/login", "/auth/signup"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip auth checks if Supabase is not configured yet (dev setup phase)
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return NextResponse.next();
  }

  // ── Never interfere with the OAuth / email-confirmation handshake ──
  // /auth/callback and /auth/confirm exchange a one-time code for a session
  // and write the auth cookies themselves. Running getUser() here mid-exchange
  // (and potentially issuing a redirect that drops those Set-Cookie headers)
  // is a real source of "signed in, then immediately signed out".
  if (pathname.startsWith("/auth/callback") || pathname.startsWith("/auth/confirm")) {
    return NextResponse.next();
  }

  // Create a response that we can modify
  let supabaseResponse = NextResponse.next({
    request,
  });

  // Create Supabase client with cookie handling
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Set cookies on the request (for downstream server components)
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          // Also set cookies on the response (for the browser)
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: This refreshes the session if the token is expired.
  // Always call getUser() — it verifies the JWT with Supabase servers.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ── Carry refreshed auth cookies onto any redirect we issue ──
  // getUser() above may have ROTATED the session cookies, and setAll() wrote
  // them onto `supabaseResponse`. A bare NextResponse.redirect() would not
  // carry those Set-Cookie headers, so a user whose token happened to refresh
  // on the same request that triggers a redirect got silently signed out —
  // intermittent by construction, since it depends on token-expiry timing.
  const redirectTo = (url: URL) => {
    const response = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie);
    });
    return response;
  };

  // ── Redirect authenticated users away from auth pages ──
  if (user && AUTH_ROUTES.some((route) => pathname.startsWith(route))) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return redirectTo(url);
  }

  // ── Protect admin routes (auth check only — role check in layout) ──
  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/login";
      url.searchParams.set("redirect", pathname);
      return redirectTo(url);
    }
    // Role check (ADMIN vs CUSTOMER) happens in admin/layout.tsx
    // via requireAdmin() which queries Prisma on the server side
  }

  // ── Protect authenticated routes (account, checkout) ──
  if (PROTECTED_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/login";
      url.searchParams.set("redirect", pathname);
      return redirectTo(url);
    }
  }

  return supabaseResponse;
}

// Match all routes except static files and Next.js internals
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
