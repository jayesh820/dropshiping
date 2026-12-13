"use client";

import Image from "next/image";

// ============================================
// Admin: Edit Product
// ============================================
// Fetches real product data from API, supports
// editing and saving back to DB.
// ============================================

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { normaliseProductImage } from "@/lib/image/normalise";
import ComboComponentPicker, { type ComboComponentRow } from "@/components/admin/ComboComponentPicker";

// Categories are loaded from the database at runtime (was a hardcoded
// clothing list, which hid every category the admin created).
interface CategoryOption {
  slug: string;
  name: string;
  isCombo: boolean;
}

interface Variant {
  id: string;
  /** Generic option value, e.g. "Gold" / "Free Size". Blank = single-SKU. */
  optionValue: string;
  optionHex: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  sku: string;
}

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);

  // Product fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [features, setFeatures] = useState<string[]>([""]);
  const [images, setImages] = useState<string[]>([""]);
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [optionLabel, setOptionLabel] = useState("");
  const [comboComponents, setComboComponents] = useState<ComboComponentRow[]>([]);

  // Load categories from the DB so newly-created ones appear immediately.
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((res) => (res.ok ? res.json() : { categories: [] }))
      .then((data) => setCategories(data.categories ?? []))
      .catch(() => setCategories([]))
      .finally(() => setCategoriesLoading(false));
  }, []);

  /** Combo categories reveal the component picker. */
  const isComboCategory =
    categories.find((c) => c.slug === category)?.isCombo ?? false;

  // Fetch product data from API
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await fetch(`/api/admin/products/${productId}`);
        if (!res.ok) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const data = await res.json();
        const p = data.product;
        setName(p.name);
        setSlug(p.slug);
        setDescription(p.description || "");
        setCategory(p.categorySlug || "");
        setTags(p.tags || []);
        setFeatures(p.features?.length ? p.features : [""]);
        setImages(p.images?.length ? p.images : [""]);
        setMetaTitle(p.metaTitle || "");
        setMetaDescription(p.metaDescription || "");
        setIsPublished(p.isPublished);
        setIsFeatured(p.isFeatured);
        setVariants(p.variants || []);
        setOptionLabel(
          (p.variants || []).find((v: { optionLabel?: string }) => v.optionLabel)?.optionLabel || ""
        );
        setComboComponents(p.comboComponents || []);
      } catch {
        setNotFound(true);
      }
      setLoading(false);
    };
    fetchProduct();
  }, [productId]);

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not found
  if (notFound) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-faint">Product not found</p>
        <Button href="/admin/products" variant="secondary" size="md" className="mt-4">
          ← Back to Products
        </Button>
      </div>
    );
  }

  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) {
      setTags([...tags, t]);
      setTagInput("");
    }
  };

  const addVariant = () => {
    setVariants([
      ...variants,
      { id: `var-${Date.now()}`, optionValue: "", optionHex: "", price: variants[0]?.price ?? "", compareAtPrice: variants[0]?.compareAtPrice ?? "", stock: "10", sku: "" },
    ]);
  };

  const updateVariant = (i: number, field: keyof Variant, val: string) => {
    const updated = [...variants];
    updated[i] = { ...updated[i], [field]: val };
    setVariants(updated);
  };

  const removeVariant = (i: number) => {
    setVariants(variants.filter((_, idx) => idx !== i));
  };

  const updateFeature = (i: number, val: string) => {
    const updated = [...features];
    updated[i] = val;
    setFeatures(updated);
  };

  const updateImage = (i: number, val: string) => {
    const updated = [...images];
    updated[i] = val;
    setImages(updated);
  };

  const handleSave = async () => {
    if (!name || !slug) {
      alert("Product name is required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, slug, description,
          categorySlug: category,
          tags, features: features.filter((f) => f.trim()),
          images: images.filter((i) => i.trim()),
          metaTitle, metaDescription,
          isPublished, isFeatured,
          comboComponents: comboComponents.map((c) => ({
            componentVariantId: c.componentVariantId,
            quantity: c.quantity,
          })),
          variants: variants.map((v) => ({
            id: v.id,
            optionLabel: v.optionValue?.trim() ? optionLabel.trim() || "Option" : "",
            optionValue: v.optionValue,
            optionHex: v.optionHex,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stock: v.stock,
            sku: v.sku,
          })),
        }),
      });
      if (res.ok) {
        router.push("/admin/products");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save product");
      }
    } catch {
      alert("Failed to save product. Please try again.");
    }
    setSaving(false);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button onClick={() => router.push("/admin/products")} className="text-xs text-faint hover:text-volt transition-colors mb-1">← Back to Products</button>
          <h1 className="text-2xl font-bold text-paper">Edit Product</h1>
          <p className="text-sm text-faint font-mono">{slug}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="md" onClick={() => router.push("/admin/products")}>Cancel</Button>
          <Button size="md" onClick={handleSave} loading={saving}>Save Changes</Button>
        </div>
      </div>

      {/* Basic Info */}
      <Section title="Basic Information">
        <div className="space-y-4">
          <Field label="Product Name" required>
            <input type="text" value={name} onChange={(e) => { setName(e.target.value); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-")); }} className="admin-input" />
          </Field>
          <Field label="Slug"><input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} className="admin-input font-mono text-xs" /></Field>
          <Field label="Description"><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="admin-input resize-none" /></Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Category" required>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="admin-input">
                <option value="">{categoriesLoading ? "Loading…" : "Select category"}</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}{c.isCombo ? " (Combo)" : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tags">
              <div className="flex gap-2">
                <input type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())} placeholder="Add tag + Enter" className="admin-input flex-1" />
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1 text-[10px] bg-surface-2 text-paper px-2 py-1 rounded-md">
                      {tag}
                      <button onClick={() => setTags(tags.filter((t) => t !== tag))} className="text-faint hover:text-danger">×</button>
                    </span>
                  ))}
                </div>
              )}
            </Field>
          </div>
        </div>
      </Section>

      {/* Images */}
      <Section title="Images">
        <div className="space-y-3">
          {images.map((img, i) => (
            <div key={i} className="flex gap-3 items-start">
              {img && img !== "Uploading..." && (
                <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-surface-2 shrink-0 border border-line-strong">
                  <Image src={img} alt="" fill sizes="64px" className="object-cover" />
                </div>
              )}
              <div className="flex-1 space-y-1">
                <input type="url" value={img} onChange={(e) => updateImage(i, e.target.value)} placeholder="Image URL or upload below" className="admin-input text-xs" />
                <label className="flex items-center gap-2 px-3 py-2 bg-surface-2 border border-dashed border-line-strong rounded-lg cursor-pointer hover:border-volt/50 transition-colors">
                  <svg className="w-4 h-4 text-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-xs text-muted">Upload from device</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        // Normalise in the browser first — see lib/image/normalise.
                        updateImage(i, "Optimising...");
                        const { file: ready } = await normaliseProductImage(file);

                        const formData = new FormData();
                        formData.append("file", ready);
                        updateImage(i, "Uploading...");

                        const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
                        const data = await res.json();
                        if (res.ok) updateImage(i, data.url);
                        else { updateImage(i, ""); alert(data.error || "Upload failed. Please try again."); }
                      } catch (err) {
                        updateImage(i, "");
                        alert(err instanceof Error ? err.message : "Upload failed. Please try again.");
                      }
                    }}
                  />
                </label>
              </div>
              {images.length > 1 && <button onClick={() => setImages(images.filter((_, idx) => idx !== i))} className="px-2 py-1 text-faint hover:text-danger mt-1">×</button>}
            </div>
          ))}
          <button onClick={() => setImages([...images, ""])} className="text-xs text-volt hover:text-volt font-semibold">+ Add Image</button>
        </div>
      </Section>

      {/* Features */}
      <Section title="Features">
        <div className="space-y-2">
          {features.map((f, i) => (
            <div key={i} className="flex gap-2">
              <input type="text" value={f} onChange={(e) => updateFeature(i, e.target.value)} placeholder="e.g. 100% Premium Cotton" className="admin-input flex-1" />
              {features.length > 1 && <button onClick={() => setFeatures(features.filter((_, idx) => idx !== i))} className="px-2 text-faint hover:text-danger">×</button>}
            </div>
          ))}
          <button onClick={() => setFeatures([...features, ""])} className="text-xs text-volt hover:text-volt font-semibold">+ Add Feature</button>
        </div>
      </Section>

      {/* Combo contents — only for products in a combo category */}
      {isComboCategory && (
        <Section title="Products in this combo">
          <ComboComponentPicker components={comboComponents} onChange={setComboComponents} />
        </Section>
      )}

      {/* Variants */}
      <Section title="Price & Stock">
        {variants.length > 1 && (
          <div className="mb-3 max-w-xs">
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
              What makes these different?
            </label>
            <input type="text" value={optionLabel} onChange={(e) => setOptionLabel(e.target.value)} placeholder="e.g. Plating, Size, Length" className="admin-input" />
          </div>
        )}
        {variants.length > 0 && (
          <div className="overflow-x-auto mb-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] text-faint uppercase tracking-wider border-b border-line">
                  <th className="pb-2 pr-3">{optionLabel.trim() || "Option"}</th><th className="pb-2 pr-3 w-10">Swatch</th><th className="pb-2 pr-3">Price (₹)</th><th className="pb-2 pr-3">MRP (₹)</th><th className="pb-2 pr-3">Stock</th><th className="pb-2 pr-3">SKU</th><th className="pb-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {variants.map((v, i) => (
                  <tr key={v.id}>
                    <td className="py-2 pr-3"><input type="text" value={v.optionValue} onChange={(e) => updateVariant(i, "optionValue", e.target.value)} placeholder={variants.length > 1 ? "e.g. Gold" : "— none —"} className="admin-input py-1.5 text-xs w-28" /></td>
                    <td className="py-2 pr-3"><input type="color" value={v.optionHex || "#d4af37"} onChange={(e) => updateVariant(i, "optionHex", e.target.value)} className="w-8 h-8 rounded border border-line-strong cursor-pointer bg-transparent" title="Optional swatch colour" /></td>
                    <td className="py-2 pr-3"><input type="number" value={v.price} onChange={(e) => updateVariant(i, "price", e.target.value)} className="admin-input py-1.5 text-xs w-20" /></td>
                    <td className="py-2 pr-3"><input type="number" value={v.compareAtPrice} onChange={(e) => updateVariant(i, "compareAtPrice", e.target.value)} className="admin-input py-1.5 text-xs w-20" /></td>
                    <td className="py-2 pr-3"><input type="number" value={v.stock} onChange={(e) => updateVariant(i, "stock", e.target.value)} className="admin-input py-1.5 text-xs w-16" /></td>
                    <td className="py-2 pr-3"><input type="text" value={v.sku} onChange={(e) => updateVariant(i, "sku", e.target.value)} className="admin-input py-1.5 text-xs w-24 font-mono" /></td>
                    <td className="py-2"><button onClick={() => removeVariant(i)} className="p-1 text-faint hover:text-danger"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button onClick={addVariant} className="text-xs text-volt hover:text-volt font-semibold">+ Add Variant</button>
      </Section>

      {/* SEO */}
      <Section title="SEO">
        <div className="space-y-4">
          <Field label="Meta Title">
            <input type="text" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Leave blank to use product name" className="admin-input" />
          </Field>
          <Field label="Meta Description">
            <textarea value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} rows={2} placeholder="Short description for search engines" className="admin-input resize-none" />
          </Field>
        </div>
      </Section>

      {/* Visibility */}
      <Section title="Visibility">
        <div className="space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="w-4 h-4 rounded border-line-strong bg-surface-2 text-volt" />
            <div><p className="text-sm text-paper font-medium">Published</p><p className="text-[10px] text-faint">Visible on storefront</p></div>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="w-4 h-4 rounded border-line-strong bg-surface-2 text-volt" />
            <div><p className="text-sm text-paper font-medium">Featured</p><p className="text-[10px] text-faint">Show in homepage Featured Drops</p></div>
          </label>
        </div>
      </Section>

      <div className="flex justify-end gap-2 pt-4 border-t border-line">
        <Button variant="secondary" size="md" onClick={() => router.push("/admin/products")}>Cancel</Button>
        <Button size="md" onClick={handleSave} loading={saving}>Save Changes</Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
      <h2 className="text-sm font-bold text-paper mb-4">{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      {children}
    </div>
  );
}
