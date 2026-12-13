"use client";

// ============================================
// Orders History Page
// ============================================
// Fetches orders from the database via API.
// Falls back to localStorage for legacy orders.
//
// LOGIC FROZEN: /api/orders/my fetch + legacy mapping,
// expand/collapse state, invoice payload.
// ============================================

import { useState, useEffect } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { formatPrice, variantLabel } from "@/lib/utils";
import { generateInvoice } from "@/lib/invoice";

interface OrderItem {
  productName: string;
  variantSize: string | null;
  variantColor: string | null;
  variantOption: string | null;
  quantity: number;
  unitPrice: number;
}

interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  items: OrderItem[];
  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  couponCode: string | null;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  paymentStatus: string;
  status: string;
  // Manual courier tracking, typed in by the store owner.
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  shippedAt?: string | null;
}

const statusColors: Record<string, string> = {
  CONFIRMED: "bg-paper text-bg border-paper",
  PROCESSING: "border-volt/40 bg-volt-dim text-volt",
  SHIPPED: "border-volt bg-transparent text-volt",
  DELIVERED: "bg-volt text-bg border-volt",
  CANCELLED: "border-danger/40 bg-danger/10 text-danger",
  PENDING: "border-line-strong bg-surface-2 text-muted",
  // Legacy support
  Confirmed: "bg-paper text-bg border-paper",
  Shipped: "border-volt bg-transparent text-volt",
  Delivered: "bg-volt text-bg border-volt",
};

const statusDots: Record<string, string> = {
  CONFIRMED: "bg-paper",
  PROCESSING: "bg-paper/70",
  SHIPPED: "bg-volt",
  DELIVERED: "bg-volt",
  CANCELLED: "bg-danger",
  PENDING: "bg-faint",
  Confirmed: "bg-paper",
  Shipped: "bg-volt",
  Delivered: "bg-volt",
};

