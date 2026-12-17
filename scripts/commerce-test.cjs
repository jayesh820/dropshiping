// Isolated PostgreSQL integration tests. Never load the store's environment files.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const id = crypto.randomUUID();
assert.equal(
  process.env.DATABASE_URL,
  "postgresql://postgres@127.0.0.1:55437/postgres",
);
Object.assign(process.env, {
  CJ_ENABLED: "true",
  CJ_API_KEY: id,
  CJ_ORIGIN: "CN",
  CJ_USD_INR: "85",
  NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_" + id,
  RAZORPAY_KEY_SECRET: id,
  RAZORPAY_WEBHOOK_SECRET: id,
  RESEND_API_KEY: "",
});
const { prisma: db } = require("../src/lib/prisma");
const { syncProduct, retail } = require("../src/lib/cj/catalog");
const {
  prepareCheckout,
  processOrder,
  pollOrders,
} = require("../src/lib/cj/orders");
const { confirmRazorpayOrder } = require("../src/lib/payments/confirm");
const { recordExternalRefund } = require("../src/lib/payments/refund");
const {
  verifyPaymentSignature,
  verifyWebhookSignature,
} = require("../src/lib/razorpay");
const { safeTracking, validAddress } = require("../src/lib/checkout");
const { getDashboardStats } = require("../src/lib/db/admin");
const { NextRequest } = require("next/server");
let actor = {
  id,
  email: id + "@example.invalid",
  user_metadata: { full_name: "Test" },
  email_confirmed_at: new Date().toISOString(),
};
let method="password";
const authPath = require.resolve("../src/lib/supabase/server");
require(authPath);
require.cache[authPath].exports = {
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: actor } }),
      getClaims:async()=>({data:{claims:{sub:actor.id,amr:[{method}]}}}) },
  }),
};
require.cache[require.resolve("next/navigation")] = {
  loaded: true,
  exports: {
    redirect: () => {
      throw new Error("Unexpected redirect");
    },
  },
};
const addressRoute = require("../src/app/api/account/addresses/route");
const adminRoute = require("../src/app/api/admin/dashboard/route");
const paymentRoute = require("../src/app/api/payments/create-order/route");
const codRoute = require("../src/app/api/orders/route");
const gateway = require("../src/lib/razorpay").getRazorpay();
gateway.orders.create = async () => ({ id: "order_" + id });
const request = (data) =>
  new NextRequest("http://localhost:3001/api", {
    method: "POST",
    body: JSON.stringify(data),
  });
const address = {
  fullName: "Sample",
  phone: "9876543210",
  line1: "Test",
  city: "Mumbai",
  state: "Maharashtra",
  pincode: "400001",
};
let creates = 0,
  refreshes = 0,
  auths = 0,
  expired = true,
  status = "CREATED",
  fail = true,
  deleted = 0,
  stock = 8;
