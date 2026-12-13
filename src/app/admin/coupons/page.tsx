"use client";

// ============================================
// Admin: Coupon Management
// ============================================
// Create, EDIT, switch on/off, and delete discount codes.
//
// The edit path did not exist before: the only way to correct a typo in a live
// coupon was to delete and recreate it, which severs the link from every order
// that had already used it. The same form now serves both create and edit.
//
// Two other things changed here, both of which had been quietly misleading:
//   - Failures were swallowed. A duplicate code closed the form as though it
//     had saved. Every error the API returns is now shown.
//   - The status column read `isActive` alone, so a coupon whose expiry date
//     had passed still displayed "Active". Status is now computed from expiry,
//     usage limit AND the switch, and says which one is responsible.
// ============================================

import { useState, useEffect } from "react";
import Button from "@/components/ui/Button";

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  type: "PERCENTAGE" | "FLAT";
  value: number;
  minOrderAmount: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
}

const EMPTY_FORM = {
  code: "",
  description: "",
  type: "PERCENTAGE" as "PERCENTAGE" | "FLAT",
  value: "",
  minOrderAmount: "",
  maxDiscount: "",
  usageLimit: "",
  expiresAt: "",
};

/** Money is stored in paise; the admin thinks in rupees. */
const paiseToRupees = (p: number | null) => (p === null ? "" : String(p / 100));

/** `<input type="date">` needs YYYY-MM-DD, not an ISO timestamp. */
const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

/**
 * Why a coupon is or is not usable right now.
 *
 * `isActive` alone was being rendered as the status, which meant an expired
 * coupon still showed "Active" — the admin would be told the code works while
 * customers were being refused. Each reason is distinct so she knows what to
 * change.
 */
function couponState(c: Coupon): { label: string; tone: "on" | "off" | "warn" } {
  if (!c.isActive) return { label: "Off", tone: "off" };
  if (c.expiresAt && new Date(c.expiresAt) < new Date())
    return { label: "Expired", tone: "warn" };
  if (c.startsAt && new Date(c.startsAt) > new Date())
    return { label: "Scheduled", tone: "warn" };
  if (c.usageLimit !== null && c.usageCount >= c.usageLimit)
    return { label: "Limit reached", tone: "warn" };
  return { label: "Active", tone: "on" };
}

