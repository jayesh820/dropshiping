"use client";

// ============================================
// Admin: Orders List
// ============================================
// Fetches real orders from /api/admin/orders.
// ============================================

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";

type OrderStatusTab = "all" | "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";

interface Order {
  id: string;
  orderNumber: string;
  customer: string;
  email: string;
  items: number;
  total: number;
  payment: string;
  status: string;
  date: string;
}

const statusColors: Record<string, string> = {
  PENDING: "text-volt bg-volt-dim",
  CONFIRMED: "text-paper bg-surface-2",
  PROCESSING: "text-paper bg-surface-2",
  SHIPPED: "text-volt bg-volt-dim",
  DELIVERED: "text-volt bg-volt-dim",
  CANCELLED: "text-danger bg-danger/10",
};

const paymentColors: Record<string, string> = {
  CAPTURED: "text-volt",
  PENDING: "text-volt",
  FAILED: "text-danger",
};

const statusLabels: Record<string, string> = {
  PENDING: "Pending", CONFIRMED: "Confirmed", PROCESSING: "Processing",
  SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled",
};

function formatPrice(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<OrderStatusTab>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/admin/orders")
      .then((res) => res.json())
      .then((data) => { setOrders(data.orders || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const matchesTab = tab === "all" || o.status.toLowerCase() === tab;
      const matchesSearch =
        !search ||
        o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
        o.customer.toLowerCase().includes(search.toLowerCase()) ||
        o.email.toLowerCase().includes(search.toLowerCase());
      return matchesTab && matchesSearch;
    });
  }, [tab, search, orders]);

  const tabs: OrderStatusTab[] = ["all", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-paper">Orders</h1>
        <p className="text-sm text-faint">{orders.length} total orders</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all capitalize whitespace-nowrap ${
              tab === t
                ? "bg-volt-dim text-volt"
                : "text-faint hover:text-paper border border-line"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by order number, customer, or email..."
        className="admin-input max-w-md"
      />

      {/* Table */}
      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] text-muted uppercase tracking-wider border-b border-line bg-surface-2">
                <th className="p-3">Order</th>
                <th className="p-3">Date</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Items</th>
                <th className="p-3">Total</th>
                <th className="p-3">Payment</th>
                <th className="p-3">Status</th>
                <th className="p-3 w-16">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((order) => (
                <tr key={order.id} className="hover:bg-surface-2 transition-colors">
                  <td className="p-3">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="text-xs font-mono text-volt hover:text-volt"
                    >
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="p-3 text-xs text-muted">
                    {new Date(order.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="p-3">
                    <p className="text-xs text-paper">{order.customer}</p>
                    <p className="text-[10px] text-faint">{order.email}</p>
                  </td>
                  <td className="p-3 text-xs text-muted">{order.items}</td>
                  <td className="p-3 text-xs font-semibold text-paper">{formatPrice(order.total)}</td>
                  <td className="p-3">
                    <span className={`text-[10px] font-semibold ${paymentColors[order.payment] || "text-muted"}`}>
                      {order.payment}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColors[order.status] || "text-muted bg-surface-2"}`}>
                      {statusLabels[order.status] || order.status}
                    </span>
                  </td>
                  <td className="p-3">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="text-xs text-faint hover:text-volt transition-colors"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-sm text-faint">No orders found.</div>
        )}
      </div>
    </div>
  );
}
