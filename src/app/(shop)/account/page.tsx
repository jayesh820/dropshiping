"use client";

// ============================================
// Account Profile Page
// ============================================
// Shows user profile info with edit capability.
//
// LOGIC FROZEN: Supabase auth fetch, localStorage
// overrides (tryrix_profile / tryrix_orders /
// tryrix_addresses), save/cancel handlers.
// ============================================

import { useState, useEffect } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { useWishlist } from "@/lib/wishlist/WishlistContext";
import { useToast } from "@/components/ui/ToastProvider";
import { createClient } from "@/lib/supabase/client";

export default function AccountProfilePage() {
  const { items: wishlistItems } = useWishlist();
  const { addToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [orderCount, setOrderCount] = useState(0);
  const [addressCount, setAddressCount] = useState(0);
  const [mounted, setMounted] = useState(false);

  // Profile state
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
    memberSince: "",
  });
  const [formData, setFormData] = useState(profile);

  useEffect(() => {
    const loadProfile = async () => {
      const supabase = createClient();
      if (!supabase) {
        setMounted(true);
        return;
      }

      // Get actual user from Supabase auth
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const displayName = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "";
        const createdDate = new Date(user.created_at);
        const memberSince = createdDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

        // Check localStorage for any saved profile overrides (phone, name edits)
        let phone = user.user_metadata?.phone || "";
        let name = displayName;
        const storedProfile = localStorage.getItem("tryrix_profile");
        if (storedProfile) {
          try {
            const parsed = JSON.parse(storedProfile);
            if (parsed.phone) phone = parsed.phone;
            // NOTE: a literal, not BRAND.name, on purpose — this compares against a
            // value already written into customers' localStorage. Deriving it from
            // BRAND would stop matching the moment the store is renamed.
            if (parsed.name && parsed.name !== "Tryrix Customer") name = parsed.name;
          } catch { /* ignore */ }
        }

        const profileData = {
          name,
          email: user.email || "",
          phone,
          memberSince,
        };
        setProfile(profileData);
        setFormData(profileData);
      }

      // Count orders from localStorage
      const storedOrders = localStorage.getItem("tryrix_orders");
      if (storedOrders) {
        try { setOrderCount(JSON.parse(storedOrders).length); } catch { /* ignore */ }
      }
      // Count addresses from localStorage
      const storedAddresses = localStorage.getItem("tryrix_addresses");
      if (storedAddresses) {
        try { setAddressCount(JSON.parse(storedAddresses).length); } catch { /* ignore */ }
      }
      setMounted(true);
    };

    loadProfile();
  }, []);

  const handleSave = () => {
    setProfile(formData);
    localStorage.setItem("tryrix_profile", JSON.stringify(formData));
    setIsEditing(false);
    addToast("Profile updated successfully");
  };

  const handleCancel = () => {
    setFormData(profile);
    setIsEditing(false);
  };

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-volt border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <section className="border border-line bg-surface p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
            Personal Information
          </h2>
          {!isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="text-xs font-bold uppercase tracking-[0.15em] text-volt underline-offset-4 hover:underline"
            >
              Edit
            </button>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Full Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="admin-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Email Address
              </label>
              <input
                type="email"
                value={formData.email}
                disabled
                className="admin-input cursor-not-allowed opacity-50"
              />
              <p className="mt-1 text-[11px] text-faint">
                Email cannot be changed here. Contact support.
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Phone Number
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                placeholder="+91 9876543210"
                className="admin-input"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={handleSave} size="md">
                Save Changes
              </Button>
              <Button onClick={handleCancel} variant="secondary" size="md">
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <InfoRow label="Name" value={profile.name} />
            <InfoRow label="Email" value={profile.email} />
            <InfoRow
              label="Phone"
              value={profile.phone || "Not set"}
              muted={!profile.phone}
            />
            <InfoRow label="Member Since" value={profile.memberSince} />
          </div>
        )}
      </section>

      {/* Quick Stats - live from localStorage */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Orders" value={String(orderCount)} href="/account/orders" />
        <StatCard label="Wishlist" value={String(wishlistItems.length)} href="/account/wishlist" />
        <StatCard label="Reviews" value="0" />
        <StatCard label="Addresses" value={String(addressCount)} href="/account/addresses" />
      </div>

      {/* Password Change */}
      <section className="border border-line bg-surface p-6">
        <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-paper">
          Password
        </h2>
        <p className="mb-4 mt-2 text-sm text-muted">
          Manage your account password.
        </p>
        <Button href="/auth/forgot-password" variant="secondary" size="md">
          Change Password
        </Button>
      </section>
    </div>
  );
}

function InfoRow({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-line py-3 last:border-0">
      <span className="text-[11px] uppercase tracking-wider text-faint">
        {label}
      </span>
      <span
        className={`text-sm ${muted ? "italic text-faint" : "font-medium text-paper"}`}
      >
        {value}
      </span>
    </div>
  );
}

function StatCard({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href?: string;
}) {
  const content = (
    <div
      className={`border border-line bg-surface p-4 text-center transition-colors ${
        href ? "cursor-pointer hover:border-volt" : ""
      }`}
    >
      <p className="font-display text-3xl leading-none text-paper">{value}</p>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
        <span aria-hidden="true" className="h-1 w-1 bg-volt" />
        {label}
      </p>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }
  return content;
}
