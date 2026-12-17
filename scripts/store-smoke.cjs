const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3001";
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    const errors = [];
    const page = await browser.newPage();
    let documents = 0;
    page.on("request", (r) => {
      if (r.resourceType() === "document") documents++;
    });
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 130)));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("400 (Bad Request)"))
        errors.push(m.text().slice(0, 140));
    });
    page.on("response", (r) => {
      if (
        r.status() >= 400 &&
        !(r.status() === 400 && r.url().endsWith("/api/coupons/validate"))
      )
        errors.push([r.status(), new URL(r.url()).pathname]);
    });
    async function visit(path) {
      const r = await page.goto(base + path, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      assert.equal(r.status(), 200, path);
      await page.waitForTimeout(450);
      console.log(path, new URL(page.url()).pathname, await page.title());
    }
    await visit("/");
    const doc = documents;
    await page.waitForTimeout(3500);
    console.log("additional documents", documents - doc);
    const products = await page
      .locator("a[href^='/product/']")
      .evaluateAll((nodes) =>
        Array.from(new Set(nodes.map((n) => n.getAttribute("href")))),
      );
    assert(products.length);
    const cat = await page
      .locator("a[href^='/categories/']")
      .first()
      .getAttribute("href", { timeout: 4000 })
      .catch(() => null);
    await visit("/shop");
    const catalog = page.locator("a[href^='/product/']");
    const count = await catalog.count();
    assert(count > 0);
    const earrings = page.getByRole("button", { name: /earrings/i }).first();
    if (await earrings.isVisible()) {
      await earrings.click();
      await page.waitForTimeout(650);
      assert((await catalog.count()) < count);
      await page
        .getByRole("button", { name: "All Categories" })
        .first()
        .click();
    }
    console.log("catalog links", count);
    for (const url of products) {
      await visit(url);
      const button = page.getByRole("button", { name: /add to cart/i }).first();
      if ((await button.isVisible()) && (await button.isEnabled())) {
        await button.click();
        await page.waitForTimeout(800);
        break;
      }
    }
    await visit("/cart");
    assert.match(await page.locator("main").innerText(), /1 item/i);
    await page.getByLabel("Coupon code").fill("INVALID-TEST-CODE");
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await page.getByText(/Coupon unavailable/).waitFor({ timeout: 10000 });
    for (const path of [
      "/categories",
      cat,
      "/search?q=ring",
      "/about",
      "/shipping",
      "/returns",
      "/terms",
      "/privacy",
      "/contact",
      "/auth/signup",
      "/auth/forgot-password",
      "/account",
      "/checkout",
      "/admin",
      "/admin/cj",
      "/admin/team",
    ].filter(Boolean))
      await visit(path);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/", "/shop", products[0], "/cart", "/auth/login"]) {
      await visit(path);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
      )
        errors.push("overflow " + path);
    }
    for (const path of [
      "/api/admin/dashboard",
      "/api/admin/products",
      "/api/orders/my",
      "/api/cron/cj",
      "/api/account/addresses",
      "/api/settings/store",
    ]) {
      const r = await page.request.get(base + path);
      console.log(path, r.status());
      assert.equal(
        r.status(),
        path === "/api/admin/products"
          ? 403
          : path === "/api/settings/store" || path === "/api/orders/my"
            ? 200
            : 401,
      );
    }
    const rejected = await page.request.post(base + "/api/cart/validate", {
      headers: { Origin: "https://example.invalid" },
      data: { variantIds: [] },
    });
    assert.equal(rejected.status(), 403);
    console.log("errors", errors.slice(0, 12));
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
