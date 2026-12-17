"use client";

import Image from "next/image";

// ============================================
// Admin: Order Detail
// ============================================
// Fetches real order data from /api/admin/orders/[id].
// Supports status updates, tracking, and admin notes.
// ============================================

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { generateInvoice } from "@/lib/invoice";

interface OrderItem {
  name: string;
  variant: string;
  sku: string;
  quantity: number;
  price: number;
  total: number;
  image: string | null;
}

interface OrderData {
  id: string;
  orderNumber: string;
  date: string;
  customer: { name: string; email: string; phone: string };
  shippingAddress: {
    fullAddress: string;
    name: string;
    city: string;
    state: string;
    pincode: string;
  };
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  coupon: string | null;
  payment: {
    method: string;
    status: string;
    razorpayOrderId: string | null;
    razorpayPaymentId: string | null;
  };
  status: string;
  courierName: string;
  fulfillment?:{remoteId:string|null;state:string;remoteStatus:string|null;error:string|null};
  history?:{action:string;createdAt:string}[];
  refundedAmount: number;
  refundedAt: string | null;
  refundReason: string;
  trackingNumber: string;
  trackingUrl: string;
  adminNotes: string;
}

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

const statusColors: Record<string, string> = {
  PENDING: "text-volt bg-volt-dim",
  CONFIRMED: "text-paper bg-surface-2",
  PROCESSING: "text-paper bg-surface-2",
  SHIPPED: "text-volt bg-volt-dim",
  DELIVERED: "text-volt bg-volt-dim",
  CANCELLED: "text-danger bg-danger/10",
  REFUNDED: "text-danger bg-danger/10",
};

const paymentStatusColors: Record<string, string> = {
  CAPTURED: "text-volt",
  PENDING: "text-volt",
  FAILED: "text-danger",
  AUTHORIZED: "text-paper",
  REFUNDED: "text-danger",
};

