"use client";

// ============================================
// Checkout Page
// ============================================
// Multi-step checkout: Address → Review → Payment
//
// ============================================

import { useState, useEffect } from "react";
import { addressesRequest,checkoutAddress } from "@/lib/addresses";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import { useCart } from "@/lib/cart/CartContext";
import { formatPrice, variantLabel } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

// ── Types ──

interface Address {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

type CheckoutStep = "address" | "review" | "payment";

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Delhi", "Jammu & Kashmir", "Ladakh",
];

// Fallbacks only — the real values come from /api/settings/store so the
// displayed total always matches what the server actually charges.
const FALLBACK_FREE_SHIPPING = 99900; // ₹999 in paise
const FALLBACK_SHIPPING_COST = 4900; // ₹49 in paise

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, clearCart, isHydrated } = useCart();
  const [step, setStep] = useState<CheckoutStep>("address");
  const [attempt,setAttempt]=useState("");
  const [placing, setPlacing] = useState(false);
  const [orderCompleted, setOrderCompleted] = useState(false);

  // Address state
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [addressForm, setAddressForm] = useState<Omit<Address, "id">>({
    fullName: "", phone: "", line1: "", line2: "",
    city: "", state: "", pincode: "",
  });

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState("");

  useEffect(()=>{
    const code=new URLSearchParams(window.location.search).get("coupon");
    if(!code||!subtotal)return;
    const controller=new AbortController();
    fetch("/api/coupons/validate",{signal:controller.signal,method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,subtotal})})
      .then(r=>r.json()).then(data=>{
        if(data.error)setCouponError(data.error);
        else setAppliedCoupon({code:data.code,discount:data.discount});
      }).catch(()=>{if(!controller.signal.aborted)setCouponError("Could not apply coupon.");});
    return ()=>controller.abort();
  },[subtotal]);

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState<"razorpay" | "cod">("razorpay");

  // Which payment methods the store currently offers (admin-configurable).
  const [supplier,setSupplier]=useState<"checking"|"local"|"online"|"mixed"|"error">("checking");
  const cartIds=JSON.stringify(items.map(i=>i.variantId));
  useEffect(()=>{
    if(!isHydrated || cartIds==="[]")return;
    const controller=new AbortController();
    fetch("/api/cart/validate",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({variantIds:JSON.parse(cartIds)}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])})
      .then(r=>r.json()).then(data=>{
        if(!data.valid?.length || data.removed.length) return setSupplier("error");
        const count=data.valid.filter((v:{onlineOnly:boolean})=>v.onlineOnly).length;
        setSupplier(!count?"local":count===data.valid.length?"online":"mixed");
        if(count)setPaymentMethod("razorpay");
      }).catch(()=>{if(!controller.signal.aborted)setSupplier("error");});
    return ()=>controller.abort();
  },[isHydrated,cartIds]);
  const [methods, setMethods] = useState({ cod: false, online: false });
  const [shippingRules, setShippingRules] = useState({
    freeThreshold: FALLBACK_FREE_SHIPPING,
    cost: FALLBACK_SHIPPING_COST,
  });

  useEffect(() => {
    fetch("/api/settings/store")
      .then((r) => r.json())
      .then((s) => {
        setMethods({ cod: !!s.codEnabled, online: !!s.onlinePaymentEnabled });
        setShippingRules({
          freeThreshold: Number(s.freeShippingThreshold ?? FALLBACK_FREE_SHIPPING),
          cost: Number(s.shippingCost ?? FALLBACK_SHIPPING_COST),
        });
        // If online is off, COD is the only option — select it up front.
        if (!s.onlinePaymentEnabled && s.codEnabled) setPaymentMethod("cod");
      })
      .catch(() => {});
  }, []);

  const [addressError,setAddressError] = useState("");
  useEffect(()=>{
    addressesRequest().then(rows=>{
      setSavedAddresses(rows.map(checkoutAddress));
      setSelectedAddressId(rows[0]?.id??"");
    }).catch(()=>setAddressError("Unable to load saved addresses. Please sign in again."));
  },[]);

  // Redirect to cart if empty (but not after a successful order)
  useEffect(() => {
    if (isHydrated && items.length === 0 && !orderCompleted) {
      router.replace("/cart");
    }
  }, [isHydrated, items.length, router, orderCompleted]);

  // ── Calculations ──
  const shipping = subtotal >= shippingRules.freeThreshold ? 0 : shippingRules.cost;
  const discount = appliedCoupon?.discount || 0;
  const total = subtotal + shipping - discount;

  // ── Address actions ──
  const saveNewAddress = async () => {
    try {
      const rows = await addressesRequest("save",{...addressForm,label:"Home",addressLine1:addressForm.line1,addressLine2:addressForm.line2});
      setSavedAddresses(rows.map(checkoutAddress));
      setSelectedAddressId((rows.find(r=>!savedAddresses.some(a=>a.id===r.id))??rows[0]).id);
      setShowNewAddress(false);
      setAddressError("");
      setAddressForm({ fullName:"",phone:"",line1:"",line2:"",city:"",state:"",pincode:"" });
    } catch { setAddressError("Check the address, mobile number and six-digit PIN code and try again."); }
  };

  const selectedAddress = savedAddresses.find((a) => a.id === selectedAddressId);

  // ── Coupon ──
  const applyCoupon = async () => {
    setCouponError("");
    const code = couponCode.trim().toUpperCase();
    if (!code) return;

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();

      if (!res.ok) {
        setCouponError(data.error || "Invalid coupon code");
        return;
      }

      setAppliedCoupon({ code: data.code, discount: data.discount });
    } catch {
      setCouponError("Failed to validate coupon");
    }
  };

  // ── Load Razorpay checkout script ──
  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (document.getElementById("razorpay-checkout-js")) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.id = "razorpay-checkout-js";
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      const timeout=window.setTimeout(()=>{script.remove();resolve(false);},15000);
      script.onload = () => {window.clearTimeout(timeout);resolve(true);};
      script.onerror = () => {
        window.clearTimeout(timeout);
        script.remove();
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  // ── Place order ──
  const placeOrder = async () => {
    if (!selectedAddress || placing) return;
    setPlacing(true);

    const checkoutId=attempt||crypto.randomUUID();
    setAttempt(checkoutId);
    const cartPayload = {
      checkoutId,
      expectedTotal:total,
      items: items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
      address: selectedAddress,
      couponCode: appliedCoupon?.code || null,
    };

    // ═══════════ COD PATH ═══════════
    if (paymentMethod === "cod") {
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...cartPayload,
            paymentMethod: "cod",
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          alert(data.error || "Failed to place order");
          setPlacing(false);
          return;
        }

        setOrderCompleted(true);
        clearCart();
        router.push(`/checkout/success?orderId=${data.orderId}`);
      } catch {
        alert("Something went wrong. Please try again.");
        setPlacing(false);
      }
      return;
    }

    // ═══════════ RAZORPAY PATH ═══════════
    try {
      // 1. Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        alert("Payment gateway failed to load. Please try again or use COD.");
        setPlacing(false);
        return;
      }

      // 2. Create Razorpay order via our API
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cartPayload),
      });

      const orderData = await res.json();
      if (!res.ok) {
        alert(orderData.error || "Failed to initiate payment");
        setPlacing(false);
        return;
      }

      // 3. Open Razorpay checkout popup
      const options = {
        key: orderData.razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: `${BRAND.name}`,
        description: `Order ${orderData.orderNumber}`,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.customerName,
          email: orderData.customerEmail,
          contact: orderData.customerPhone,
        },
        theme: {
          color: "#D6FF3F", // brand volt accent (cosmetic only)
          backdrop_color: "rgba(10,10,10,0.9)",
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          // 4. Verify payment on server
          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                orderId: orderData.orderId,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setOrderCompleted(true);
              clearCart();
              router.push(`/checkout/success?orderId=${verifyData.orderId}`);
            } else {
              alert(verifyData.error || "Payment verification failed. Contact support.");
              setPlacing(false);
            }
          } catch {
            alert("Payment verification failed. Please contact support.");
            setPlacing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPlacing(false);
          },
          confirm_close: true,
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", (response: { error: { description: string } }) => {
        alert(`Payment failed: ${response.error.description}`);
        setPlacing(false);
      });
      rzp.open();
    } catch {
      alert("Something went wrong with payment. Please try again.");
      setPlacing(false);
    }
  };

  if(!isHydrated) return <p className="p-8 text-center" role="status">Loading checkout…</p>;
  if (items.length === 0 && !orderCompleted) {
    return null; // Will redirect to cart
  }

  // Show processing state after payment completes
  if (orderCompleted) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-volt border-t-transparent" />
        <p className="text-xs uppercase tracking-[0.25em] text-muted">
          Processing your order...
        </p>
      </div>
    );
  }

  const steps: { key: CheckoutStep; label: string; number: number }[] = [
    { key: "address", label: "Address", number: 1 },
    { key: "review", label: "Review", number: 2 },
    { key: "payment", label: "Payment", number: 3 },
  ];

  const currentStepIndex = steps.findIndex((x) => x.key === step);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-14">
      {/* Header */}
      <div className="mb-10">
        <Link
          href="/cart"
          className="text-[11px] font-bold uppercase tracking-[0.15em] text-faint transition-colors hover:text-volt"
        >
          ← Back to Cart
        </Link>
        <h1 className="mt-2 font-display text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-none tracking-tight text-paper">
          Checkout
        </h1>
      </div>

      {/* Step indicator */}
      <ol className="mb-12 flex flex-wrap items-center gap-2">
        {steps.map((s, i) => {
          const isDone = currentStepIndex > i;
          const isActive = step === s.key;
          return (
            <li key={s.key} className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (s.key === "address") setStep("address");
                  if (s.key === "review" && selectedAddress) setStep("review");
                }}
                className={`flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                  isActive
                    ? "border border-volt bg-volt text-bg"
                    : isDone
                      ? "border-volt/50 bg-volt-dim text-volt"
                      : "border-line-strong text-faint"
                }`}
              >
                <span aria-hidden="true">{s.number}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-px w-6 sm:w-10 ${
                    currentStepIndex > i ? "bg-volt/50" : "bg-line-strong"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* ═══════════ LEFT: Step Content ═══════════ */}
        <div className="space-y-6 lg:col-span-2">

          {/* ── STEP 1: Address ── */}
          {step === "address" && (
            <>
              <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
                Delivery Address
              </h2>

              {/* Saved addresses */}
              {savedAddresses.length > 0 && (
                <div className="space-y-3">
                  {savedAddresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                        selectedAddressId === addr.id
                          ? "border-volt bg-volt-dim"
                          : "border-line bg-surface hover:border-line-strong"
                      }`}
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-volt"
                      />
                      <div>
                        <p className="text-sm font-bold text-paper">{addr.fullName}</p>
                        <p className="mt-1 text-xs text-muted">
                          {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}
                        </p>
                        <p className="text-xs text-muted">
                          {addr.city}, {addr.state} — {addr.pincode}
                        </p>
                        <p className="mt-1 text-[11px] uppercase tracking-wider text-faint">
                          {addr.phone}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Add new address */}
              {addressError && <p role="alert">{addressError}</p>}
              {!showNewAddress ? (
                <button
                  onClick={() => setShowNewAddress(true)}
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="square" d="M12 4v16m8-8H4" />
                  </svg>
                  Add New Address
                </button>
              ) : (
                <div className="space-y-4 border border-line bg-surface p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
                    New Address
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input value={addressForm.fullName} onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })} placeholder="Full Name *" className="admin-input" />
                    <input value={addressForm.phone} onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })} placeholder="Phone Number *" type="tel" className="admin-input" />
                  </div>
                  <input value={addressForm.line1} onChange={(e) => setAddressForm({ ...addressForm, line1: e.target.value })} placeholder="Address Line 1 *" className="admin-input" />
                  <input value={addressForm.line2} onChange={(e) => setAddressForm({ ...addressForm, line2: e.target.value })} placeholder="Address Line 2 (optional)" className="admin-input" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} placeholder="City *" className="admin-input" />
                    <select value={addressForm.state} onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })} className="admin-input">
                      <option value="">State *</option>
                      {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input value={addressForm.pincode} onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })} placeholder="Pincode *" inputMode="numeric" autoComplete="postal-code" className="admin-input" />
                  </div>
                  <div className="flex gap-2">
                    <Button size="md" onClick={saveNewAddress}>Save Address</Button>
                    <Button variant="secondary" size="md" onClick={() => setShowNewAddress(false)}>Cancel</Button>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-4">
                <Button
                  size="lg"
                  onClick={() => selectedAddress && setStep("review")}
                  disabled={!selectedAddress}
                >
                  Continue to Review →
                </Button>
              </div>
            </>
          )}

          {/* ── STEP 2: Review ── */}
          {step === "review" && (
            <>
              <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
                Review Your Order
              </h2>

              {/* Delivery info */}
              {selectedAddress && (
                <div className="border border-line bg-surface p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
                      Delivering To
                    </p>
                    <button
                      onClick={() => setStep("address")}
                      className="text-[10px] font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
                    >
                      Change
                    </button>
                  </div>
                  <p className="text-sm font-bold text-paper">{selectedAddress.fullName}</p>
                  <p className="mt-1 text-xs text-muted">
                    {selectedAddress.line1}{selectedAddress.line2 ? `, ${selectedAddress.line2}` : ""}
                  </p>
                  <p className="text-xs text-muted">
                    {selectedAddress.city}, {selectedAddress.state} — {selectedAddress.pincode}
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-wider text-faint">
                    {selectedAddress.phone}
                  </p>
                </div>
              )}

              {/* Items */}
              <div className="divide-y divide-line border border-line bg-surface">
                {items.map((item) => (
                  <div key={item.variantId} className="flex items-center gap-4 p-4">
                    <div className="relative h-16 w-14 shrink-0 overflow-hidden border border-line bg-bg">
                      <Image src={item.image} alt="" fill sizes="56px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-semibold text-paper">{item.productName}</p>
                      <p className="mt-0.5 text-[11px] uppercase tracking-wider text-faint">
                        {[variantLabel(item), `Qty: ${item.quantity}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-paper">{formatPrice(item.price * item.quantity)}</p>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div className="border border-line bg-surface p-4">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">
                  Coupon Code
                </p>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold uppercase text-volt">{appliedCoupon.code}</span>
                      <span className="text-xs font-semibold text-volt">-{formatPrice(appliedCoupon.discount)}</span>
                    </div>
                    <button
                      onClick={() => setAppliedCoupon(null)}
                      className="text-[11px] uppercase tracking-wider text-faint transition-colors hover:text-danger"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={couponCode}
                      onChange={(e) => { setCouponCode(e.target.value); setCouponError(""); }}
                      placeholder="Enter coupon code"
                      aria-label="Coupon code"
                      className="admin-input min-w-0 flex-1 font-mono uppercase"
                    />
                    <Button size="md" variant="secondary" onClick={applyCoupon} disabled={!couponCode.trim()}>
                      Apply
                    </Button>
                  </div>
                )}
                {couponError && (
                  <p className="mt-2 text-xs text-danger" role="alert">
                    {couponError}
                  </p>
                )}
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="secondary" size="md" onClick={() => setStep("address")}>← Address</Button>
                <Button size="lg" onClick={() => setStep("payment")}>Continue to Payment →</Button>
              </div>
            </>
          )}

          {/* ── STEP 3: Payment ── */}
          {step === "payment" && (
            <>
              <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
                Payment Method
              </h2>

              <div className="space-y-3">
                {methods.online && (
                <label
                  className={`flex cursor-pointer items-center gap-4 border p-4 transition-colors ${
                    paymentMethod === "razorpay"
                      ? "border-volt bg-volt-dim"
                      : "border-line bg-surface hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "razorpay"}
                    onChange={() => setPaymentMethod("razorpay")}
                    className="h-4 w-4 shrink-0 accent-volt"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-paper">Pay Online</p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wider text-muted">
                      UPI · Cards · NetBanking · Wallets
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {["UPI", "VISA", "MC"].map((b) => (
                      <span
                        key={b}
                        className="border border-line px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-muted"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </label>
                )}

                {methods.cod && supplier==="local" && (
                <label
                  className={`flex cursor-pointer items-center gap-4 border p-4 transition-colors ${
                    paymentMethod === "cod"
                      ? "border-volt bg-volt-dim"
                      : "border-line bg-surface hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="h-4 w-4 shrink-0 accent-volt"
                  />
                  <div>
                    <p className="text-sm font-bold text-paper">Cash on Delivery</p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wider text-muted">
                      Pay when your order arrives
                    </p>
                  </div>
                </label>
                )}
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="secondary" size="md" onClick={() => setStep("review")}>← Review</Button>
                {supplier==="checking" && <p role="status">Checking availability…</p>}
                {supplier==="error" && <p role="alert">Review your cart and reload checkout.</p>}
                {supplier==="mixed" && <p role="alert">Please order imported items separately from local products.</p>}
                {supplier==="online" && <p role="status">Imported items require online payment.</p>}
                {(!methods.cod || supplier==="online") && !methods.online && <p role="status">Payment is unavailable. Please contact support.</p>}
                <Button size="lg" onClick={placeOrder} loading={placing} disabled={supplier==="checking" || supplier==="mixed" || supplier==="error" || (paymentMethod === "cod" ? !methods.cod || supplier!=="local" : !methods.online)}>
                  {paymentMethod === "cod" ? "Place Order (COD)" : "Pay & Place Order"}
                </Button>
              </div>
            </>
          )}
        </div>

        {/* ═══════════ RIGHT: Order Summary ═══════════ */}
        <div className="h-fit lg:sticky lg:top-24">
          <aside className="border border-line bg-surface p-5">
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-paper">
              Order Summary
            </h3>

            {/* Items mini list */}
            <div className="mb-4 space-y-2">
              {items.map((item) => (
                <div key={item.variantId} className="flex justify-between text-xs">
                  <span className="line-clamp-1 min-w-0 flex-1 pr-2 text-muted">
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="shrink-0 font-semibold text-paper">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="text-paper">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Shipping</span>
                {shipping === 0 ? (
                  <span className="font-bold uppercase tracking-wider text-volt">Free</span>
                ) : (
                  <span className="text-paper">{formatPrice(shipping)}</span>
                )}
              </div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Discount</span>
                  <span className="font-semibold text-volt">
                    -{formatPrice(discount)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
                  Total
                </span>
                <span className="font-display text-xl tracking-wide text-paper">
                  {formatPrice(total)}
                </span>
              </div>
            </div>

            {shipping > 0 && (
              <p className="mt-3 text-center text-[11px] text-faint">
                Add {formatPrice(shippingRules.freeThreshold - subtotal)} more for
                free shipping
              </p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
