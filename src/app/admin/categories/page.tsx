"use client";

// ============================================
// Admin: Category Management
// ============================================

import { useState, useEffect } from "react";
import Image from "next/image";
import Button from "@/components/ui/Button";
import ImageUploadField from "@/components/admin/ImageUploadField";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  productCount: number;
  sortOrder: number;
  /** Products in a combo category get the component picker in the product form. */
  isCombo: boolean;
  /** Tile photo shown on the homepage category grid. */
  image: string | null;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    isCombo: false,
    image: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((res) => res.json())
      .then((data) => { setCategories(data.categories || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handleNameChange = (val: string) => {
    setForm({
      ...form,
      name: val,
      slug: val.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-"),
    });
  };

  const handleSave = async () => {
    setError(null);
    if (!form.name.trim() || !form.slug.trim()) {
      setError("Name and slug are both required.");
      return;
    }
    setBusy(true);
    try {
      // Edits now PERSIST (this used to only change local state).
      const res = await fetch("/api/admin/categories", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editId ? { id: editId, ...form } : form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save the category. Please try again.");
        return;
      }
      if (editId) {
        setCategories((prev) =>
          prev.map((c) => (c.id === editId ? { ...c, ...data.category } : c))
        );
      } else {
        setCategories((prev) => [
          ...prev,
          { ...data.category, productCount: 0, sortOrder: prev.length + 1 },
        ]);
      }
      setForm({ name: "", slug: "", description: "", isCombo: false, image: "" });
      setShowForm(false);
      setEditId(null);
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (cat: Category) => {
    setError(null);
    setForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description ?? "",
      isCombo: cat.isCombo,
      image: cat.image ?? "",
    });
    setEditId(cat.id);
    setShowForm(true);
  };

  const handleDelete = async (cat: Category) => {
    setError(null);
    // Destructive action — always confirm.
    if (
      !window.confirm(
        `Delete the category "${cat.name}"? This cannot be undone.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not delete the category.");
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const moveUp = (i: number) => {
    if (i === 0) return;
    const updated = [...categories];
    [updated[i - 1], updated[i]] = [updated[i], updated[i - 1]];
    setCategories(updated.map((c, idx) => ({ ...c, sortOrder: idx + 1 })));
  };

  const moveDown = (i: number) => {
    if (i === categories.length - 1) return;
    const updated = [...categories];
    [updated[i], updated[i + 1]] = [updated[i + 1], updated[i]];
    setCategories(updated.map((c, idx) => ({ ...c, sortOrder: idx + 1 })));
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-paper">Categories</h1>
          <p className="text-sm text-faint">
            {loading ? "Loading…" : `${categories.length} categories`}
          </p>
        </div>
        <Button onClick={() => { setForm({ name: "", slug: "", description: "", isCombo: false, image: "" }); setEditId(null); setError(null); setShowForm(true); }} size="md">
          + Add Category
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5 space-y-4">
          <h2 className="text-sm font-bold text-paper">
            {editId ? "Edit Category" : "New Category"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">Name *</label>
              <input value={form.name} onChange={(e) => handleNameChange(e.target.value)} placeholder="Earrings" className="admin-input" />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="admin-input font-mono text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">Description</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief category description" className="admin-input" />
          </div>
          {/* Tile photo for the homepage category grid */}
          <div className="max-w-[220px]">
            <ImageUploadField
              label="Category photo"
              hint="Shown as the round tile on the homepage. Square, 800 × 800. Keep the subject centred — the corners are cut off by the circle."
              value={form.image}
              onChange={(url) => setForm({ ...form, image: url })}
              aspect="square"
              // Cropped to fill, not letterboxed: the homepage displays this
              // inside a circle, so white padding would show as a white ring.
              fit="cover"
              outputWidth={800}
              outputHeight={800}
            />
          </div>

          {/* Combo flag — drives the component picker in the product form */}
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isCombo}
              onChange={(e) => setForm({ ...form, isCombo: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-volt"
            />
            <span>
              <span className="block text-sm text-paper">
                This is a combo category
              </span>
              <span className="block text-[11px] text-faint">
                Products here are bundles. You will be able to pick which
                products go inside them, and a sale deducts those
                products&apos; stock.
              </span>
            </span>
          </label>

          {error && (
            <p className="border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button onClick={handleSave} size="md" loading={busy}>{editId ? "Update" : "Save"}</Button>
            <Button variant="secondary" size="md" onClick={() => { setShowForm(false); setEditId(null); }}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Categories list */}
      <div className="space-y-2">
        {categories.map((cat, i) => (
          <div key={cat.id} className="flex items-center gap-3 bg-surface border border-line rounded-xl p-4 hover:border-line-strong transition-colors">
            {/* Reorder */}
            <div className="flex flex-col gap-0.5 shrink-0">
              <button onClick={() => moveUp(i)} disabled={i === 0} className="text-faint hover:text-paper disabled:text-faint transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" /></svg>
              </button>
              <button onClick={() => moveDown(i)} disabled={i === categories.length - 1} className="text-faint hover:text-paper disabled:text-faint transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </button>
            </div>

            {/* Thumbnail */}
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-line bg-surface-2">
              {cat.image ? (
                <Image src={cat.image} alt="" fill sizes="40px" className="object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-sm text-faint">
                  {cat.name.charAt(0)}
                </span>
              )}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-paper">
                {cat.name}
                {cat.isCombo && (
                  <span className="ml-2 border border-volt/40 bg-volt-dim px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-volt">
                    Combo
                  </span>
                )}
              </p>
              <p className="text-[10px] text-faint">
                <span className="font-mono">/{cat.slug}</span>
                {cat.description && ` · ${cat.description}`}
              </p>
            </div>

            {/* Product count */}
            <span className="text-xs text-muted hidden sm:block">
              {cat.productCount} product{cat.productCount !== 1 ? "s" : ""}
            </span>

            {/* Actions */}
            <div className="flex gap-1 shrink-0">
              <button onClick={() => handleEdit(cat)} className="p-1.5 text-faint hover:text-volt transition-colors" title="Edit">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
              </button>
              <button onClick={() => handleDelete(cat)} className="p-1.5 text-faint hover:text-danger transition-colors" title="Delete">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
