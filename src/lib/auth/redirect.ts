/** Resolve only routes within this store, including checkout query strings. */
export function safeDestination(value:unknown,fallback="/account"){
  if(typeof value!=="string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\x00-\x1f]/.test(value))return fallback;
  const target=URL.parse(value,"https://store.invalid");
  if(!target || target.origin!=="https://store.invalid" || target.pathname.startsWith("//") ||
    /^\/(api|auth)(\/|$)/.test(target.pathname))return fallback;
  return target.pathname+target.search;
}

export function validOrigin(origin:string){
  const url=URL.parse(origin);
  if(!url)return false;
  if(process.env.NODE_ENV==="development" && ["localhost","127.0.0.1"].includes(url.hostname) && url.port==="3001")return true;
  return url.origin===URL.parse(process.env.NEXT_PUBLIC_APP_URL||"")?.origin;
}

export async function startGoogle(next:string){
  const res=await fetch("/api/auth/google",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({next}),signal:AbortSignal.timeout(15000)
  });
  const data=await res.json();
  if(!res.ok||!data.url)throw new Error(data.error||"Could not start Google sign-in.");
  window.location.assign(data.url);
}
