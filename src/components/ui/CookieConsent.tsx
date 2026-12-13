"use client";

// ============================================
// Cookie Consent Banner
// ============================================
// LOGIC FROZEN: consent key ("tryrix-cookie-consent"),
// accept/decline persistence, 1.5s show delay.
// ============================================

import { useState, useEffect } from "react";
import Link from "next/link";

// NOTE: the `tryrix_*` localStorage keys below are DELIBERATELY unchanged.
// They are opaque browser-storage identifiers, never shown to a customer.
// Renaming them would silently discard every existing cart / saved address
// on the next visit. They are not branding — leave them.
const CONSENT_KEY = "tryrix-cookie-consent";

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show banner only if user hasn't accepted yet
    const consent = localStorage.getItem(CONSENT_KEY);
    if (!consent) {
      // Small delay to avoid layout shift on page load
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  function handleAccept() {
    localStorage.setItem(CONSENT_KEY, "accepted");
    setVisible(false);
  }

  function handleDecline() {
    localStorage.setItem(CONSENT_KEY, "declined");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="animate-fade-in fixed right-0 bottom-0 z-50 p-3 max-w-[390px]">
      <div className="mx-auto flex max-w-4xl flex-col items-start gap-4 border border-line-strong bg-bg p-4 shadow-hard-sm md:p-5 rounded-lg">
        <p className="flex-1 text-sm leading-relaxed text-muted">
          We use cookies for sign-in and your shopping preferences. Read our{" "}
          <Link
            href="/privacy"
            className="font-semibold text-volt underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={handleDecline}
            className="border border-line-strong px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-muted transition-colors hover:border-paper hover:text-paper"
          >
            Decline
          </button>
          <button
            onClick={handleAccept}
            className="border border-volt bg-volt px-5 py-2.5 text-xs font-bold uppercase tracking-[0.15em] text-bg transition-transform active:translate-y-0.5"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
