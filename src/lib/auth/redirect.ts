// ============================================
// Canonical auth redirect URL
// ============================================
// OAuth redirect URLs must EXACTLY match an entry in:
//   • Supabase Dashboard → Authentication → URL Configuration → Redirect URLs
//   • Google Cloud Console → OAuth client → Authorized redirect URIs
//
// Building them from `window.location.origin` meant the value changed with
// whatever host the browser happened to be on — apex vs www, localhost vs a
// LAN IP, and a fresh URL for every Vercel preview deploy. Any origin missing
// from both allowlists fails, which is why sign-in "worked for me" but not
// for some customers (e.g. anyone landing on www when only the apex was
// registered).
//
// NEXT_PUBLIC_APP_URL pins it to one canonical origin. It falls back to the
// live origin only when unset, so local dev still works out of the box.
// ============================================

/** The canonical site origin, with no trailing slash. */
export function getSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  if (typeof window !== "undefined") return window.location.origin;

  // Vercel sets this for preview/production deploys.
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;

  return "http://localhost:3001";
}

/**
 * Build the OAuth callback URL.
 * `next` is where the user lands after a successful sign-in.
 */
export function getAuthCallbackUrl(next = "/"): string {
  // Only same-site relative paths — never hand an absolute URL to `next`.
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return `${getSiteOrigin()}/auth/callback?next=${encodeURIComponent(safe)}`;
}
