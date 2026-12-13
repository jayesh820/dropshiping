"use client";

// ============================================
// Image Gallery Component
// ============================================
// Product image gallery with main image + thumbnail strip.
// Desktop: hover zoom + lightbox on click.
// Mobile: swipe support + tap for lightbox.
//
// Interaction logic (swipe detection, zoom position,
// lightbox state) is untouched — only presentation changed.
// ============================================

import { useState, useRef, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";

interface ImageGalleryProps {
  images: string[];
  productName: string;
}

export default function ImageGallery({
  images,
  productName,
}: ImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [showLightbox, setShowLightbox] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50 });
  const [isZooming, setIsZooming] = useState(false);
  const mainImageRef = useRef<HTMLDivElement>(null);

  // Portal target — the lightbox mounts at <body> level so no
  // ancestor stacking context (sticky gallery column) can trap
  // its z-index above page chrome like the header.
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    queueMicrotask(() => {
      setPortalTarget(document.body);
    });
  }, []);

  // Lock body scroll while the lightbox is open
  useEffect(() => {
    if (showLightbox) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showLightbox]);

  // ── Touch/swipe support ──
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isSwiping = useRef(false);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = false;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const dx = Math.abs(e.touches[0].clientX - touchStartX.current);
    const dy = Math.abs(e.touches[0].clientY - touchStartY.current);
    // If horizontal movement > 10px and > vertical, it's a swipe
    if (dx > 10 && dx > dy) {
      isSwiping.current = true;
    }
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!isSwiping.current) return; // Not a swipe, let click handle it
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 40) {
      if (dx < 0 && images.length > 1) {
        // Swipe left → next
        setActiveIndex((prev) => (prev + 1) % images.length);
      } else if (dx > 0 && images.length > 1) {
        // Swipe right → prev
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    }
  }, [images.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mainImageRef.current) return;
    const rect = mainImageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPosition({ x, y });
  };

  const goToNext = () => {
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  const goToPrev = () => {
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  // Only open lightbox on deliberate tap (not swipe)
  const handleImageClick = () => {
    if (!isSwiping.current) {
      setShowLightbox(true);
    }
    isSwiping.current = false;
  };

  const navBtn =
    "flex h-10 w-10 items-center justify-center border border-paper/20 bg-bg/60 text-paper backdrop-blur-sm transition-colors active:bg-bg md:opacity-0 md:group-hover:opacity-100 hover:border-volt hover:text-volt z-10";

  if (images.length === 0) {
    return (
      <div className="flex aspect-[3/4] items-center justify-center border border-line bg-surface">
        <span className="font-display text-xs uppercase tracking-[0.2em] text-faint">
          No images available
        </span>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        {/* Main Image */}
        <div
          ref={mainImageRef}
          className="group relative aspect-[3/4] cursor-zoom-in overflow-hidden border border-line bg-surface"
          onMouseEnter={() => setIsZooming(true)}
          onMouseLeave={() => setIsZooming(false)}
          onMouseMove={handleMouseMove}
          onClick={handleImageClick}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Image
            src={images[activeIndex]}
            alt={`${productName} — Image ${activeIndex + 1}`}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className={`object-cover transition-transform duration-300 ${
              isZooming ? "scale-150" : "scale-100"
            }`}
            style={
              isZooming
                ? {
                    transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%`,
                  }
                : undefined
            }
            priority={activeIndex === 0}
            draggable={false}
          />

          {/* Navigation arrows */}
          {images.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToPrev();
                }}
                className={`absolute left-2 top-1/2 -translate-y-1/2 ${navBtn}`}
                aria-label="Previous image"
                type="button"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToNext();
                }}
                className={`absolute right-2 top-1/2 -translate-y-1/2 ${navBtn}`}
                aria-label="Next image"
                type="button"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}

          {/* Dash indicators (mobile) */}
          {images.length > 1 && (
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 md:hidden">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex(i);
                  }}
                  className={`h-1 transition-all ${
                    activeIndex === i ? "w-6 bg-volt" : "w-2 bg-paper/40"
                  }`}
                  aria-label={`Image ${i + 1}`}
                  type="button"
                />
              ))}
            </div>
          )}

          {/* Image counter (desktop) */}
          {images.length > 1 && (
            <span className="absolute bottom-3 right-3 hidden border border-line-strong bg-bg/70 px-2 py-1 font-display text-[11px] tracking-widest text-paper backdrop-blur-sm md:block">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(images.length).padStart(2, "0")}
            </span>
          )}

          {/* Zoom hint (desktop only) */}
          <span className="absolute bottom-3 left-3 hidden border border-line-strong bg-bg/70 px-2 py-1 text-[10px] uppercase tracking-wider text-muted opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 md:block">
            Click to expand
          </span>
        </div>

        {/* Thumbnail Strip */}
        {images.length > 1 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {images.map((img, index) => (
              <button
                key={index}
                onClick={() => setActiveIndex(index)}
                className={`relative h-20 w-16 shrink-0 overflow-hidden border transition-all duration-200 ${
                  activeIndex === index
                    ? "border-volt opacity-100"
                    : "border-line opacity-50 hover:opacity-90"
                }`}
                aria-label={`View image ${index + 1}`}
                aria-pressed={activeIndex === index}
                type="button"
              >
                <Image
                  src={img}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox — portaled to <body> to escape sticky-column stacking context */}
      {showLightbox &&
        portalTarget &&
        createPortal(
          <div
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-bg/95 backdrop-blur-sm"
            onClick={() => setShowLightbox(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Image lightbox"
          >
          {/* Close button */}
          <button
            onClick={() => setShowLightbox(false)}
            className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center border border-line-strong text-paper transition-colors hover:border-volt hover:text-volt"
            aria-label="Close lightbox"
            type="button"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* "Tap anywhere to close" hint on mobile */}
          <p className="absolute left-1/2 top-5 -translate-x-1/2 text-[10px] uppercase tracking-[0.25em] text-faint md:hidden">
            Tap anywhere to close
          </p>

          {/* Navigation */}
          {images.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToPrev();
                }}
                className="absolute left-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-line-strong text-paper transition-colors hover:border-volt hover:text-volt"
                aria-label="Previous image"
                type="button"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToNext();
                }}
                className="absolute right-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-line-strong text-paper transition-colors hover:border-volt hover:text-volt"
                aria-label="Next image"
                type="button"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="square" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}

          {/* Lightbox Image */}
          <div
            className="relative mx-4 aspect-[3/4] w-full max-w-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={images[activeIndex]}
              alt={`${productName} — Image ${activeIndex + 1}`}
              fill
              sizes="(max-width: 768px) 100vw, 800px"
              className="object-contain"
            />
          </div>

          {/* Counter */}
          {images.length > 1 && (
            <span className="absolute bottom-6 left-1/2 -translate-x-1/2 font-display text-sm tracking-widest text-muted">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(images.length).padStart(2, "0")}
            </span>
          )}
          </div>,
          portalTarget
        )}
    </>
  );
}
