"use client";

// ============================================
// Reset Password Page
// ============================================
// New password + confirm password form.
// User reaches this page after clicking the reset link in their email.
// The reset link sets up a session via the auth callback, so the user
// is technically "logged in" by the time they reach this page.
//
import { useState, useEffect, useRef } from "react";
import { createClient as createRecoveryClient, type SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const inputCls =
  "w-full border border-line-strong bg-surface px-4 py-3 text-base text-paper placeholder:text-faint focus:border-volt focus:outline-none transition-colors";

export default function ResetPasswordPage() {
  const client = useRef<SupabaseClient|null>(null);
  const [identity,setIdentity]=useState("");
  const [invalid,setInvalid]=useState(false);
  useEffect(()=>{
    if(client.current)return;
    const params=new URLSearchParams(location.hash.slice(1));
    if(params.has("error")){
      history.replaceState(null,"",location.pathname);
      queueMicrotask(()=>setInvalid(true));
      return;
    }
    // Recovery emails requested outside this browser have no browser PKCE cookie.
    // Keep this one-time session in memory, separate from any store login.
    const recovery=params.get("type")==="recovery";
    if(recovery) history.replaceState(null,"",location.pathname);
    const authClient=recovery?createRecoveryClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:"tryrix-recovery"}}
    ):createClient();
    client.current=authClient;
    async function verify(){
      if(!authClient)throw new Error();
      if(recovery){
        const access_token=params.get("access_token"),refresh_token=params.get("refresh_token");
        if(!access_token||!refresh_token)throw new Error();
        const session=await authClient.auth.setSession({access_token,refresh_token});
        if(session.error)throw session.error;
      }
      const {data,error}=await authClient.auth.getUser();
      if(error || !data.user?.email)throw new Error();
      setIdentity(data.user.email);
    }
    verify().catch(()=>setInvalid(true));
  },[]);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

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
      const supabase=client.current;
      if(!supabase || !identity || (await supabase.auth.getUser()).data.user?.email!==identity) {
        setInvalid(true);
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        setLoading(false);
        return;
      }

      await supabase.auth.signOut({scope:"global"});
      if(supabase!==createClient())await createClient()?.auth.signOut({scope:"local"});
      setPassword("");
      setConfirmPassword("");
      setSuccess(true);
      setLoading(false);
      window.setTimeout(()=>window.location.replace("/auth/login"),1500);
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  if(invalid)return <p role="alert">This reset link is invalid or expired. <Link className="text-volt" href="/auth/forgot-password">Request another link</Link></p>;
  if(!identity)return <p role="status">Checking your reset link…</p>;
  if (success) {
    return (
      <div className="py-4 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border border-volt bg-volt-dim">
          <svg
            className="h-8 w-8 text-volt"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path strokeLinecap="square" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="mb-2 font-display text-2xl uppercase tracking-wide text-paper">
          Password updated!
        </h2>
        <p className="text-sm text-muted">
          Sign in again with your new password.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-display text-3xl uppercase tracking-wide text-paper">
        New password
      </h2>
      <p className="mb-6 mt-1 text-sm text-muted">
        Choose a new password for {identity}.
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
            htmlFor="new-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            New password
          </label>
          <input
            id="new-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            minLength={8}
            className={inputCls}
          />
        </div>

        <div>
          <label
            htmlFor="confirm-new-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Confirm new password
          </label>
          <input
            id="confirm-new-password"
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
              Updating...
            </span>
          ) : (
            "Update Password"
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        <Link
          href="/auth/login"
          className="font-bold uppercase tracking-wider text-volt underline-offset-4 hover:underline"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
}
