// ============================================
// Admin: Customers List
// ============================================

"use client";

import { useState, useEffect } from "react";

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  orders: number;
  reviews: number;
  joinedAt: string;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/admin/customers")
      .then((res) => res.json())
      .then((data) => { setCustomers(data.customers || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-paper">Customers</h1>
        <p className="text-sm text-faint">{customers.length} registered customers</p>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or email..."
        className="admin-input max-w-md"
      />

      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] text-muted uppercase tracking-wider border-b border-line bg-surface-2">
                <th className="p-3">Customer</th>
                <th className="p-3">Orders</th>
                <th className="p-3">Reviews</th>
                <th className="p-3 hidden md:table-cell">Joined</th>
                <th className="p-3 hidden md:table-cell">Phone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-surface-2 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-volt/20 to-volt/20 flex items-center justify-center shrink-0">
                        <span className="text-xs font-bold text-paper">{c.name.charAt(0)}</span>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-paper">{c.name}</p>
                        <p className="text-[10px] text-faint">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-xs text-muted">{c.orders}</td>
                  <td className="p-3 text-xs text-muted">{c.reviews}</td>
                  <td className="p-3 hidden md:table-cell text-xs text-muted">
                    {new Date(c.joinedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="p-3 hidden md:table-cell text-xs text-muted">{c.phone}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
