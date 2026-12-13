"use client";

// ============================================
// Star Rating Component
// ============================================
// 1–5 star display. Read-only + interactive modes,
// half-star support. API frozen. Volt fill per DESIGN.md.
// ============================================

import { useState } from "react";

interface StarRatingProps {
  rating: number; // 0-5 (supports decimals like 4.5)
  maxStars?: number;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  onChange?: (rating: number) => void;
  showValue?: boolean;
  reviewCount?: number;
}

export default function StarRating({
  rating,
  maxStars = 5,
  size = "md",
  interactive = false,
  onChange,
  showValue = false,
  reviewCount,
}: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState(0);

  const sizeClasses = {
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  const textSizeClasses = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  const displayRating = hoverRating || rating;

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {Array.from({ length: maxStars }, (_, i) => {
          const starIndex = i + 1;
          const fillPercent = Math.min(
            100,
            Math.max(0, (displayRating - i) * 100)
          );

          return (
            <button
              key={i}
              type="button"
              onClick={() => interactive && onChange?.(starIndex)}
              onMouseEnter={() => interactive && setHoverRating(starIndex)}
              onMouseLeave={() => interactive && setHoverRating(0)}
              className={`
                ${sizeClasses[size]} relative
                ${interactive ? "cursor-pointer transition-transform hover:scale-110" : "cursor-default"}
              `}
              disabled={!interactive}
              aria-label={`${starIndex} star${starIndex !== 1 ? "s" : ""}`}
            >
              {/* Empty star (background) */}
              <svg
                className={`${sizeClasses[size]} absolute inset-0 text-faint/40`}
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>

              {/* Filled star (foreground with clip) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <svg
                  className={`${sizeClasses[size]} text-volt`}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
            </button>
          );
        })}
      </div>

      {/* Rating value */}
      {showValue && (
        <span
          className={`${textSizeClasses[size]} font-bold text-paper`}
        >
          {rating.toFixed(1)}
        </span>
      )}

      {/* Review count */}
      {reviewCount !== undefined && (
        <span
          className={`${textSizeClasses[size]} uppercase tracking-wider text-muted`}
        >
          ({reviewCount})
        </span>
      )}
    </div>
  );
}
