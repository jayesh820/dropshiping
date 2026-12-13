"use client";

// ============================================
// Addresses Page
// ============================================
// Manage shipping addresses. Add, edit, delete, set default.
// Placeholder — will connect to Prisma later.
// ============================================

import { useState, useEffect, useCallback } from "react";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh",
];

const EMPTY_ADDRESS: Omit<Address, "id"> = {
  label: "",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  isDefault: false,
};

export default function AddressesPage() {
  const { addToast } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(EMPTY_ADDRESS);
  const [mounted, setMounted] = useState(false);

  // Load from localStorage
  useEffect(() => {
    queueMicrotask(() => {
      const stored = localStorage.getItem("tryrix_account_addresses");
      if (stored) {
        try { setAddresses(JSON.parse(stored)); } catch { /* ignore */ }
      }
      setMounted(true);
    });
  }, []);

  // Persist on change
  const persistAddresses = useCallback((updated: Address[]) => {
    setAddresses(updated);
    localStorage.setItem("tryrix_account_addresses", JSON.stringify(updated));
    // Also sync to checkout format
    const checkoutAddresses = updated.map(a => ({
      id: a.id,
      fullName: a.fullName,
      phone: a.phone,
      line1: a.addressLine1,
      line2: a.addressLine2,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
    }));
    localStorage.setItem("tryrix_addresses", JSON.stringify(checkoutAddresses));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (editingId) {
      // Update existing
      const updated = addresses.map((a) =>
        a.id === editingId ? { ...formData, id: editingId } : a
      );
      persistAddresses(updated);
      addToast("Address updated");
    } else {
      // Add new
      const newAddress: Address = {
        ...formData,
        id: `addr-${Date.now()}`,
        isDefault: addresses.length === 0,
      };
      persistAddresses([...addresses, newAddress]);
      addToast("Address added");
    }

    setFormData(EMPTY_ADDRESS);
    setShowForm(false);
    setEditingId(null);
  };

  const handleEdit = (address: Address) => {
    setFormData(address);
    setEditingId(address.id);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    const updated = addresses.filter((a) => a.id !== id);
    persistAddresses(updated);
    addToast("Address removed");
  };

  const handleSetDefault = (id: string) => {
    const updated = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    persistAddresses(updated);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-paper">
          Saved Addresses ({addresses.length})
        </h2>
        {!showForm && (
          <Button
            onClick={() => {
              setFormData(EMPTY_ADDRESS);
              setEditingId(null);
              setShowForm(true);
            }}
            size="sm"
          >
            + Add Address
          </Button>
        )}
      </div>

      {/* Address Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-line rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-bold text-paper mb-2">
            {editingId ? "Edit Address" : "Add New Address"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Label (e.g. Home, Office)"
              name="label"
              value={formData.label}
              onChange={handleChange}
              placeholder="Home"
            />
            <FormField
              label="Full Name"
              name="fullName"
              value={formData.fullName}
              onChange={handleChange}
              required
            />
            <FormField
              label="Phone Number"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              required
              placeholder="+91 9876543210"
            />
            <FormField
              label="PIN Code"
              name="pincode"
              value={formData.pincode}
              onChange={handleChange}
              required
              placeholder="400001"
              maxLength={6}
              inputMode="numeric"
              autoComplete="postal-code"
            />
          </div>

          <FormField
            label="Address Line 1"
            name="addressLine1"
            value={formData.addressLine1}
            onChange={handleChange}
            required
            placeholder="House no, Building, Street"
          />
          <FormField
            label="Address Line 2"
            name="addressLine2"
            value={formData.addressLine2}
            onChange={handleChange}
            placeholder="Area, Landmark"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="City"
              name="city"
              value={formData.city}
              onChange={handleChange}
              required
            />
            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                State *
              </label>
              <select
                name="state"
                value={formData.state}
                onChange={handleChange}
                required
                className="w-full bg-surface border border-line-strong rounded-lg px-4 py-3 text-base text-paper focus:border-volt focus:outline-none transition-colors"
              >
                <option value="">Select State</option>
                {INDIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="submit" size="md">
              {editingId ? "Update Address" : "Save Address"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setFormData(EMPTY_ADDRESS);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Address Cards */}
      {addresses.length === 0 && !showForm && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-surface flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-paper mb-1">
            No saved addresses
          </h3>
          <p className="text-sm text-faint max-w-sm mb-4">
            Add a shipping address for faster checkout.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {addresses.map((address) => (
          <div
            key={address.id}
            className={`relative bg-surface border rounded-xl p-5 ${
              address.isDefault
                ? "border-volt/40"
                : "border-line"
            }`}
          >
            {/* Default badge */}
            {address.isDefault && (
              <span className="absolute top-3 right-3 text-[10px] text-volt bg-volt-dim px-2 py-0.5 rounded-full font-semibold">
                Default
              </span>
            )}

            {address.label && (
              <p className="text-xs text-faint uppercase tracking-wider mb-1">
                {address.label}
              </p>
            )}
            <p className="text-sm font-semibold text-paper">
              {address.fullName}
            </p>
            <p className="text-sm text-muted mt-1">
              {address.addressLine1}
              {address.addressLine2 && `, ${address.addressLine2}`}
            </p>
            <p className="text-sm text-muted">
              {address.city}, {address.state} — {address.pincode}
            </p>
            <p className="text-xs text-faint mt-1">
              📞 {address.phone}
            </p>

            {/* Actions */}
            <div className="flex gap-3 mt-3 pt-3 border-t border-line">
              <button
                onClick={() => handleEdit(address)}
                className="text-xs text-volt hover:text-volt font-medium transition-colors"
              >
                Edit
              </button>
              {!address.isDefault && (
                <button
                  onClick={() => handleSetDefault(address.id)}
                  className="text-xs text-muted hover:text-paper font-medium transition-colors"
                >
                  Set Default
                </button>
              )}
              <button
                onClick={() => handleDelete(address.id)}
                className="text-xs text-faint hover:text-danger font-medium transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FormField({
  label,
  name,
  value,
  onChange,
  required = false,
  placeholder,
  type = "text",
  maxLength,
  inputMode,
  autoComplete,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  placeholder?: string;
  type?: string;
  maxLength?: number;
  inputMode?: React.InputHTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
        {label} {required && "*"}
      </label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        inputMode={inputMode}
        autoComplete={autoComplete}
        required={required}
        placeholder={placeholder}
        maxLength={maxLength}
        className="w-full bg-surface border border-line-strong rounded-lg px-4 py-3 text-base text-paper placeholder:text-faint focus:border-volt focus:outline-none transition-colors"
      />
    </div>
  );
}