global.fetch = async (url, opts) => {
  const path = new URL(url).pathname;
  assert.equal(new URL(url).host, "developers.cjdropshipping.com");
  const ok = (data) => Response.json({ code: 200, result: true, data });
  if (path.includes("/authentication/")) {
    if (path.endsWith("refreshAccessToken")) refreshes++;
    else auths++;
    return ok({
      accessToken: crypto.randomUUID(),
      refreshToken: id,
      accessTokenExpiryDate: "2099-01-01",
      refreshTokenExpiryDate: "2099-01-02",
    });
  }
  assert(opts.headers["CJ-Access-Token"]);
  if (expired) {
    expired = false;
    return Response.json({ code: 1600001, result: false });
  }
  if (path.endsWith("/product/query"))
    return ok({
      pid: id,
      productNameEn: "Test item",
      description: "<b>Sample</b>",
      status: "3",
      categoryName: "Test",
      productImageSet: ["https://cf.cjdropshipping.com/test.jpg"],
      variants: [
        {
          vid: id,
          variantSku: id,
          variantKey: "Green-L",
          variantSellPrice: 10,
        },
      ],
    });
  if (path.endsWith("getInventoryByPid"))
    return ok({
      variantInventories: [
        { vid: id, inventory: [{ countryCode: "CN", totalInventory: stock }] },
      ],
    });
  if (path.endsWith("freightCalculate"))
    return ok([
      { logisticName: "Test carrier", logisticPrice: 3, logisticAging: "8-15" },
    ]);
  if (path.endsWith("createOrderV2")) {
    const body = JSON.parse(opts.body);
    assert.equal(body.payType, 3);
    assert.deepEqual(body.products, [{ vid: id, quantity: 2 }]);
    creates++;
    if (fail) {
      fail = false;
      throw new Error("simulated timeout");
    }
    return ok({ orderId: id });
  }
  if (path.endsWith("getOrderDetail"))
    return ok({
      orderId: new URL(url).searchParams.get("orderId"),
      orderStatus: status,
      trackNumber: "TRACK",
      trackingUrl: "https://example.invalid/track",
    });
  if (path.endsWith("deleteOrder")) {
    assert.equal(opts.method, "DELETE");
    deleted++;
    return ok(id);
  }
  throw new Error("Unexpected call " + path);
};
async function test() {
  assert.equal(retail(10, 85, 15), 100000);
  assert.throws(() => retail(10, 85, 100));
  assert.equal(safeTracking("javascript:alert(1)"), null);
  assert(validAddress(address));
  assert(!validAddress({ ...address, pincode: "abc" }));
  const sign = (s) => crypto.createHmac("sha256", id).update(s).digest("hex");
  assert(
    verifyPaymentSignature({
      razorpayOrderId: "o",
      razorpayPaymentId: "p",
      razorpaySignature: sign("o|p"),
    }),
  );
  assert(verifyWebhookSignature("valid", sign("valid")));
  assert(!verifyWebhookSignature("altered", sign("valid")));
  const { quoteCoupon } = require("../src/lib/coupons");
  const coupon = await db.coupon.create({
    data: {
      type: "FLAT",
      code: id.toUpperCase(),
      value: 1500,
      isCustomerSpecific: true,
    },
  });
  assert.equal(await quoteCoupon(id, 1000), null);
  const addressBody = {
    action: "save",
    address: { ...address, addressLine1: "Test", label: "Home" },
  };
  const inserted = await addressRoute.POST(request(addressBody));
  assert.equal(inserted.status, 200);
  const [saved] = await inserted.json();
  assert(saved.isDefault);
  const owner = actor;
  actor = { ...owner, id: id + "2", email: "2" + owner.email };
  assert.deepEqual(await (await addressRoute.GET()).json(), []);
  assert.equal(
    (await addressRoute.POST(request({ action: "delete", address: saved })))
      .status,
    409,
  );
  assert.equal((await adminRoute.GET()).status, 403);
  actor = owner;
  const admin = await db.user.update({
    where: { supabaseId: id },
    data: { role: "ADMIN" },
  });
  await db.couponAssignment.create({
    data: { couponId: coupon.id, userId: admin.id },
  });
  assert.equal((await quoteCoupon(id, 1000, admin.id)).discount, 1000);
  assert.equal((await adminRoute.GET()).status, 200);
  method="oauth";
  assert.equal((await adminRoute.GET()).status,403);
  method="recovery";
  assert.equal((await adminRoute.GET()).status,403);
  method="password";
  const {syncUserProfile}=require("../src/lib/auth");
  await assert.rejects(()=>syncUserProfile({...actor,id:crypto.randomUUID()}));
  const google={...actor,id:crypto.randomUUID(),email:"oauth-"+id+"@example.invalid",user_metadata:{role:"ADMIN"}};
  const firstProfile=await syncUserProfile(google);
  assert.equal(firstProfile.role,"CUSTOMER");
  assert.equal((await syncUserProfile(google)).id,firstProfile.id);
  console.log("PASS password-only admin access, customer identity linking and metadata isolation");
  console.log(
    "PASS address isolation, admin authorization, payment signatures",
  );
  const productId = await syncProduct(id, 15);
  assert.equal(auths, 1);
  assert.equal(refreshes, 1);
  const variant = () =>
    db.productVariant.findUniqueOrThrow({ where: { sku: id } });
  const v = await variant();
  assert.equal(v.price, 100000);
  stock = 7;
  assert.equal(await syncProduct(id, 15), productId);
  assert.equal((await variant()).availableStock, 7);
  const items = [{ variantId: v.id, quantity: 2 }];
  await assert.rejects(() => prepareCheckout(items, address.pincode, true));
  await assert.rejects(() =>
    prepareCheckout([{ variantId: v.id, quantity: 8 }], address.pincode, false),
  );
  assert.equal(
    (await codRoute.POST(request({ items, address, paymentMethod: "cod" })))
      .status,
    409,
  );
  const checkoutId = crypto.randomUUID();
  const created = await paymentRoute.POST(
    request({ items, address, checkoutId }),
  );
  assert.equal(created.status, 200);
  const { orderId, amount, razorpayOrderId } = await created.json();
  assert.equal(
    (
      await (
        await paymentRoute.POST(request({ items, address, checkoutId }))
      ).json()
    ).orderId,
    orderId,
  );
  const { canAllocate } = require("../src/lib/orders/checkout");
  assert.equal(
    await db.$transaction((tx) =>
      canAllocate(tx, [{ variantId: v.id, quantity: 6 }], null, admin.id),
    ),
    false,
  );
  const job = () => db.cjFulfillment.findUniqueOrThrow({ where: { orderId } });
  await processOrder(orderId, true);
  assert.equal(creates, 0);
  const capture = {
    amount,
    razorpayOrderId,
    razorpayPaymentId: id,
    source: "webhook",
  };
  assert.equal(
    (await confirmRazorpayOrder({ ...capture, amount: 1 })).status,
    "mismatch",
  );
  const before = await getDashboardStats();
  const results = await Promise.all([
    confirmRazorpayOrder(capture),
    confirmRazorpayOrder({ ...capture, source: "browser" }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [
    "already_processed",
    "confirmed",
  ]);
  assert.equal((await variant()).availableStock, 5);
  assert.equal(
    (await getDashboardStats()).totalRevenue,
    before.totalRevenue + amount,
  );
  console.log(
    "PASS CJ auth refresh, catalog, checkout, unpaid block, concurrent capture, net revenue",
  );
  await Promise.all([processOrder(orderId), processOrder(orderId)]);
  assert.equal(creates, 1);
  assert.equal((await job()).state, "RETRY");
  await processOrder(orderId, true);
  assert.equal((await job()).remoteId, id);
  status = "SHIPPED";
  await processOrder(orderId, true);
  const order = () => db.order.findUniqueOrThrow({ where: { id: orderId } });
  assert.equal((await order()).trackingNumber, "TRACK");
  assert.equal((await order()).status, "SHIPPED");
  status = "DELIVERED";
  await processOrder(orderId, true);
  assert.equal((await order()).status, "DELIVERED");
  assert.equal(creates, 2);
  const { refundOrder } = require("../src/lib/payments/refund");
  gateway.payments.refund = async () => ({
    id,
    payment_id: id,
    status: "pending",
    amount: 500,
  });
  const pending = await refundOrder({ orderId, amount: 500 });
  assert(pending.ok && pending.pending);
  assert.equal((await order()).refundedAmount, 0);
  assert.equal((await refundOrder({ orderId, amount: 500 })).ok, false);
  const webhook = require("../src/app/api/webhooks/razorpay/route");
  const raw = JSON.stringify({
    event: "refund.processed",
    payload: { refund: { entity: { payment_id: id, id, amount: 500 } } },
  });
  const response = await webhook.POST(
    new NextRequest("http://localhost:3001/api/webhooks/razorpay", {
      method: "POST",
      headers: { "x-razorpay-signature": sign(raw) },
      body: raw,
    }),
  );
  assert.equal(response.status, 200);
  const refund = {
    razorpayOrderId,
    razorpayPaymentId: id,
    refundId: id,
    amount: 500,
  };
  await Promise.all([
    recordExternalRefund(refund),
    recordExternalRefund(refund),
  ]);
  assert.equal((await order()).refundedAmount, 500);
  await recordExternalRefund({
    ...refund,
    refundId: id + "b",
    amount: amount - 500,
  });
  await pollOrders();
  assert.equal((await job()).state, "REVIEW");
  assert.equal(deleted, 0);
  assert.equal((await order()).status, "REFUNDED");
  assert.equal((await variant()).availableStock, 7);
  const cancelled = await db.order.create({
    data: {
      orderNumber: "cancel" + id,
      status: "CANCELLED",
      paymentStatus: "CAPTURED",
      shippingName: "Test",
      shippingPhone: address.phone,
      shippingAddress: "Test",
      shippingCity: "Mumbai",
      shippingState: "Maharashtra",
      shippingPincode: address.pincode,
      subtotal: 100,
      totalAmount: 100,
      fulfillment: {
        create: {
          remoteId: id + "-cancel",
          state: "TRACKING",
          origin: "CN",
          carrier: "Test",
          lines: [],
        },
      },
    },
  });
  status = "CREATED";
  await processOrder(cancelled.id, true);
  assert.equal(deleted, 1);
  assert.equal(
    (
      await db.cjFulfillment.findUniqueOrThrow({
        where: { orderId: cancelled.id },
      })
    ).state,
    "CANCELLED",
  );
  const productRoute = require("../src/app/api/admin/products/route");
  const local = await productRoute.POST(
    request({
      name: "Test",
      slug: "local-" + id,
      variants: [{ price: "100", stock: "4", sku: id + "-local" }],
      isPublished: true,
    }),
  );
  assert.equal(local.status, 201);
  const localVariant = await db.productVariant.findFirstOrThrow({
    where: { productId: (await local.json()).product.id },
  });
  const payload = {
    items: [{ variantId: localVariant.id, quantity: 1 }],
    address,
    paymentMethod: "cod",
    checkoutId: crypto.randomUUID(),
  };
  const first = await codRoute.POST(request(payload));
  assert.equal(first.status, 201);
  assert.equal(
    (await first.json()).orderId,
    (await (await codRoute.POST(request(payload))).json()).orderId,
  );
  assert.equal(
    (
      await db.productVariant.findUniqueOrThrow({
        where: { id: localVariant.id },
      })
    ).availableStock,
    3,
  );
  console.log(
    "PASS admin product creation, COD replay, coupon assignment, pending hold, signed refund webhook",
  );
  console.log(
    "PASS timeout retry, submission lock, tracking, delivered, refund replay, cancellation review",
  );
}
test()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
