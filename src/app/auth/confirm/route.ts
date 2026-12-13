// ============================================
// Email Confirmation Route Handler
// ============================================
// Handles email confirmation links.
// Supabase sends a link with token_hash and type parameters.
// We verify the OTP, then redirect to homepage with success message.
// ============================================

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncUserProfile } from "@/lib/auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? "/";

  if (tokenHash && type) {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as "email" | "signup" | "recovery" | "email_change",
    });

    if (!error && data.user) {
      // Sync profile on confirmation (first time Prisma User is created)
      await syncUserProfile(data.user);

      // For password recovery, redirect to reset password page
      if (type === "recovery") {
        return NextResponse.redirect(
          `${origin}/auth/reset-password`
        );
      }

      // For email confirmation, redirect to homepage with success indicator
      return NextResponse.redirect(
        `${origin}${next}?confirmed=true`
      );
    }
  }

  // Verification failed — token expired or invalid
  return NextResponse.redirect(
    `${origin}/auth/error?reason=confirmation_failed`
  );
}
