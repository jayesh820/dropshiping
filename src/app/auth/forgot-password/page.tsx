"use client";

// ============================================
// Forgot Password Page
// ============================================
// Email input — sends reset link via Supabase Auth.
// LOGIC FROZEN: resetPasswordForEmail call + success state.
// ============================================

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const inputCls =
  "w-full border border-line-strong bg-surface px-4 py-3 text-base text-paper placeholder:text-faint focus:border-volt focus:outline-none transition-colors";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient()!;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
        }
      );

      if (resetError) {
        setError(resetError.message);
        setLoading(false);
        return;
      }

      setSuccess(true);
      setLoading(false);
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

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
          We&apos;ve sent a password reset link to{" "}
          <span className="font-semibold text-paper">{email}</span>.
        </p>
        <Link
          href="/auth/login"
          className="inline-block text-xs font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
        >
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-display text-3xl uppercase tracking-wide text-paper">
        Reset password
      </h2>
      <p className="mb-6 mt-1 text-sm text-muted">
        Enter your email and we&apos;ll send you a reset link.
      </p>

      {error && (
        <div
          className="mb-4 border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="reset-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Email
          </label>
          <input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={inputCls}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full border border-volt bg-volt py-3 px-4 text-sm font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40"
        >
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
              Sending...
            </span>
          ) : (
            "Send Reset Link"
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Remember your password?{" "}
        <Link
          href="/auth/login"
          className="font-bold uppercase tracking-wider text-volt underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