export default function AdminCouponsPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    fetch("/api/admin/coupons")
      .then((res) => res.json())
      .then((data) => {
        setCoupons(data.coupons || []);
        setLoading(false);
      })
      .catch(() => {
        setError("Could not load your coupons. Refresh to try again.");
        setLoading(false);
      });
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (c: Coupon) => {
    setEditingId(c.id);
    setForm({
      code: c.code,
      description: c.description || "",
      // PERCENTAGE stores the raw number; FLAT stores paise.
      value: c.type === "FLAT" ? paiseToRupees(c.value) : String(c.value),
      type: c.type,
      minOrderAmount: paiseToRupees(c.minOrderAmount),
      maxDiscount: paiseToRupees(c.maxDiscount),
      usageLimit: c.usageLimit === null ? "" : String(c.usageLimit),
      expiresAt: toDateInput(c.expiresAt),
    });
    setError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
  };

  const handleSave = async () => {
    if (!form.code.trim() || !form.value) {
      setError("A code and a value are both required.");
      return;
    }
    setSaving(true);
    setError(null);

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      code: form.code.trim(),
      description: form.description || null,
      // PERCENTAGE is a raw number (20 = 20%); FLAT converts ₹ → paise.
      value:
        form.type === "FLAT"
          ? Math.round(Number(form.value) * 100)
          : Number(form.value),
      type: form.type,
      minOrderAmount: form.minOrderAmount
        ? Math.round(Number(form.minOrderAmount) * 100)
        : null,
      maxDiscount: form.maxDiscount
        ? Math.round(Number(form.maxDiscount) * 100)
        : null,
      usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
      expiresAt: form.expiresAt || null,
    };

    try {
      const res = await fetch("/api/admin/coupons", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        // Previously this branch did nothing and the form closed, so a rejected
        // save looked identical to a successful one.
        setError(data.error || "Could not save this coupon. Please try again.");
        setSaving(false);
        return;
      }

      setCoupons((prev) =>
        editingId
          ? prev.map((c) => (c.id === editingId ? data.coupon : c))
          : [data.coupon, ...prev]
      );
      closeForm();
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setSaving(false);
  };

  /** The non-destructive alternative to deleting — stops the code immediately. */
  const handleToggle = async (c: Coupon) => {
    setTogglingId(c.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: c.id,
          code: c.code,
          description: c.description,
          type: c.type,
          value: c.value,
          minOrderAmount: c.minOrderAmount,
          maxDiscount: c.maxDiscount,
          usageLimit: c.usageLimit,
          expiresAt: c.expiresAt,
          isActive: !c.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not change this coupon.");
      } else {
        setCoupons((prev) => prev.map((x) => (x.id === c.id ? data.coupon : x)));
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setTogglingId(null);
  };

  const handleDelete = async (c: Coupon) => {
    if (
      !confirm(
        `Delete ${c.code} permanently?\n\nIf you only want to stop it being used, switch it off instead — that keeps the record.`
      )
    )
      return;
    setDeletingId(c.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/coupons?id=${c.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCoupons((prev) => prev.filter((x) => x.id !== c.id));
      } else {
        const data = await res.json();
        setError(data.error || "Could not delete this coupon.");
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setDeletingId(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-paper">Coupons</h1>
          <p className="text-sm text-faint">
            {coupons.length} {coupons.length === 1 ? "coupon" : "coupons"}
          </p>
        </div>
        <Button onClick={showForm ? closeForm : openCreate} size="md">
          {showForm ? "Cancel" : "+ Create Coupon"}
        </Button>
      </div>

      {error && !showForm && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}

      {/* ── Create / Edit form ── */}
      {showForm && (
        <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-paper">
              {editingId ? `Edit ${form.code || "coupon"}` : "New Coupon"}
            </h2>
            {editingId && (
              <span className="text-[10px] text-faint">
                Changes apply to new orders only.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Code *
              </label>
              <input
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="LAUNCH20"
                className="admin-input font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Type
              </label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as "PERCENTAGE" | "FLAT",
                  })
                }
                className="admin-input"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Flat Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Value *{" "}
                {form.type === "PERCENTAGE" ? "(e.g. 20 for 20%)" : "(₹ amount)"}
              </label>
              <input
                type="number"
                min={0}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder={form.type === "PERCENTAGE" ? "20" : "100"}
                className="admin-input"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Min Order (₹)
              </label>
              <input
                type="number"
                min={0}
                value={form.minOrderAmount}
                onChange={(e) =>
                  setForm({ ...form, minOrderAmount: e.target.value })
                }
                placeholder="499"
                className="admin-input"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Max Discount (₹)
              </label>
              <input
                type="number"
                min={0}
                value={form.maxDiscount}
                onChange={(e) =>
                  setForm({ ...form, maxDiscount: e.target.value })
                }
                placeholder="200"
                className="admin-input"
                disabled={form.type === "FLAT"}
              />
              <p className="mt-1 text-[10px] text-faint">
                {form.type === "FLAT"
                  ? "Only applies to percentage coupons."
                  : "Caps how much a % discount can take off."}
              </p>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Usage Limit
              </label>
              <input
                type="number"
                min={0}
                value={form.usageLimit}
                onChange={(e) =>
                  setForm({ ...form, usageLimit: e.target.value })
                }
                placeholder="Unlimited"
                className="admin-input"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
                Expires At
              </label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) =>
                  setForm({ ...form, expiresAt: e.target.value })
                }
                className="admin-input"
              />
              <p className="mt-1 text-[10px] text-faint">
                Leave blank for no expiry.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">
              Description
            </label>
            <input
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Internal note — customers never see this"
              className="admin-input"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} size="md" loading={saving}>
              {editingId ? "Save changes" : "Create coupon"}
            </Button>
            <Button variant="secondary" size="md" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* ── Coupon table ── */}
      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] overflow-hidden">
        {coupons.length === 0 ? (
          <p className="p-8 text-center text-sm text-faint">
            No coupons yet. Create one to start offering discounts.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] text-muted uppercase tracking-wider border-b border-line bg-surface-2">
                  <th className="p-3">Code</th>
                  <th className="p-3 hidden sm:table-cell">Type</th>
                  <th className="p-3">Value</th>
                  <th className="p-3 hidden md:table-cell">Min Order</th>
                  <th className="p-3 hidden sm:table-cell">Usage</th>
                  <th className="p-3 hidden md:table-cell">Expiry</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {coupons.map((c) => {
                  const state = couponState(c);
                  return (
                    <tr
                      key={c.id}
                      className={`transition-colors hover:bg-surface-2 ${
                        editingId === c.id ? "bg-volt-dim" : ""
                      }`}
                    >
                      <td className="p-3">
                        <span className="text-xs font-mono font-bold text-volt">
                          {c.code}
                        </span>
                        {c.description && (
                          <p className="text-[10px] text-faint mt-0.5">
                            {c.description}
                          </p>
                        )}
                      </td>
                      <td className="p-3 hidden sm:table-cell text-xs text-muted">
                        {c.type === "PERCENTAGE" ? "%" : "₹ Flat"}
                      </td>
                      <td className="p-3 text-xs font-semibold text-paper">
                        {c.type === "PERCENTAGE"
                          ? `${c.value}%`
                          : `₹${(c.value / 100).toFixed(0)}`}
                      </td>
                      <td className="p-3 hidden md:table-cell text-xs text-muted">
                        {c.minOrderAmount
                          ? `₹${(c.minOrderAmount / 100).toFixed(0)}`
                          : "—"}
                      </td>
                      <td className="p-3 hidden sm:table-cell text-xs text-muted">
                        {c.usageCount}
                        {c.usageLimit ? ` / ${c.usageLimit}` : " / ∞"}
                      </td>
                      <td className="p-3 hidden md:table-cell text-xs text-muted">
                        {c.expiresAt
                          ? new Date(c.expiresAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "Never"}
                      </td>
                      <td className="p-3">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            state.tone === "on"
                              ? "bg-volt-dim text-volt"
                              : state.tone === "warn"
                                ? "bg-blush text-paper"
                                : "bg-surface-2 text-faint"
                          }`}
                        >
                          {state.label}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                          <button
                            onClick={() => openEdit(c)}
                            className="py-1 text-[11px] font-semibold text-muted transition-colors hover:text-volt"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggle(c)}
                            disabled={togglingId === c.id}
                            className="py-1 text-[11px] font-semibold text-muted transition-colors hover:text-paper disabled:opacity-50"
                          >
                            {togglingId === c.id
                              ? "…"
                              : c.isActive
                                ? "Switch off"
                                : "Switch on"}
                          </button>
                          <button
                            onClick={() => handleDelete(c)}
                            disabled={deletingId === c.id}
                            className="py-1 text-[11px] font-semibold text-danger transition-colors hover:opacity-70 disabled:opacity-50"
                          >
                            {deletingId === c.id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