const statusLabels: Record<string, string> = {
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  PENDING: "Pending",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [mounted, setMounted] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    async function loadOrders() {
      try {
        const res = await fetch("/api/orders/my");
        if (res.ok) {
          const data = await res.json();
          if (data.orders && data.orders.length > 0) {
            setOrders(data.orders);
            setMounted(true);
            return;
          }
        }
      } catch {
        // Fall through to localStorage
      }

      // Fallback: load from localStorage (legacy orders)
      try {
        const stored = localStorage.getItem("tryrix_orders");
        if (stored) {
          const legacy = JSON.parse(stored);
          // Map legacy shape to new shape
          const mapped = legacy.map((o: Record<string, unknown>) => ({
            id: o.id,
            orderNumber: o.id,
            createdAt: o.date,
            items: (o.items as Array<Record<string, unknown>>).map((item) => ({
              productName: item.name,
              // Pre-DB localStorage orders stored one combined string.
              // Keep it whole rather than re-splitting on " / ".
              variantSize: null,
              variantColor: null,
              variantOption: (item.variant as string) || null,
              quantity: item.quantity,
              unitPrice: item.price,
            })),
            subtotal: o.subtotal,
            shippingAmount: o.shipping,
            discountAmount: o.discount,
            totalAmount: o.total,
            couponCode: o.coupon,
            shippingName: (o.address as Record<string, string>)?.fullName || "",
            shippingPhone: (o.address as Record<string, string>)?.phone || "",
            shippingAddress: [
              (o.address as Record<string, string>)?.line1,
              (o.address as Record<string, string>)?.line2,
            ].filter(Boolean).join(", "),
            shippingCity: (o.address as Record<string, string>)?.city || "",
            shippingState: (o.address as Record<string, string>)?.state || "",
            shippingPincode: (o.address as Record<string, string>)?.pincode || "",
            paymentStatus: o.paymentStatus,
            status: o.status,
          }));
          setOrders(mapped);
        }
      } catch { /* ignore */ }
      setMounted(true);
    }
    loadOrders();
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-volt border-t-transparent" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h2 className="text-outline font-display text-[clamp(2.5rem,6vw,4rem)] uppercase leading-none">
          No Orders Yet
        </h2>
        <p className="mt-4 max-w-sm text-sm text-muted">
          When you place your first order, it will show up here. Start
          shopping to build your history.
        </p>
        <div className="mt-8">
          <Button href="/shop" size="lg">Start Shopping</Button>
        </div>
        <Link
          href="/contact"
          className="mt-4 text-xs uppercase tracking-wider text-faint transition-colors hover:text-volt"
        >
          Have an existing order? Contact us for tracking
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-paper">
        Your Orders ({orders.length})
      </h2>

      {orders.map((order) => {
        const isExpanded = expandedId === order.id;
        const orderDate = new Date(order.createdAt).toLocaleDateString("en-IN", {
          day: "numeric", month: "short", year: "numeric",
        });
        const statusLabel = statusLabels[order.status] || order.status;

        return (
          <article key={order.id} className="overflow-hidden border border-line bg-surface">
            {/* Order header - always visible */}
            <button
              type="button"
              onClick={() => setExpandedId(isExpanded ? null : order.id)}
              aria-expanded={isExpanded}
              className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-surface-2"
            >
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-bold text-paper">
                  <span
                    aria-hidden="true"
                    className={`mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle sm:hidden ${
                      statusDots[order.status] || "bg-faint"
                    }`}
                  />
                  {order.orderNumber}
                </p>
                <p className="mt-0.5 text-[11px] uppercase tracking-wider text-faint">
                  {orderDate} · {order.items.length} item{order.items.length > 1 ? "s" : ""}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                <span className={`hidden border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.15em] sm:inline ${statusColors[order.status] || "border-line-strong bg-surface-2 text-muted"}`}>
                  {statusLabel}
                </span>
                <span className="font-display text-lg text-paper">{formatPrice(order.totalAmount)}</span>
                <svg
                  className={`h-4 w-4 text-muted transition-transform ${isExpanded ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>

            {/* Expanded detail */}
            {isExpanded && (
              <div className="space-y-4 border-t border-line p-4">
                {/* Items */}
                <div className="space-y-2">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-semibold text-paper">{item.productName}</p>
                        <p className="text-[11px] uppercase tracking-wider text-faint">
                          {[
                            variantLabel({
                              optionText: item.variantOption,
                              size: item.variantSize,
                              color: item.variantColor,
                            }),
                            `Qty: ${item.quantity}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <p className="text-sm font-medium text-paper">{formatPrice(item.unitPrice * item.quantity)}</p>
                    </div>
                  ))}
                </div>

                {/* Summary */}
                <div className="space-y-1.5 border border-line bg-bg p-3 text-sm">
                  <div className="flex justify-between"><span className="text-muted">Subtotal</span><span className="text-paper">{formatPrice(order.subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-muted">Shipping</span><span className={order.shippingAmount === 0 ? "font-semibold text-volt" : "text-paper"}>{order.shippingAmount === 0 ? "FREE" : formatPrice(order.shippingAmount)}</span></div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between"><span className="text-muted">Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span><span className="font-semibold text-volt">-{formatPrice(order.discountAmount)}</span></div>
                  )}
                  <div className="flex justify-between border-t border-line pt-1.5"><span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">Total</span><span className="font-display text-lg text-paper">{formatPrice(order.totalAmount)}</span></div>
                </div>

                {/* Shipment tracking — shown once the owner enters it in admin */}
                {(order.courierName || order.trackingNumber) && (
                  <div className="border border-volt/40 bg-volt-dim p-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-volt">
                      Shipment
                    </p>
                    {order.courierName && (
                      <p className="text-xs text-paper">
                        Courier: <span className="font-medium">{order.courierName}</span>
                      </p>
                    )}
                    {order.trackingNumber && (
                      <p className="mt-0.5 text-xs text-paper">
                        Tracking no:{" "}
                        <span className="font-mono font-medium">{order.trackingNumber}</span>
                      </p>
                    )}
                    {order.shippedAt && (
                      <p className="mt-0.5 text-[11px] text-muted">
                        Dispatched{" "}
                        {new Date(order.shippedAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    )}
                    {order.trackingUrl && (
                      <a
                        href={order.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block text-[11px] font-bold uppercase tracking-wider text-volt underline-offset-4 hover:underline"
                      >
                        Track this shipment →
                      </a>
                    )}
                  </div>
                )}

                {/* Address + Payment */}
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="border border-line bg-bg p-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">Delivery Address</p>
                    <p className="font-medium text-paper">{order.shippingName}</p>
                    <p className="text-muted">{order.shippingAddress}</p>
                    <p className="text-muted">{order.shippingCity}, {order.shippingState} - {order.shippingPincode}</p>
                    {order.shippingPhone && <p className="mt-0.5 text-faint">{order.shippingPhone}</p>}
                  </div>
                  <div className="border border-line bg-bg p-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-faint">Payment</p>
                    <p className="font-medium text-paper">{order.paymentStatus === "PENDING" ? "Cash on Delivery" : "Online (Razorpay)"}</p>
                    <p className="text-muted">Status: {statusLabels[order.paymentStatus] || order.paymentStatus}</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => generateInvoice({
                      orderId: order.orderNumber,
                      date: order.createdAt,
                      customerName: order.shippingName,
                      customerEmail: "",
                      shippingAddress: {
                        fullName: order.shippingName,
                        phone: order.shippingPhone,
                        line1: order.shippingAddress,
                        line2: "",
                        city: order.shippingCity,
                        state: order.shippingState,
                        pincode: order.shippingPincode,
                      },
                      items: order.items.map((item) => ({
                        name: item.productName,
                        variant:
                          variantLabel({
                            optionText: item.variantOption,
                            size: item.variantSize,
                            color: item.variantColor,
                          }) ?? "",
                        quantity: item.quantity,
                        price: item.unitPrice,
                        image: "",
                      })),
                      subtotal: order.subtotal,
                      shipping: order.shippingAmount,
                      discount: order.discountAmount,
                      total: order.totalAmount,
                      paymentMethod: order.paymentStatus === "PENDING" ? "cod" : "razorpay",
                      paymentStatus: order.paymentStatus,
                      coupon: order.couponCode,
                    })}
                  >
                    Invoice
                  </Button>
                  <Button variant="ghost" size="md" href="/contact">
                    Need Help?
                  </Button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
