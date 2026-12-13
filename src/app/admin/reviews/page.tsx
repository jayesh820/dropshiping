"use client";

// ============================================
// Admin: Reviews Moderation
// ============================================

import { useState, useEffect } from "react";

interface Review {
  id: string;
  product: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  date: string;
  status: string;
  verified: boolean;
}

type Tab = "PENDING" | "APPROVED" | "REJECTED" | "all";

export default function AdminReviewsPage() {
  const [tab, setTab] = useState<Tab>("PENDING");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/reviews")
      .then((res) => res.json())
      .then((data) => { setReviews(data.reviews || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = reviews.filter((r) => tab === "all" || r.status === tab);

  const updateStatus = async (id: string, status: "APPROVED" | "REJECTED") => {
    await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId: id, status }),
    });
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
  };

  const pendingCount = reviews.filter((r) => r.status === "PENDING").length;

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
        <h1 className="text-2xl font-bold text-paper">Reviews</h1>
        <p className="text-sm text-faint">
          {pendingCount} pending review{pendingCount !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1">
        {(["PENDING", "APPROVED", "REJECTED", "all"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all capitalize ${
              tab === t
                ? "bg-volt-dim text-volt"
                : "text-faint hover:text-paper border border-line"
            }`}
          >
            {t === "all" ? "All" : t.charAt(0) + t.slice(1).toLowerCase()}
            {t === "PENDING" && pendingCount > 0 && (
              <span className="ml-1.5 bg-volt text-black text-[9px] px-1.5 py-0.5 rounded-full font-bold">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Review Cards */}
      <div className="space-y-3">
        {filtered.map((review) => (
          <div
            key={review.id}
            className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5 hover:border-line-strong transition-colors"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-paper">
                    {review.author}
                  </span>
                  {review.verified && (
                    <span className="text-[9px] bg-volt-dim text-volt px-1.5 py-0.5 rounded-full">Verified</span>
                  )}
                  <span className="text-faint">·</span>
                  <span className="text-[10px] text-faint">
                    {new Date(review.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </span>
                </div>
                <p className="text-xs text-muted mb-2">
                  on{" "}
                  <span className="text-paper font-medium">
                    {review.product}
                  </span>
                </p>

                {/* Stars */}
                <div className="flex gap-0.5 mb-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <svg
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < review.rating ? "text-volt" : "text-faint"
                      }`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>

                {review.title && <p className="text-sm text-paper font-medium mb-1">{review.title}</p>}
                <p className="text-sm text-paper">{review.body}</p>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-1.5 shrink-0">
                {review.status === "PENDING" && (
                  <>
                    <button
                      onClick={() => updateStatus(review.id, "APPROVED")}
                      className="px-3 py-1.5 text-[10px] font-semibold bg-volt-dim text-volt rounded-lg hover:bg-volt-dim transition-colors"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => updateStatus(review.id, "REJECTED")}
                      className="px-3 py-1.5 text-[10px] font-semibold bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-colors"
                    >
                      Reject
                    </button>
                  </>
                )}
                {review.status === "APPROVED" && (
                  <span className="text-[10px] font-semibold text-volt px-2 py-0.5 bg-volt-dim rounded-full text-center">
                    ✓ Approved
                  </span>
                )}
                {review.status === "REJECTED" && (
                  <span className="text-[10px] font-semibold text-danger px-2 py-0.5 bg-danger/10 rounded-full text-center">
                    ✗ Rejected
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="py-12 text-center text-sm text-faint">
            No reviews in this category.
          </div>
        )}
      </div>
    </div>
  );
}
