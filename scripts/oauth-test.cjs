// Run with node --conditions=react-server --import tsx scripts/oauth-test.cjs
// Real Supabase SSR client with in-memory cookies and synthetic provider responses.
const assert = require("node:assert/strict");
const origin="https://shop.example.invalid";
const endpoint="https://test.supabase.invalid";
Object.assign(process.env,{NEXT_PUBLIC_APP_URL:origin,NEXT_PUBLIC_SUPABASE_URL:endpoint,NEXT_PUBLIC_SUPABASE_ANON_KEY:"test"});
const jar=new Map();
require.cache[require.resolve("next/navigation")]={loaded:true,exports:{redirect:path=>{throw Error(path)}}};
require.cache[require.resolve("../src/lib/prisma")]={loaded:true,exports:{prisma:{user:{findUnique:async()=>null,upsert:async args=>args.create}}}};
require.cache[require.resolve("next/headers")]={loaded:true,exports:{cookies:async()=>({
  getAll:()=>Array.from(jar.values()),get:name=>jar.get(name),
  set:(name,value,options)=>value?jar.set(name,{name,value,options}):jar.delete(name)
})}};
const user={id:crypto.randomUUID(),email:"test@example.invalid",email_confirmed_at:new Date().toISOString(),user_metadata:{}};
let logout=false;
global.fetch=async (url,opts)=>{
  const u=new URL(url);
  assert.equal(u.origin,endpoint);
  if(u.pathname==="/auth/v1/settings")return Response.json({external:{google:true}});
  if(u.pathname==="/auth/v1/token"){
    const body=JSON.parse(opts.body);
    assert.ok(body.code_verifier);
    assert.equal(body.auth_code,"mock");
    return Response.json({access_token:"test.token.value",refresh_token:"mock",expires_in:3600,token_type:"bearer",user});
  }
  if(u.pathname==="/auth/v1/user")return Response.json(user);
  if(u.pathname==="/auth/v1/logout"){logout=true;return Response.json({});}
  throw Error("Unexpected path "+u.pathname);
};
const {safeDestination}=require("../src/lib/auth/redirect");
const {POST}=require("../src/app/api/auth/google/route");
const {createClient}=require("../src/lib/supabase/server");
const {signOut}=require("../src/lib/auth");
(async()=>{
  for(const path of ["//evil.invalid","/a/..//evil.invalid","/api/orders","/auth/login","/\\evil.invalid"])
    assert.equal(safeDestination(path),"/account");
  const result=await POST(new Request(origin+"/api/auth/google",{method:"POST",headers:{origin,host:new URL(origin).host},body:JSON.stringify({next:"/admin"})}));
  assert.equal(result.status,200);
  const url=new URL((await result.json()).url);
  assert.equal(url.origin,endpoint);
  assert.equal(url.searchParams.get("provider"),"google");
  assert.equal(url.searchParams.get("redirect_to"),origin+"/auth/callback");
  assert.equal(url.searchParams.get("code_challenge_method"),"s256");
  assert.ok(url.searchParams.get("code_challenge"));
  assert.equal(jar.get("tryrix-oauth-next").value,"/account");
  assert.ok(jar.get("tryrix-oauth-next").options.httpOnly);
  const {GET}=require("../src/app/auth/callback/route");
  await assert.rejects(GET(new Request(origin+"/auth/callback?code=mock")), {message:"/account"});
  assert.equal((await (await createClient()).auth.getUser()).data.user?.id,user.id);
  assert.equal((await signOut()).success,true);
  assert.ok(logout);
  assert.equal((await (await createClient()).auth.getUser()).data.user,null);
  console.log("PASS simulated Google PKCE handoff, session persistence, safe redirects and logout");
})().catch(e=>{ console.error(e);process.exitCode=1; });

