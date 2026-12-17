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
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Routes that require authentication
const PROTECTED_ROUTES = ["/account", "/checkout"];

// Routes that require authentication (role check happens in layout)
const ADMIN_ROUTES = ["/admin"];

// Routes that should redirect TO home if user IS authenticated
const AUTH_ROUTES = ["/auth/login", "/auth/signup"];

const limits = new Map<string, { until: number; count: number }>();

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/webhooks/razorpay" || pathname === "/api/cron/cj")
    return NextResponse.next();
  if (
    pathname.startsWith("/api/") &&
    !["GET", "HEAD", "OPTIONS"].includes(request.method)
  ) {
    const origin = request.headers.get("origin");
    if (
      request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && URL.parse(origin)?.host !== request.headers.get("host"))
    ) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 },
      );
    }
    if (
      Number(request.headers.get("content-length")) > 262144 &&
      pathname !== "/api/admin/upload"
    )
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    const ip = process.env.VERCEL
      ? request.headers.get("x-vercel-forwarded-for")
      : null;
    const key =
      (ip || "local") + ":" + pathname.split("/").slice(0, 3).join("/");
    const now = Date.now();
    if (limits.size > 5000)
      for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
    let rate = limits.get(key);
    if (!rate || rate.until <= now) {
      rate = { until: now + 60000, count: 0 };
      limits.set(key, rate);
    }
    if (++rate.count > (ip ? 60 : 240))
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": "60" } },
      );
  }

  // Fail closed on protected pages if authentication is unavailable.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    if([...PROTECTED_ROUTES,...ADMIN_ROUTES].some(route=>pathname.startsWith(route)))return new NextResponse("Authentication unavailable",{status:503});
    return NextResponse.next();
  }

  // ── Never interfere with the OAuth / email-confirmation handshake ──
  // /auth/callback and /auth/confirm exchange a one-time code for a session
  // and write the auth cookies themselves. Running getUser() here mid-exchange
  // (and potentially issuing a redirect that drops those Set-Cookie headers)
  // is a real source of "signed in, then immediately signed out".
  if (
    pathname.startsWith("/auth/callback") ||
    pathname.startsWith("/auth/confirm")
  ) {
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
      cookieOptions:{sameSite:"lax",secure:request.nextUrl.protocol==="https:"},
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Set cookies on the request (for downstream server components)
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // Also set cookies on the response (for the browser)
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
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
      url.searchParams.set("redirect", pathname + request.nextUrl.search);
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
      url.searchParams.set("redirect", pathname + request.nextUrl.search);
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
