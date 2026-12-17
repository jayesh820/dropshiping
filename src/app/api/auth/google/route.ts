import { cookies } from "next/headers";
import { getGoogleOAuthUrl } from "@/lib/auth";
import { safeDestination,validOrigin } from "@/lib/auth/redirect";

export async function POST(request:Request){
  const origin=request.headers.get("origin")||"";
  if(!validOrigin(origin)||URL.parse(origin)?.host!==request.headers.get("host"))
    return Response.json({error:"Start Google sign-in from the configured store address."},{status:403});
  const next=safeDestination((await request.json().catch(()=>null))?.next);
  const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!endpoint||!key)return Response.json({error:"Store authentication is not configured."},{status:503});
  try{
    // Supabase's SDK builds an authorization URL even when a provider is disabled.
    const settings=await fetch(endpoint+"/auth/v1/settings",{headers:{apikey:key},cache:"no-store",signal:AbortSignal.timeout(6000)});
    if(!settings.ok)throw new Error();
    if((await settings.json()).external?.google!==true)
      return Response.json({error:"Google sign-in is disabled in this store’s Supabase project. Use email and password."},{status:503});
    const {url,error}=await getGoogleOAuthUrl(origin+"/auth/callback");
    if(error || !url || new URL(url).origin!==new URL(endpoint).origin)throw new Error();
    (await cookies()).set("tryrix-oauth-next",next.startsWith("/admin")?"/account":next,{
      httpOnly:true,secure:origin.startsWith("https://"),sameSite:"lax",maxAge:600,path:"/auth/callback"
    });
    return Response.json({url},{headers:{"Cache-Control":"no-store"}});
  }catch{
    return Response.json({error:"Google sign-in could not reach Supabase. Try again shortly."},{status:503});
  }
}
