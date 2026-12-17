"use client";

// ============================================
// Admin Dashboard
// ============================================
// Business analytics overview with real DB data.
// Fetches from /api/admin/dashboard.
// ============================================

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

// ── Status colors for pie chart ──

// Recharts needs literal hex values — it cannot read CSS custom properties.
// These are the ONLY hardcoded colours left in the storefront/admin and they
// are kept deliberately distinguishable per status rather than all-brand.
const STATUS_COLORS: Record<string, string> = {
  PENDING: "#ddc48a",    // gold — awaiting action
  CONFIRMED: "#0a3f2b",  // brand emerald
  PROCESSING: "#126043",
  SHIPPED: "#3f7d63",
  DELIVERED: "#2f7d4f",
  CANCELLED: "#c0392b",
  REFUNDED: "#b07d2a",
};

interface DashboardData {
  cjStatus:string;
  revenueDays:{day:string;revenue:number}[];
  totalRevenue: number;
  revenueMonth: number;
  ordersToday: number;
  ordersMonth: number;
  avgOrderValue: number;
  totalCustomers: number;
  pendingReviews: number;
  lowStockVariants: number;
  totalProducts: number;
  totalOrders: number;
  recentOrders: { orderNumber: string; shippingName: string; totalAmount: number; status: string; createdAt: string }[];
  topProducts: { name: string; units: number; revenue: number }[];
  orderStatusCounts: { name: string; value: number }[];
  lowStock: { name: string; stock: number; sku: string }[];
}

function formatPrice(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}

const statusColors: Record<string, string> = {
  PENDING: "text-volt bg-volt-dim",
  CONFIRMED: "text-paper bg-surface-2",
  PROCESSING: "text-paper bg-surface-2",
  SHIPPED: "text-volt bg-volt-dim",
  DELIVERED: "text-volt bg-volt-dim",
  CANCELLED: "text-danger bg-danger/10",
};

