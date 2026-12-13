"use client";

// ============================================
// Login Page
// ============================================
// Email/password + Google OAuth sign-in.
// Redirects back to original page after login via ?redirect= param.
//
// LOGIC FROZEN: Supabase signInWithPassword / signInWithOAuth,
// redirect param plumbing, Suspense wrapper.
// ============================================

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getAuthCallbackUrl } from "@/lib/auth/redirect";
import { BRAND } from "@/lib/brand";

const inputCls =
  "w-full border border-line-strong bg-surface px-4 py-3 text-base text-paper placeholder:text-faint focus:border-volt focus:outline-none transition-colors";

const submitCls =
  "w-full border border-volt bg-volt py-3 px-4 text-sm font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40";

// Suspense wrapper required because useSearchParams() prevents static prerendering
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-1/2 bg-surface-2" />
          <div className="h-4 w-3/4 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination = searchParams.get("redirect") || "/";
  const redirectTo = destination.startsWith("/") && !destination.startsWith("//") && !destination.includes("\\") ? destination : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient()!;
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      // Success — refresh the page to let middleware handle session
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setGoogleLoading(true);

    try {
      const supabase = createClient();
      if (!supabase) {
        setError("Authentication service not configured. Please use email login.");
        setGoogleLoading(false);
        return;
      }

      // Canonical redirect URL — must match the allowlists in Supabase and
      // Google Cloud exactly. Previously built from window.location.origin,
      // which varied by host (apex/www/preview) and silently failed.
      const callbackUrl = getAuthCallbackUrl(redirectTo);

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (oauthError) {
        console.error("[Auth] Google sign-in could not start", {
          message: oauthError.message,
          status: oauthError.status,
          callbackUrl,
        });
        if (oauthError.message.includes("provider") || oauthError.message.includes("not enabled")) {
          setError("Google sign-in is not enabled yet. Please use email login for now.");
        } else {
          setError(oauthError.message);
        }
        setGoogleLoading(false);
      }
      // If no error, browser is redirected to Google — no further code runs
    } catch (err) {
      console.error("[Auth] Unexpected error starting Google sign-in", err);
      setError("Google sign-in is not available right now. Please use email login, or try again in a moment.");
      setGoogleLoading(false);
    }
  }

  return (
    <div>
      <h2 className="font-display text-3xl uppercase tracking-wide text-paper">
        Welcome back
      </h2>
      <p className="mb-6 mt-1 text-sm text-muted">
        Sign in to your {BRAND.name} account.
      </p>

      {/* Error message */}
      {error && (
        <div
          className="mb-4 border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Google OAuth button */}
      <button
        onClick={handleGoogleLogin}
        disabled={googleLoading || loading}
        className="mb-6 flex w-full items-center justify-center gap-3 border border-paper/80 bg-paper px-4 py-3 font-semibold text-bg transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
          />
        </svg>
        {googleLoading ? "Connecting..." : "Continue with Google"}
      </button>

      {/* Divider */}
      <div className="mb-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-[10px] uppercase tracking-[0.25em] text-faint">
          or
        </span>
        <div className="h-px flex-1 bg-line" />
      </div>

      {/* Email/password form */}
      <form onSubmit={handleEmailLogin} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={inputCls}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Password
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-[11px] font-semibold uppercase tracking-wider text-volt underline-offset-4 hover:underline"
            >
              Forgot?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className={inputCls}
          />
        </div>

        <button type="submit" disabled={loading || googleLoading} className={submitCls}>
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg
                className="h-4 w-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Signing in...
            </span>
          ) : (
            "Sign In"
          )}
        </button>
      </form>

      {/* Sign up link */}
      <p className="mt-6 text-center text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link
          href={`/auth/signup${redirectTo !== "/" ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`}
          className="font-bold uppercase tracking-wider text-volt underline-offset-4 hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
