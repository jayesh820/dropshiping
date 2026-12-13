"use client";

// ============================================
// Signup Page
// ============================================
// Name + email + password + confirm password.
// Google OAuth signup option.
// Shows "Check your email" after successful registration.
//
// LOGIC FROZEN: Supabase signUp / signInWithOAuth,
// validation rules, redirect param, Suspense wrapper.
// ============================================

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getAuthCallbackUrl } from "@/lib/auth/redirect";
import { BRAND } from "@/lib/brand";

const inputCls =
  "w-full border border-line-strong bg-surface px-4 py-3 text-base text-paper placeholder:text-faint focus:border-volt focus:outline-none transition-colors";

const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted";

const submitCls =
  "w-full border border-volt bg-volt py-3 px-4 text-sm font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40";

// Suspense wrapper required because useSearchParams() prevents static prerendering
export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-1/2 bg-surface-2" />
          <div className="h-4 w-3/4 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
          <div className="h-12 bg-surface-2" />
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const searchParams = useSearchParams();
  const destination = searchParams.get("redirect") || "/";
  const redirectTo = destination.startsWith("/") && !destination.startsWith("//") && !destination.includes("\\") ? destination : "/";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Password strength indicator
  function getPasswordStrength(pwd: string) {
    if (pwd.length === 0) return { level: 0, label: "", color: "" };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;

    if (score <= 1) return { level: 1, label: "Weak", color: "bg-danger text-danger" };
    if (score === 2) return { level: 2, label: "Fair", color: "bg-faint text-faint" };
    if (score === 3) return { level: 3, label: "Good", color: "bg-paper text-paper" };
    return { level: 4, label: "Strong", color: "bg-volt text-volt" };
  }

  const strength = getPasswordStrength(password);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Validate
    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient()!;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      // User created but needs email confirmation
      if (data.user && !data.session) {
        setSuccess(true);
        setLoading(false);
        return;
      }

      // If auto-confirm is on (unlikely in production), redirect directly
      if (data.session) {
        window.location.href = redirectTo;
      }
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  async function handleGoogleSignup() {
    setError(null);
    setGoogleLoading(true);

    try {
      const supabase = createClient();
      if (!supabase) {
        setError("Authentication service not configured. Please try email signup.");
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
        // Check for common config errors
        if (oauthError.message.includes("provider") || oauthError.message.includes("not enabled")) {
          setError("Google sign-in is not enabled yet. Please use email signup for now.");
        } else {
          setError(oauthError.message);
        }
        setGoogleLoading(false);
      }
    } catch (err) {
      console.error("[Auth] Unexpected error starting Google sign-in", err);
      setError("Google sign-in is not available right now. Please use email signup, or try again in a moment.");
      setGoogleLoading(false);
    }
  }

  // Success state - show email confirmation message
  if (success) {
    return (
      <div className="py-4 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border border-volt/40 bg-volt-dim">
          <svg
            className="h-8 w-8 text-volt"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          >
            <path strokeLinecap="square" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="mb-2 font-display text-2xl uppercase tracking-wide text-paper">
          Check your email
        </h2>
        <p className="mb-6 text-sm text-muted">
          We&apos;ve sent a confirmation link to{" "}
          <span className="font-semibold text-paper">{email}</span>.
          <br />
          Click it to activate your account.
        </p>
        <p className="text-xs text-faint">
          Didn&apos;t get the email? Check your spam folder.
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block text-xs font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
        >
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-display text-3xl uppercase tracking-wide text-paper">
        Create account
      </h2>
      <p className="mb-6 mt-1 text-sm text-muted">
        Join {BRAND.name} — save favourites and track your orders.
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
        onClick={handleGoogleSignup}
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

      {/* Signup form */}
      <form onSubmit={handleSignup} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className={labelCls}>
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
            placeholder="Your name"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="signup-email" className={labelCls}>
            Email
          </label>
          <input
            id="signup-email"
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
          <label htmlFor="signup-password" className={labelCls}>
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            minLength={8}
            className={inputCls}
          />
          {/* Password strength indicator */}
          {password.length > 0 && (
            <div className="mt-2">
              <div className="mb-1 flex gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 transition-all duration-300 ${
                      i <= strength.level ? strength.color.split(" ")[0] : "bg-surface-2"
                    }`}
                  />
                ))}
              </div>
              <p className={`text-xs font-semibold ${strength.level <= 1 ? "text-danger" : strength.color.split(" ")[1]}`}>
                {strength.label}
              </p>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="signup-confirm-password" className={labelCls}>
            Confirm password
          </label>
          <input
            id="signup-confirm-password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
            placeholder="Re-enter password"
            minLength={8}
            className={inputCls}
          />
          {confirmPassword.length > 0 && password !== confirmPassword && (
            <p className="mt-1 text-xs text-danger">
              Passwords don&apos;t match
            </p>
          )}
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
              Creating account...
            </span>
          ) : (
            "Create Account"
          )}
        </button>
      </form>

      {/* Login link */}
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link
          href={`/auth/login${redirectTo !== "/" ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`}
          className="font-bold uppercase tracking-wider text-volt underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
