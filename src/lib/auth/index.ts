// ============================================
// Auth Service Layer
// ============================================
// All authentication logic centralized here.
// Page files and API routes call these functions
// instead of using Supabase Auth directly.
//
// Auth flow:
// 1. User signs up → Supabase creates auth user → confirmation email sent
// 2. User confirms email → clicks link → lands on /auth/callback
// 3. User signs in → Supabase validates → we sync profile to Prisma User
// 4. On every sign-in, syncUserProfile() upserts the Prisma User record
//
// SECURITY:
// - Always use getUser() (server-verified) not getSession() for authorization
// - Passwords never touch our code — Supabase handles hashing/salting
// - Google OAuth uses PKCE flow automatically (prevents CSRF)
// ============================================

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import type { User as SupabaseUser } from "@supabase/supabase-js";

// ──────────────────────────────────────────────
// SIGN UP
// ──────────────────────────────────────────────

/**
 * Sign up with email and password.
 * Creates Supabase Auth user and sends confirmation email.
 * Does NOT create Prisma User yet — that happens on first confirmed sign-in
 * via syncUserProfile().
 */
export async function signUp(
  email: string,
  password: string,
  name: string,
  redirectTo: string
) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
      },
      emailRedirectTo: redirectTo,
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  // If Supabase returns a user but no session, email confirmation is required
  if (data.user && !data.session) {
    return {
      success: true,
      requiresConfirmation: true,
      message: "Check your email to confirm your account.",
    };
  }

  // If email confirmation is disabled in Supabase settings,
  // user is immediately signed in — sync their profile
  if (data.user && data.session) {
    await syncUserProfile(data.user);
    return { success: true, requiresConfirmation: false };
  }

  return { success: false, error: "An unexpected error occurred." };
}

// ──────────────────────────────────────────────
// SIGN IN
// ──────────────────────────────────────────────

/**
 * Sign in with email and password.
 * On success, syncs the user's profile to the Prisma User table.
 */
export async function signIn(email: string, password: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data.user) {
    await syncUserProfile(data.user);
  }

  return { success: true };
}

/**
 * Initiate Google OAuth sign-in (client-side).
 * Returns the URL to redirect the user to.
 * The callback route (/auth/callback) handles the code exchange.
 */
export async function getGoogleOAuthUrl(redirectTo: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    return { success: false, error: error.message, url: null };
  }

  return { success: true, url: data.url };
}

// ──────────────────────────────────────────────
// SIGN OUT
// ──────────────────────────────────────────────

/**
 * Sign out the current user.
 * Clears the Supabase session and cookies.
 */
export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ──────────────────────────────────────────────
// SESSION & USER
// ──────────────────────────────────────────────

/**
 * Get the authenticated user from the server.
 * Uses auth.getUser() which verifies the JWT with Supabase servers.
 * DO NOT use auth.getSession() for authorization — it only reads the
 * local JWT without server verification and can be spoofed.
 *
 * Returns null if not authenticated.
 */
export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

/**
 * Get the Supabase user AND their Prisma profile in one call.
 * Returns null if not authenticated.
 * Creates the Prisma profile if it doesn't exist yet (first login after confirmation).
 */
export async function getCurrentUserWithProfile() {
  const supabaseUser = await getUser();

  if (!supabaseUser) {
    return null;
  }

  // Ensure profile exists (upsert)
  const profile = await syncUserProfile(supabaseUser);

  return {
    supabaseUser,
    profile,
  };
}

// ──────────────────────────────────────────────
// PROFILE SYNC
// ──────────────────────────────────────────────

/**
 * Sync Supabase Auth user to Prisma User table.
 * Upserts on supabaseId — creates on first login, updates on subsequent.
 *
 * Data flow:
 * - supabaseId  ← Supabase Auth user.id
 * - email       ← Supabase Auth user.email
 * - name        ← user_metadata.full_name (from signup form or Google profile)
 * - avatarUrl   ← user_metadata.avatar_url (from Google profile, if available)
 */
export async function syncUserProfile(supabaseUser: SupabaseUser) {
  const metadata = supabaseUser.user_metadata;
  const email = supabaseUser.email!;
  const name = metadata?.full_name || metadata?.name || null;
  const avatarUrl = metadata?.avatar_url || null;

  // `supabaseId` and `email` are SEPARATE unique constraints on User.
  //
  // A customer who signed up with email/password and later signs in with
  // Google gets a DIFFERENT supabaseId but the SAME email. Upserting on
  // supabaseId alone takes the `create` branch and violates users_email_key
  // (P2002) — which used to throw out of the OAuth callback and destroy an
  // already-established session. That failure was total for those users and
  // looked "intermittent" across the user base.
  //
  // Resolution: the email is the person. If a row already exists for this
  // email under a different supabaseId, re-point it at the new identity
  // rather than creating a duplicate — so the customer keeps their orders,
  // addresses and role.
  const existingByEmail = await prisma.user.findUnique({ where: { email } });

  if (existingByEmail && existingByEmail.supabaseId !== supabaseUser.id) {
    if (!supabaseUser.email_confirmed_at || existingByEmail.role === "ADMIN") {
      throw new Error("Account identity must be verified before linking.");
    }
    return prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        supabaseId: supabaseUser.id,
        name: name ?? existingByEmail.name,
        avatarUrl: avatarUrl ?? existingByEmail.avatarUrl,
        // role is deliberately NOT touched — never downgrade or escalate here.
      },
    });
  }

  return prisma.user.upsert({
    where: { supabaseId: supabaseUser.id },
    update: {
      email,
      name: name ?? undefined,
      avatarUrl: avatarUrl ?? undefined,
    },
    create: {
      supabaseId: supabaseUser.id,
      email,
      name,
      avatarUrl,
      role: "CUSTOMER", // All new users start as customers
    },
  });
}

// ──────────────────────────────────────────────
// ROLE CHECKS
// ──────────────────────────────────────────────

/**
 * Check if a user has the ADMIN role.
 * Looks up the Prisma User table by supabaseId.
 */
export async function isAdmin(supabaseId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { supabaseId },
    select: { role: true },
  });

  return user?.role === "ADMIN";
}

// ──────────────────────────────────────────────
// ROUTE GUARDS (Server-side)
// ──────────────────────────────────────────────

/**
 * Server-side guard — use in Server Components or Server Actions.
 * Redirects to login page if user is not authenticated.
 * Returns the authenticated user + profile if successful.
 */
export async function requireAuth(redirectPath?: string) {
  const result = await getCurrentUserWithProfile();

  if (!result) {
    const loginUrl = redirectPath
      ? `/auth/login?redirect=${encodeURIComponent(redirectPath)}`
      : "/auth/login";
    redirect(loginUrl);
  }

  return result;
}

/**
 * Server-side guard — use in admin Server Components or Server Actions.
 * Redirects to login if not authenticated, or to home if not admin.
 * Returns the authenticated admin user + profile if successful.
 */
export async function requireAdmin() {
  const result = await requireAuth("/admin");

  if (result.profile.role !== "ADMIN") {
    redirect("/?error=unauthorized");
  }

  return result;
}

// ──────────────────────────────────────────────
// PASSWORD RESET
// ──────────────────────────────────────────────

/**
 * Send password reset email.
 * Supabase handles the email sending — we just trigger it.
 */
export async function resetPasswordRequest(
  email: string,
  redirectTo: string
) {
  const supabase = await createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Update password (after clicking reset link).
 * User must have an active session (set by the reset link callback).
 */
export async function updatePassword(newPassword: string) {
  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}