const statusLabels: Record<string, string> = {
  PENDING: "Pending", CONFIRMED: "Confirmed", PROCESSING: "Processing",
  SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled", REFUNDED: "Refunded",
};

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((res) => {
        if (!res.ok) {
          if (res.status === 401) throw new Error("Not authenticated. Please log in first.");
          if (res.status === 403) throw new Error("Access denied. Your account is not an admin.");
          throw new Error("Failed to load dashboard data.");
        }
        return res.json();
      })
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setData(d);
        setLoading(false);
      })
      .catch((err) => { setError(err.message); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-16 h-16 rounded-full bg-danger/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-paper">Cannot Access Dashboard</h2>
        <p className="text-sm text-muted text-center max-w-sm">
          {error || "Failed to load dashboard. Please try again."}
        </p>
        <a href="/auth/login?redirect=/admin" className="text-xs text-volt hover:text-volt font-semibold">
          Sign in again →
        </a>
      </div>
    );
  }

  const revenueData = data.revenueDays;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-paper">Dashboard</h1>
        <a className="text-volt" href="/admin/cj">CJ · {data.cjStatus}</a>
        <p className="text-sm text-faint mt-0.5">
          Welcome back! Here&apos;s your business overview.
        </p>
      </div>

      {/* ═══════════ KPI CARDS ═══════════ */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KPICard label="Net captured revenue" value={formatPrice(data.totalRevenue)} />
        <KPICard label="Products" value={String(data.totalProducts)} />
        <KPICard label="Orders" value={String(data.totalOrders)} />
        <KPICard label="Revenue (Month)" value={formatPrice(data.revenueMonth)} />
        <KPICard label="Orders Today" value={String(data.ordersToday)} />
        <KPICard label="Orders (Month)" value={String(data.ordersMonth)} />
        <KPICard label="Avg Order Value" value={formatPrice(data.avgOrderValue)} />
        <KPICard label="Pending Reviews" value={String(data.pendingReviews)} />
        {["PENDING","DELIVERED","CANCELLED"].map((status,i)=><KPICard key={status} label={["Pending orders","Completed orders","Cancelled orders"][i]} value={String(data.orderStatusCounts.find(s=>s.name===status)?.value??0)} />)}
        <KPICard label="Customers" value={String(data.totalCustomers)} />
      </div>

      {/* ═══════════ CHARTS ROW ═══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Chart */}
        <div className="lg:col-span-2 bg-surface border border-line rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-paper">Revenue</h2>
            <span className="text-[10px] text-faint font-semibold">This Month</span>
          </div>
          {!revenueData.length && <p className="text-sm text-muted">No captured sales this month.</p>}
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={revenueData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(28,22,20,0.10)" />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: "#6b5d57" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#6b5d57" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${(v / 100).toFixed(0)}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid rgba(28,22,20,0.12)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "#6b5d57" }}
                formatter={(value) => [formatPrice(Number(value)), "Revenue"]}
              />
              <Bar
                dataKey="revenue"
                fill="#0a3f2b"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Order Status Pie */}
        <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
          <h2 className="text-sm font-bold text-paper mb-4">Order Status</h2>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={data.orderStatusCounts}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={75}
                dataKey="value"
                strokeWidth={0}
              >
                {data.orderStatusCounts.map((entry, i) => (
                  <Cell key={i} fill={STATUS_COLORS[entry.name] || "#9b8d86"} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid rgba(28,22,20,0.12)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2">
            {data.orderStatusCounts.map((s) => (
              <div key={s.name} className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: STATUS_COLORS[s.name] || "#9b8d86" }}
                />
                <span className="text-[11px] text-muted">{s.name}</span>
                <span className="text-[10px] text-muted">
                  {statusLabels[s.name] || s.name}: {s.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════ TABLES ROW ═══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Orders */}
        <div className="lg:col-span-2 bg-surface border border-line rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-paper">Recent Orders</h2>
            <Link
              href="/admin/orders"
              className="text-[10px] text-volt hover:text-volt font-semibold uppercase tracking-wider"
            >
              View All →
            </Link>
          </div>
          <div className="space-y-4">
            {data.recentOrders.map((order) => (
              <div
                key={order.orderNumber}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div>
                    <p className="text-xs font-mono text-paper">
                      {order.orderNumber}
                    </p>
                    <p className="text-[10px] text-faint">
                      {order.shippingName} · {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-paper">
                    {formatPrice(order.totalAmount)}
                  </p>
                  <p
                    className={`text-[10px] font-semibold ${
                      statusColors[order.status] || "text-muted"
                    }`}
                  >
                    {statusLabels[order.status] || order.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column — Top Products + Low Stock */}
        <div className="space-y-4">
          {/* Top Products */}
          <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
            <h2 className="text-sm font-bold text-paper mb-3">
              Top Products (Revenue)
            </h2>
            <div className="space-y-3">
              {data.topProducts.map((p, i) => (
                <div
                  key={p.name}
                  className="flex items-center gap-3"
                >
                  <span className="w-5 h-5 rounded-full bg-surface-2 flex items-center justify-center text-[10px] font-bold text-volt shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-paper font-medium truncate">
                      {p.name}
                    </p>
                    <p className="text-[10px] text-faint">
                      {p.units} units · {formatPrice(p.revenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="bg-surface border border-danger/40 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 bg-danger rounded-full animate-pulse" />
              <h2 className="text-sm font-bold text-paper">
                Low Stock
                {data.lowStock.some((i) => i.stock < 0) && (
                  <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-danger">
                    · Oversold items
                  </span>
                )}
              </h2>
            </div>
            <div className="space-y-2.5">
              {/* Stock can go NEGATIVE: overselling is allowed by policy, so an
                  oversold row is the admin's only signal that an item was sold
                  beyond what is in hand. Call it out explicitly. */}
              {data.lowStock.map((item) => {
                const oversold = item.stock < 0;
                return (
                  <div
                    key={item.sku}
                    className={`flex items-center justify-between ${
                      oversold ? "border-l-2 border-danger pl-2" : ""
                    }`}
                  >
                    <div>
                      <p className="text-xs text-paper">{item.name}</p>
                      <p className="text-[10px] text-faint font-mono">
                        {item.sku}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        oversold ? "text-danger" : "text-danger/80"
                      }`}
                      title={
                        oversold
                          ? "Sold beyond available stock — you owe this item to a customer"
                          : undefined
                      }
                    >
                      {oversold
                        ? `OVERSOLD ${item.stock}`
                        : `${item.stock} left`}
                    </span>
                  </div>
                );
              })}
            </div>
            <Link
              href="/admin/products"
              className="block mt-3 text-[10px] text-volt hover:text-volt font-semibold uppercase tracking-wider"
            >
              Manage Inventory →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── KPI Card Component ──

function KPICard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-4">
      <p className="text-[10px] text-faint uppercase tracking-wider mb-1">
        {label}
      </p>
      <p className="text-lg font-bold text-paper">{value}</p>
    </div>
  );
}
