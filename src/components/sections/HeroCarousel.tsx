"use client";

// ============================================
// Homepage Hero Carousel
// ============================================
// Sliding promotional cards, client-managed at /admin/settings/carousel.
// Replaces the single static hero (GIVA-style).
//
// Behaviour decisions, all driven by "99% of users come from smartphones":
//   - Swipeable by touch, because on a phone that is how people expect to move
//     a carousel — arrows are a desktop affordance.
//   - Auto-advance PAUSES on hover, on touch, and when the tab is hidden. A
//     carousel that slides while you are reading it is actively hostile.
//   - Respects prefers-reduced-motion: no auto-advance at all for users who
//     have asked the OS for less movement.
//   - Renders NOTHING if there are no active cards, so the homepage falls back
//     to the old hero rather than showing an empty band.
// ============================================

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CarouselCard } from "@/app/api/settings/carousel/route";

interface Props {
  cards: CarouselCard[];
  autoplayMs: number;
}

export default function HeroCarousel({ cards, autoplayMs }: Props) {
  const active = cards.filter(
    (c) => c.isActive && (c.desktopImageUrl || c.mobileImageUrl)
  );

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  // Guards against the scroll handler fighting a programmatic scroll.
  const isProgrammatic = useRef(false);

  const count = active.length;

  const goTo = useCallback((i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = (i + track.children.length) % track.children.length;
    isProgrammatic.current = true;
    track.scrollTo({ left: track.clientWidth * clamped, behavior: "smooth" });
    setIndex(clamped);
    // Release the guard after the smooth scroll settles.
    window.setTimeout(() => {
      isProgrammatic.current = false;
    }, 450);
  }, []);

  // ── Auto-advance ──
  useEffect(() => {
    if (count <= 1 || autoplayMs <= 0 || paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const t = window.setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % count;
        const track = trackRef.current;
        if (track) {
          isProgrammatic.current = true;
          track.scrollTo({
            left: track.clientWidth * next,
            behavior: "smooth",
          });
          window.setTimeout(() => {
            isProgrammatic.current = false;
          }, 450);
        }
        return next;
      });
    }, autoplayMs);
    return () => window.clearInterval(t);
  }, [count, autoplayMs, paused]);

  // Don't animate a carousel nobody is looking at.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Keep the dots in step when the user swipes by hand.
  const onScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || isProgrammatic.current) return;
    const i = Math.round(track.scrollLeft / track.clientWidth);
    setIndex((prev) => (prev === i ? prev : i));
  }, []);

  // No cards → render nothing; the homepage shows its fallback hero.
  if (count === 0) return null;

  return (
    <section
      aria-label="Promotions"
      aria-roledescription="carousel"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
      >
        {active.map((card, i) => {
          const desktop = card.desktopImageUrl || card.mobileImageUrl;
          const mobile = card.mobileImageUrl || card.desktopImageUrl;
          return (
            <div
              key={card.id}
              className="w-full shrink-0 snap-start"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
            >
              <Link
                href={card.link || "/shop"}
                className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-volt"
              >
                {/* Two crops: a tall one for phones, a wide one above sm.
                    One wide banner scaled onto a 390px screen leaves the
                    subject tiny and the text unreadable. */}
                <span className="relative block aspect-[4/5] w-full sm:hidden">
                  <Image
                    src={mobile}
                    alt={card.alt}
                    fill
                    priority={i === 0}
                    sizes="100vw"
                    className="object-cover"
                  />
                </span>
                <span className="relative hidden aspect-[16/6] w-full sm:block">
                  <Image
                    src={desktop}
                    alt={card.alt}
                    fill
                    priority={i === 0}
                    sizes="100vw"
                    className="object-cover"
                  />
                </span>
              </Link>
            </div>
          );
        })}
      </div>

      {/* Dots — hidden for a single card, where they would be noise.
          The gradient guarantees they stay visible over light artwork. */}
      {count > 1 && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent"
          />
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2">
          {active.map((card, i) => (
            <button
              key={card.id}
              onClick={() => goTo(i)}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === index ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
        </>
      )}

      {/* Arrows — desktop only; on a phone the swipe is the control. */}
      {count > 1 && (
        <>
          <CarouselArrow side="left" onClick={() => goTo(index - 1)} />
          <CarouselArrow side="right" onClick={() => goTo(index + 1)} />
        </>
      )}
    </section>
  );
}

function CarouselArrow({
  side,
  onClick,
}: {
  side: "left" | "right";
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={side === "left" ? "Previous slide" : "Next slide"}
      className={`absolute top-1/2 hidden -translate-y-1/2 rounded-full bg-surface/85 p-2 text-paper shadow-sm backdrop-blur transition-colors hover:bg-surface sm:block ${
        side === "left" ? "left-3" : "right-3"
      }`}
    >
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d={side === "left" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"}
        />
      </svg>
    </button>
  );
}
