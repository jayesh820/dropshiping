// ============================================
// Auth Error Page
// ============================================
// Generic error page for failed OAuth, expired links, etc.
// Shows a helpful message and links back to login.
// ============================================

import Link from "next/link";

// Each reason says what the customer can DO, not just that something failed.
const ERROR_MESSAGES: Record<string, string> = {
  access_denied:"Google sign-in was cancelled or access was denied. Try again with the intended account.",
  invalid_client:"The store's Google client credentials need to be checked.",
  unauthorized_client:"This Google client is not authorized for the requested sign-in flow.",
  invalid_grant:"This sign-in code expired or has already been used. Start again.",
  redirect_uri_mismatch:"The store's Google redirect address needs to be corrected.",
  profile_failed:"Your identity was verified, but the store could not link the profile. Contact support before creating another account.",
  session_missing:"Your session could not be verified. Enable cookies and sign in again.",
  callback_failed:
    "We couldn't complete the sign-in. The link may have expired or been used already.",
  confirmation_failed:
    "Email confirmation failed. The link may have expired - try signing up again.",
  provider_error:
    "Google could not complete the sign-in. If you cancelled, just try again. If it keeps happening, sign in with your email and password instead.",
  exchange_failed:
    "We couldn't finish signing you in. This usually clears up if you try once more - make sure you stay on the same site address the whole time.",
  missing_code:
    "That sign-in link looks incomplete. Please start again from the login page.",
  default: "Something went wrong with authentication. Please try again.",
};

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; detail?: string }>;
}) {
  const { reason } = await searchParams;
  const message = ERROR_MESSAGES[reason || ""] || ERROR_MESSAGES.default;

  return (
    <div className="py-4 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border border-danger/40 bg-danger/10">
        <svg
          className="h-8 w-8 text-danger"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
          aria-hidden="true"
        >
          <path
            strokeLinecap="square"
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
          />
        </svg>
      </div>

      <h2 className="mb-2 font-display text-2xl uppercase tracking-wide text-paper">
        Authentication error
      </h2>
      <p className="mb-4 text-sm text-muted">{message}</p>

      {/* Reference shown so a customer contacting support can quote it, and so
          the cause is visible rather than a silent failure. */}
      {reason && (
        <p className="mb-6 font-mono text-[11px] text-faint">
          Reference: {reason || "unknown"}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <Link
          href="/auth/login"
          className="inline-block border border-volt bg-volt px-6 py-3 text-sm font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
        >
          Try Again
        </Link>
        <Link
          href="/"
          className="inline-block text-xs font-semibold uppercase tracking-wider text-muted transition-colors hover:text-paper"
        >
          Go to homepage
        </Link>
      </div>
    </div>
  );
}
