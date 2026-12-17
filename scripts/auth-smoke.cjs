const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = "http://localhost:3001";
(async () => {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || "msedge"});
  try {
    const page = await browser.newPage();
    const api = page.request;
    const anonymous = await api.get(base+"/admin",{maxRedirects:0});
    assert.match(anonymous.headers().location || "",/\/auth\/login/);
    assert.equal((await api.get(base+"/api/admin/dashboard")).status(),401);
    assert.equal((await api.post(base+"/api/auth/google",{headers:{origin:"https://example.invalid"},data:{}})).status(),403);
    for(const query of ["","?error=access_denied"]){
      const result=await api.get(base+"/auth/callback"+query,{maxRedirects:0});
      assert.match(result.headers().location||"",/\/auth\/error/);
    }
    console.log("PASS anonymous admin denial, origin check and callback errors");
    await page.goto(base+"/auth/reset-password");
    await page.getByText(/reset link is invalid/).waitFor();
    for (const path of ["signup","login"]){
      await page.goto(base+"/auth/"+path);
      const response=page.waitForResponse(r=>r.url()===base+"/api/auth/google");
      await page.getByRole("button",{name:/Continue with Google/}).click();
      const result=await response;
      if(result.status()===503){
        await page.getByText(/Google sign-in is disabled/).waitFor();
        console.log(path,"PASS disabled-provider message. Live OAuth pending.");
      }else{
        assert.equal(result.status(),200);
        await page.waitForURL(/^https:\/\/accounts\.google\.com\//);
        console.log(path,"PASS reached Google. Manual consent pending.");
      }
    }
    await page.goto(base+"/auth/login");
    await page.fill("#login-email","invalid-"+require("node:crypto").randomUUID()+"@example.invalid");
    await page.fill("#login-password",require("node:crypto").randomUUID());
    const rejected=page.waitForResponse(r=>r.request().method()==="POST" && r.url().includes("/auth/v1/token"));
    await page.locator('form button[type="submit"]').click();
    assert.equal((await (await rejected).json()).code,"invalid_credentials");
    console.log("PASS invalid credentials rejected");
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e.name,e.message.split("\n")[0]);process.exitCode=1; });

