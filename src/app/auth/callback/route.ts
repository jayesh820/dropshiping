import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { syncUserProfile } from "@/lib/auth";
import { safeDestination } from "@/lib/auth/redirect";

export async function GET(request:Request){
  const qs=new URL(request.url).searchParams;
  const jar=await cookies();
  const saved=jar.get("tryrix-oauth-next")?.value;
  const code=qs.get("code");
  const providerError=qs.get("error");
  if(providerError || qs.has("error_code")){
    const reason=["access_denied","invalid_client","unauthorized_client","invalid_grant","redirect_uri_mismatch"].includes(providerError||"")?providerError:"provider_error";
    redirect("/auth/error?reason="+reason);
  }
  if(!code)redirect("/auth/error?reason=missing_code");
  const client=await createClient();
  const exchange=await client.auth.exchangeCodeForSession(code);
  if(exchange.error || !exchange.data.user)redirect("/auth/error?reason=exchange_failed");
  const verified=await client.auth.getUser();
  const user=verified.data.user;
  if(verified.error || !user?.email_confirmed_at || user.id!==exchange.data.user.id){
    await client.auth.signOut({scope:"local"});
    redirect("/auth/error?reason=session_missing");
  }
  jar.set("tryrix-oauth-next","",{maxAge:0,path:"/auth/callback"});
  if(qs.get("next")==="/auth/reset-password")redirect("/auth/reset-password");
  try{
    await syncUserProfile(user);
  }catch{
    await client.auth.signOut({scope:"local"});
    redirect("/auth/error?reason=profile_failed");
  }
  const next=safeDestination(saved??qs.get("next"));
  redirect(next.startsWith("/admin")?"/account":next);
}