function formatPrice(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OrderDetailPage() {
  const params = useParams();
  const orderId = params.id as string;

  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [courierInput, setCourierInput] = useState("");
  const [trackingInput, setTrackingInput] = useState("");
  const [trackingUrlInput, setTrackingUrlInput] = useState("");
  const [trackingSaved, setTrackingSaved] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [refundMsg, setRefundMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Fetch order
  useEffect(() => {
    fetch(`/api/admin/orders/${orderId}`)
      .then((res) => {
        if (!res.ok) throw new Error(res.status === 404 ? "Order not found" : "Failed to load order");
        return res.json();
      })
      .then((data) => {
        setOrder(data);
        setCourierInput(data.courierName || "");
        setTrackingInput(data.trackingNumber || "");
        setTrackingUrlInput(data.trackingUrl || "");
        setNoteInput(data.adminNotes || "");
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [orderId]);

  // Update status
  const updateStatus = async (status: string) => {
    if (!order) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if(!res.ok) { window.alert((await res.json()).error||"Order changes could not be saved."); } else {
        setOrder({ ...order, status });
      }
    } catch { window.alert("Could not update order. Check the connection."); }
    setSaving(false);
  };

  // Save tracking
  const saveTracking = async () => {
    if (!order) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courierName: courierInput,
          trackingNumber: trackingInput,
          trackingUrl: trackingUrlInput,
        }),
      });
      if(res.ok){
        setOrder({
          ...order,
          courierName: courierInput,
          trackingNumber: trackingInput,
          trackingUrl: trackingUrlInput,
        });
        setTrackingSaved(true);
        setTimeout(() => setTrackingSaved(false), 2500);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Could not save tracking details. Please try again.");
      }
    } catch {
      alert("Network error. Check your connection and try again.");
    }
    setSaving(false);
  };

  // Refund — full refund of whatever remains. Partial refunds are entered as
  // an amount; the double-refund guard lives server-side in lib/payments/refund.
  const doRefund = async (amountPaise?: number) => {
    if (!order) return;
    const remaining = order.total - order.refundedAmount;
    const label = amountPaise
      ? `₹${(amountPaise / 100).toLocaleString("en-IN")}`
      : `₹${(remaining / 100).toLocaleString("en-IN")}`;

    if (
      !window.confirm(
        `Refund ${label} for order ${order.orderNumber}?

` +
          `The money goes back to the customer and cannot be undone from here.`
      )
    ) {
      return;
    }

    const reason = window.prompt("Reason for this refund (optional):") ?? "";

    setRefunding(true);
    setRefundMsg(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amountPaise, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRefundMsg({ kind: "err", text: data.error || "Refund failed." });
      } else {
        setRefundMsg({
          kind: "ok",
          text: data.pending?"Refund submitted. Awaiting gateway confirmation.":`Refunded ₹${(data.refundedAmount / 100).toLocaleString("en-IN")}.`,
        });
        // Re-read so status, stock and totals reflect the refund.
        const fresh = await fetch(`/api/admin/orders/${orderId}`).then((r) => r.json());
        setOrder(fresh);
      }
    } catch {
      setRefundMsg({ kind: "err", text: "Network error. Please try again." });
    }
    setRefunding(false);
  };

  // Save notes
  const saveNotes = async () => {
    if (!order) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNotes: noteInput }),
      });
      if(!res.ok) { window.alert((await res.json()).error||"Order changes could not be saved."); } else {
        setOrder({ ...order, adminNotes: noteInput });
      }
    } catch { window.alert("Could not update order. Check the connection."); }
    setSaving(false);
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Error state
  if (error || !order) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <h2 className="text-lg font-bold text-paper">Order Not Found</h2>
        <p className="text-sm text-muted">{error || "This order doesn't exist."}</p>
        <Link href="/admin/orders" className="text-xs text-volt hover:text-volt font-semibold">
          ← Back to Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/admin/orders" className="text-xs text-faint hover:text-volt transition-colors mb-1 inline-block">
            ← Back to Orders
          </Link>
          <h1 className="text-2xl font-bold text-paper font-mono">{order.orderNumber}</h1>
          <p className="text-sm text-faint">{formatDate(order.date)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="md" onClick={() => generateInvoice({
            orderId: order.orderNumber,
            date: formatDate(order.date),
            customerName: order.customer.name,
            customerEmail: order.customer.email,
            shippingAddress: {
              fullName: order.shippingAddress.name,
              line1: order.shippingAddress.fullAddress,
              city: order.shippingAddress.city,
              state: order.shippingAddress.state,
              pincode: order.shippingAddress.pincode,
              phone: order.customer.phone,
            },
            items: order.items.map((item) => ({ name: item.name, variant: item.variant, quantity: item.quantity, price: item.price })),
            subtotal: order.subtotal,
            shipping: order.shipping,
            discount: order.discount,
            total: order.total,
            paymentMethod: order.payment.method === "Razorpay" ? "razorpay" : "cod",
            paymentStatus: order.payment.status,
            coupon: order.coupon,
          })}>
            📄 Download Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ═══════════ LEFT COLUMN ═══════════ */}
        <div className="lg:col-span-2 space-y-4">
          {/* Items */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">Order Items</h2>
            <div className="space-y-3">
              {order.items.map((item, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="relative w-12 h-14 rounded-lg bg-surface-2 shrink-0 flex items-center justify-center overflow-hidden">
                    {item.image ? (
                      <Image src={item.image} alt={item.name} fill sizes="48px" className="object-cover" />
                    ) : (
                      <svg className="w-6 h-6 text-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-paper">{item.name}</p>
                    <p className="text-[10px] text-faint">{item.variant} · SKU: {item.sku}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-muted">×{item.quantity}</p>
                    <p className="text-xs font-semibold text-paper">{formatPrice(item.price)}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-4 pt-4 border-t border-line space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="text-paper">{formatPrice(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Shipping</span>
                <span className={order.shipping === 0 ? "text-volt" : "text-paper"}>
                  {order.shipping === 0 ? "Free" : formatPrice(order.shipping)}
                </span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Discount{order.coupon ? ` (${order.coupon})` : ""}</span>
                  <span className="text-volt">-{formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-line">
                <span className="font-bold text-paper">Total</span>
                <span className="font-bold text-paper">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Status Update */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-4">Update Status</h2>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => updateStatus(s)}
                  disabled={saving}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                    order.status === s
                      ? `${statusColors[s]} border-transparent`
                      : "text-faint border-line hover:border-line-strong hover:text-paper"
                  } disabled:opacity-50`}
                >
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Tracking — manual, no courier integration (see PROJECT_BRIEF.md) */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-1">Shipping &amp; Tracking</h2>
            <p className="mb-3 text-xs text-faint">
              Enter whatever the courier gave you. The customer sees this on
              their order page.
            </p>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
                    Courier
                  </label>
                  <input
                    type="text"
                    value={courierInput}
                    onChange={(e) => setCourierInput(e.target.value)}
                    placeholder="e.g. Delhivery, India Post"
                    className="admin-input w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
                    Tracking number
                  </label>
                  <input
                    type="text"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value)}
                    placeholder="e.g. 1234567890"
                    className="admin-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
                  Tracking link <span className="normal-case text-faint">(optional)</span>
                </label>
                <input
                  type="url"
                  value={trackingUrlInput}
                  onChange={(e) => setTrackingUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="admin-input w-full"
                />
              </div>

              <div className="flex items-center gap-3">
                <Button size="md" onClick={saveTracking} loading={saving}>
                  Save tracking
                </Button>
                {trackingSaved && (
                  <span className="text-xs text-volt">Saved — the customer can see this now.</span>
                )}
              </div>
            </div>
          </div>

          {order.fulfillment && <section className="rounded-lg border border-line bg-surface p-5">
            <Link href="/admin/cj" className="text-volt">CJ fulfillment →</Link>
            <p>{order.fulfillment.remoteId||"Awaiting submission"} · {order.fulfillment.state} · {order.fulfillment.remoteStatus}</p>
            {order.fulfillment.error && <p role="alert">{order.fulfillment.error}</p>}
          </section>}
          {!!order.history?.length && <details className="rounded-lg border border-line p-5">
            <summary>Order history</summary>
            {order.history.map((event,i)=><p key={i} className="text-sm">{new Date(event.createdAt).toLocaleString("en-IN")} · {event.action}</p>)}
          </details>}
          {/* Refunds */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-1">Refund</h2>

            {order.payment.status!=="CAPTURED" && order.payment.status!=="REFUNDED" ? <p>Only captured online payments can be refunded here.</p> : order.refundedAmount >= order.total ? (
              <>
                <p className="mb-2 text-xs text-faint">
                  Fully refunded
                  {order.refundedAt
                    ? ` on ${new Date(order.refundedAt).toLocaleDateString("en-IN", {
                        day: "numeric", month: "short", year: "numeric",
                      })}`
                    : ""}
                  . Stock has been returned.
                </p>
                {order.refundReason && (
                  <p className="text-xs text-muted">Reason: {order.refundReason}</p>
                )}
              </>
            ) : (
              <>
                <p className="mb-3 text-xs text-faint">
                  {order.refundedAmount > 0
                    ? `₹${(order.refundedAmount / 100).toLocaleString("en-IN")} already refunded · ₹${((order.total - order.refundedAmount) / 100).toLocaleString("en-IN")} remaining.`
                    : "Returns the money to the customer. A full refund also puts the stock back."}
                </p>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="md"
                    variant="danger"
                    loading={refunding}
                    onClick={() => doRefund()}
                  >
                    Refund {order.refundedAmount > 0 ? "remaining" : "full amount"}
                  </Button>
                  <Button
                    size="md"
                    variant="secondary"
                    disabled={refunding}
                    onClick={() => {
                      const input = window.prompt(
                        `Partial refund amount in ₹ (max ₹${((order.total - order.refundedAmount) / 100).toLocaleString("en-IN")}):`
                      );
                      if (!input) return;
                      const rupees = Number(input);
                      if (!Number.isFinite(rupees) || rupees <= 0) {
                        setRefundMsg({ kind: "err", text: "Enter a valid amount." });
                        return;
                      }
                      doRefund(Math.round(rupees * 100));
                    }}
                  >
                    Partial refund
                  </Button>
                </div>

                <p className="mt-2 text-[11px] text-faint">
                  Partial refunds do not change stock — adjust those items yourself,
                  since we cannot tell which ones came back.
                </p>
              </>
            )}

            {refundMsg && (
              <p
                className={`mt-2 text-xs ${refundMsg.kind === "ok" ? "text-volt" : "text-danger"}`}
              >
                {refundMsg.text}
              </p>
            )}
          </div>

          {/* Admin Notes */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">Admin Notes</h2>
            <textarea
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Internal notes about this order..."
              rows={3}
              className="admin-input resize-none mb-2"
            />
            <Button size="sm" variant="secondary" onClick={saveNotes} loading={saving}>
              Save Note
            </Button>
          </div>
        </div>

        {/* ═══════════ RIGHT COLUMN ═══════════ */}
        <div className="space-y-4">
          {/* Customer */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">Customer</h2>
            <p className="text-sm text-paper font-medium">{order.customer.name}</p>
            <p className="text-xs text-muted mt-0.5">{order.customer.email}</p>
            <p className="text-xs text-muted">{order.customer.phone}</p>
          </div>

          {/* Shipping Address */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">Shipping Address</h2>
            <p className="text-sm text-paper">{order.shippingAddress.name}</p>
            <p className="text-sm text-paper">{order.shippingAddress.fullAddress}</p>
            <p className="text-sm text-paper">
              {order.shippingAddress.city}, {order.shippingAddress.state}
            </p>
            <p className="text-sm text-paper">{order.shippingAddress.pincode}</p>
          </div>

          {/* Payment */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">Payment</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Method</span>
                <span className="text-paper">{order.payment.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Status</span>
                <span className={`font-semibold ${paymentStatusColors[order.payment.status] || "text-muted"}`}>
                  {order.payment.status}
                </span>
              </div>
              {order.payment.razorpayPaymentId && (
                <div className="flex justify-between">
                  <span className="text-muted">Payment ID</span>
                  <span className="text-xs text-paper font-mono">{order.payment.razorpayPaymentId}</span>
                </div>
              )}
            </div>
          </div>

          {/* Current Status */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">Current Status</h2>
            <span className={`text-sm font-semibold px-3 py-1 rounded-full ${statusColors[order.status] || "text-muted bg-surface-2"}`}>
              {order.status.charAt(0) + order.status.slice(1).toLowerCase()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
