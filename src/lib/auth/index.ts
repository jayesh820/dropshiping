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
 * Initiate Google OAuth sign-in on the server.
 * Returns the URL to redirect the user to.
 * The callback route (/auth/callback) handles the code exchange.
 */
export async function getGoogleOAuthUrl(redirectTo: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect:true,
      queryParams:{prompt:"select_account"},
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
  const email = supabaseUser.email?.trim().toLowerCase();
  if(!email || !supabaseUser.email_confirmed_at)throw new Error("Verify your email before continuing.");
  const rawName=metadata?.full_name || metadata?.name;
  const name=typeof rawName==="string"?rawName.slice(0,100):null;
  const phone=typeof metadata?.phone==="string"?metadata.phone.slice(0,20):undefined;
  const avatarUrl = typeof metadata?.avatar_url==="string"?metadata.avatar_url:null;

  // Supabase links verified OAuth identities. Never transfer a profile or
  // its order history to a different subject on the strength of email alone.
  const existing=await prisma.user.findUnique({where:{email},select:{supabaseId:true}});
  if(existing && existing.supabaseId!==supabaseUser.id)throw new Error("Account linking requires review.");
  return prisma.user.upsert({
    where: { supabaseId: supabaseUser.id },
    update: {
      email,
      phone,
      name: name ?? undefined,
      avatarUrl: avatarUrl ?? undefined,
    },
    create: {
      supabaseId: supabaseUser.id,
      email,
      name,
      phone,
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

  if(user?.role!=="ADMIN")return false;
  const client=await createClient();
  const {data,error}=await client.auth.getClaims();
  const claims=data?.claims;
  return !error && claims?.sub===supabaseId && !!claims.amr?.some(entry=>
    (typeof entry==="string"?entry:entry.method)==="password"
  );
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

  if (result.profile.role !== "ADMIN" || !await isAdmin(result.supabaseUser.id)) {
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
