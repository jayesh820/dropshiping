"use client";

// ============================================
// Admin Products List
// ============================================
// Fetches from /api/admin/products.
// ============================================

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import { formatPrice } from "@/lib/utils";

type StatusFilter = "all" | "published" | "draft";

interface Product {
  id: string;
  name: string;
  slug: string;
  image: string;
  category: string;
  price: number;
  stock: number;
  variants: number;
  reviews: number;
  isPublished: boolean;
  isFeatured: boolean;
  tags: string[];
  createdAt: string;
}

export default function AdminProductsPage() {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch("/api/admin/products")
      .then((res) => res.json())
      .then((data) => { setAllProducts(data.products || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const products = useMemo(() => {
    return allProducts.filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "published" && p.isPublished) ||
        (statusFilter === "draft" && !p.isPublished);
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter, allProducts]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === products.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  };

  const bulkAction = async (action: "publish" | "unpublish") => {
    const ids = Array.from(selectedIds);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      if (res.ok) {
        setAllProducts((prev) =>
          prev.map((p) =>
            ids.includes(p.id) ? { ...p, isPublished: action === "publish" } : p
          )
        );
        setSelectedIds(new Set());
      }
    } catch { /* ignore */ }
  };

  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!confirm(`Are you sure you want to delete ${ids.length} product(s)? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/products?ids=${ids.join(",")}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setAllProducts((prev) => prev.filter((p) => !ids.includes(p.id)));
        setSelectedIds(new Set());
      }
    } catch { /* ignore */ }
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-paper">Products</h1>
          <p className="text-sm text-faint">
            {allProducts.length} products in catalog
          </p>
        </div>
        <Button href="/admin/products/new" size="md">
          + Add Product
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full bg-surface border border-line rounded-lg px-4 py-2.5 text-sm text-paper placeholder:text-faint focus:border-volt focus:outline-none transition-colors"
          />
        </div>
        <div className="flex gap-1">
          {(["all", "published", "draft"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all capitalize ${
                statusFilter === s
                  ? "bg-volt-dim text-volt"
                  : "text-faint hover:text-paper border border-line"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk actions */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 bg-volt/5 border border-volt/20 rounded-lg px-4 py-2">
          <span className="text-xs text-volt font-semibold">
            {selectedIds.size} selected
          </span>
          <button onClick={() => bulkAction("publish")} className="text-xs text-muted hover:text-volt transition-colors">
            Publish
          </button>
          <button onClick={() => bulkAction("unpublish")} className="text-xs text-muted hover:text-orange-400 transition-colors">
            Unpublish
          </button>
          <button onClick={bulkDelete} className="text-xs text-muted hover:text-danger transition-colors">
            Delete
          </button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="text-xs text-faint hover:text-paper transition-colors ml-auto"
          >
            Clear
          </button>
        </div>
      )}

      {/* Product Table */}
      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] text-muted uppercase tracking-wider border-b border-line bg-surface-2">
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === products.length && products.length > 0}
                    onChange={toggleSelectAll}
                    className="w-3.5 h-3.5 rounded border-line-strong bg-surface-2 text-volt focus:ring-volt/40"
                  />
                </th>
                <th className="p-3">Product</th>
                <th className="p-3 hidden md:table-cell">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3 hidden lg:table-cell">Stock</th>
                <th className="p-3 hidden md:table-cell">Tags</th>
                <th className="p-3">Status</th>
                <th className="p-3 w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((product) => (
                <tr
                  key={product.id}
                  className="hover:bg-surface-2 transition-colors"
                >
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(product.id)}
                      onChange={() => toggleSelect(product.id)}
                      className="w-3.5 h-3.5 rounded border-line-strong bg-surface-2 text-volt focus:ring-volt/40"
                    />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="relative w-10 h-12 rounded-lg overflow-hidden bg-surface-2 shrink-0">
                        {product.image && (
                          <Image
                            src={product.image}
                            alt={product.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="text-xs font-semibold text-paper hover:text-volt transition-colors line-clamp-1"
                        >
                          {product.name}
                        </Link>
                        <p className="text-[10px] text-faint font-mono">
                          {product.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 hidden md:table-cell">
                    <span className="text-xs text-muted">
                      {product.category}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="text-xs font-semibold text-paper">
                      {formatPrice(product.price)}
                    </span>
                  </td>
                  <td className="p-3 hidden lg:table-cell">
                    <span className={`text-xs ${product.stock <= 5 ? "text-danger font-bold" : "text-muted"}`}>
                      {product.stock} units
                    </span>
                  </td>
                  <td className="p-3 hidden md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {product.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[9px] bg-surface-2 text-muted px-1.5 py-0.5 rounded"
                        >
                          {tag}
                        </span>
                      ))}
                      {product.tags.length > 2 && (
                        <span className="text-[9px] text-faint">
                          +{product.tags.length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    {product.isPublished ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-volt-dim text-volt">
                        Published
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface-2 text-faint">
                        Draft
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <Link
                        href={`/admin/products/${product.id}`}
                        className="p-1.5 text-faint hover:text-volt transition-colors"
                        title="Edit"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </Link>
                      <Link
                        href={`/product/${product.slug}`}
                        target="_blank"
                        className="p-1.5 text-faint hover:text-paper transition-colors"
                        title="View in store"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {products.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-sm text-faint">
              No products found matching your filters.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
