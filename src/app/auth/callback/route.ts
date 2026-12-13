// ============================================
// Auth Callback Route Handler
// ============================================
// Handles redirects from:
// 1. Google OAuth flow (exchanges authorization code for session)
// 2. Email confirmation links
// 3. Password reset links
//
// Supabase redirects here with a `code` parameter.
// We exchange it for a session, then redirect the user.
//
// ── WHY THIS FILE IS DEFENSIVE ──
// This route used to `await syncUserProfile()` unguarded, immediately after
// the session was established. Any throw from that Prisma write (a P2002
// email collision, a pool timeout, a cold start) 500'd the route and the
// customer lost a session that had ALREADY been created — with no log to
// diagnose it. That was the intermittent Google sign-in failure.
//
// Rules now:
//   1. The session is authoritative. Once the code exchange succeeds, the
//      user is signed in and we ALWAYS redirect them onward.
//   2. Profile sync is best-effort. If it fails we log loudly and continue;
//      it self-heals on the next request via getCurrentUserWithProfile().
//   3. Every failure path logs enough context to diagnose, and sends the
//      user to an error page with a specific reason rather than a blank fail.
// ============================================

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncUserProfile } from "@/lib/auth";

/** Resolve the base URL to redirect to, honouring proxies (Vercel). */
function resolveBaseUrl(request: Request, origin: string): string {
  if (process.env.NODE_ENV === "development") return origin;

  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    return `${proto}://${forwardedHost}`;
  }
  return origin;
}

/** Only allow same-site relative paths as `next`, to block open redirects. */
function safeNext(raw: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  const base = resolveBaseUrl(request, origin);

  // Google/Supabase can redirect here with an error instead of a code
  // (user cancelled, provider misconfigured, consent revoked).
  const providerError = searchParams.get("error");
  const providerErrorDesc = searchParams.get("error_description");

  if (providerError) {
    console.error("[Auth] OAuth provider returned an error", {
      error: providerError,
      description: providerErrorDesc,
      next,
    });
    return NextResponse.redirect(
      `${base}/auth/error?reason=provider_error&detail=${encodeURIComponent(
        providerErrorDesc || providerError
      )}`
    );
  }

  if (!code) {
    console.error("[Auth] Callback hit with no `code` parameter", {
      url: request.url,
    });
    return NextResponse.redirect(`${base}/auth/error?reason=missing_code`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data?.user) {
    // The commonest real cause here is a PKCE verifier mismatch: the cookie
    // was set on a different origin than the one handling the callback
    // (www vs apex, localhost vs LAN IP, a Vercel preview URL). Log the host
    // so that is diagnosable from the logs alone.
    console.error("[Auth] Code exchange failed", {
      message: error?.message,
      status: error?.status,
      name: error?.name,
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
      hasCookies: Boolean(request.headers.get("cookie")),
    });
    return NextResponse.redirect(
      `${base}/auth/error?reason=exchange_failed&detail=${encodeURIComponent(
        error?.message ?? "unknown"
      )}`
    );
  }

  // ── The user IS signed in from this point. Never fail the request. ──
  try {
    await syncUserProfile(data.user);
  } catch (err) {
    // Best-effort: a failed profile sync must not cost the customer their
    // session. getCurrentUserWithProfile() will retry on the next request.
    console.error(
      "[Auth] Profile sync failed after a successful sign-in — session kept, will retry on next request.",
      {
        supabaseId: data.user.id,
        email: data.user.email,
        provider: data.user.app_metadata?.provider,
        error: err,
      }
    );
  }

  return NextResponse.redirect(`${base}${next}`);
}
