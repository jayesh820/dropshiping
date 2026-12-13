"use client";

// ============================================
// Admin — Store Settings
// ============================================
// This page previously rendered a full form and saved NOTHING — zero fetch
// calls. Everything here now persists to /api/settings/store and takes effect
// on the storefront immediately.
//
// Covers the Phase 7 requirement that COD be "a configuration toggle, not a
// code change", plus the shipping rules that were hardcoded in four places.
// ============================================

import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";

interface StoreSettings {
  codEnabled: boolean;
  onlinePaymentEnabled: boolean;
  freeShippingThreshold: number; // paise
  shippingCost: number; // paise
  supportEmail: string;
  supportPhone: string;
}

/** Money is stored in paise; the client thinks in rupees. */
const toRupees = (paise: number) => (paise / 100).toString();
const toPaise = (rupees: string) => Math.round(Number(rupees || 0) * 100);

export default function AdminSettingsPage() {
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/store")
      .then((r) => r.json())
      .then(setForm)
      .catch(() =>
        setMessage({ kind: "err", text: "Could not load your settings. Refresh to try again." })
      );
  }, []);

  const set = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/store", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: data.error || "Could not save. Please try again." });
      } else {
        setForm(data);
        setMessage({ kind: "ok", text: "Saved — this is live on your store now." });
      }
    } catch {
      setMessage({ kind: "err", text: "Network error. Check your connection and try again." });
    }
    setSaving(false);
  };

  if (!form) return <p className="text-sm text-faint">Loading…</p>;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-paper">Store Settings</h1>
        <p className="text-sm text-faint">
          How customers pay and what shipping costs. Changes apply straight away.
        </p>
      </div>

      {/* ── Payment methods ── */}
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <h2 className="mb-1 text-sm font-bold text-paper">How customers can pay</h2>
        <p className="mb-4 text-xs text-faint">
          At least one must stay switched on, or nobody can check out.
        </p>

        <div className="space-y-3">
          <Toggle
            checked={form.onlinePaymentEnabled}
            onChange={(v) => set("onlinePaymentEnabled", v)}
            title="Online payment (UPI, cards, netbanking)"
            detail="Money reaches your Razorpay account immediately."
          />
          <Toggle
            checked={form.codEnabled}
            onChange={(v) => set("codEnabled", v)}
            title="Cash on Delivery"
            detail="Customer pays the courier. You collect from the courier later."
          />
        </div>
      </div>

      {/* ── Shipping ── */}
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <h2 className="mb-4 text-sm font-bold text-paper">Shipping charges</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Free shipping above (₹)"
            hint="Orders at or over this amount ship free."
          >
            <input
              type="number"
              min={0}
              value={toRupees(form.freeShippingThreshold)}
              onChange={(e) => set("freeShippingThreshold", toPaise(e.target.value))}
              className="admin-input"
            />
          </Field>

          <Field label="Shipping charge (₹)" hint="Added to smaller orders.">
            <input
              type="number"
              min={0}
              value={toRupees(form.shippingCost)}
              onChange={(e) => set("shippingCost", toPaise(e.target.value))}
              className="admin-input"
            />
          </Field>
        </div>

        <p className="mt-3 text-[11px] text-faint">
          Currently: orders of ₹
          {(form.freeShippingThreshold / 100).toLocaleString("en-IN")} or more ship
          free, otherwise ₹{(form.shippingCost / 100).toLocaleString("en-IN")} is
          added.
        </p>
      </div>

      {/* ── Contact ── */}
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <h2 className="mb-4 text-sm font-bold text-paper">Contact details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Support email" hint="Where customers reply to order emails.">
            <input
              type="email"
              value={form.supportEmail}
              onChange={(e) => set("supportEmail", e.target.value)}
              placeholder="hello@yourstore.in"
              className="admin-input"
            />
          </Field>
          <Field label="Support phone" hint="Optional.">
            <input
              type="tel"
              value={form.supportPhone}
              onChange={(e) => set("supportPhone", e.target.value)}
              placeholder="+91 98765 43210"
              className="admin-input"
            />
          </Field>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={save} loading={saving} size="md">
          Save changes
        </Button>
        {message && (
          <span className={`text-xs ${message.kind === "ok" ? "text-volt" : "text-danger"}`}>
            {message.text}
          </span>
        )}
      </div>

      {/* ── Shortcuts ── */}
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <h2 className="mb-3 text-sm font-bold text-paper">Other settings</h2>
        <div className="flex flex-wrap gap-2">
          {[
            { href: "/admin/settings/hero", label: "Homepage banner" },
            { href: "/admin/settings/campaign", label: "Seasonal banner" },
            { href: "/admin/categories", label: "Categories" },
            { href: "/admin/coupons", label: "Discount codes" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="min-h-[40px] rounded-lg border border-line-strong px-4 py-2 text-xs font-semibold text-paper transition-colors hover:border-volt hover:text-volt"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  title,
  detail,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  detail: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-bg p-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-volt"
      />
      <span>
        <span className="block text-sm font-medium text-paper">{title}</span>
        <span className="block text-xs text-faint">{detail}</span>
      </span>
    </label>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-faint">{hint}</p>}
    </div>
  );
}
