"use client";

// ============================================
// Admin — Homepage Carousel
// ============================================
// Add, reorder, switch off and delete the sliding cards on the homepage.
//
// Replaces the single hero banner. While there are no active cards the old
// hero still shows, so the homepage is never blank mid-edit.
// ============================================

import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import ImageUploadField from "@/components/admin/ImageUploadField";

interface Card {
  id: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  link: string;
  alt: string;
  isActive: boolean;
}

/** Sizes the artwork is actually rendered at — see HeroCarousel.tsx. */
const DESKTOP_DIMS = "1600 × 600 px  (16:6 wide)";
const MOBILE_DIMS = "1080 × 1350 px  (4:5 tall)";

const newCard = (): Card => ({
  id: `card-${Date.now()}`,
  desktopImageUrl: "",
  mobileImageUrl: "",
  link: "/shop",
  alt: "",
  isActive: true,
});

export default function CarouselAdminPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [autoplaySec, setAutoplaySec] = useState(5);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/carousel")
      .then((r) => r.json())
      .then((d) => {
        setCards(d.cards ?? []);
        setAutoplaySec(Math.round((d.autoplayMs ?? 5000) / 1000));
        setLoading(false);
      })
      .catch(() => {
        setMessage({ kind: "err", text: "Could not load your cards. Refresh to try again." });
        setLoading(false);
      });
  }, []);

  const update = (i: number, patch: Partial<Card>) =>
    setCards((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const move = (i: number, dir: -1 | 1) =>
    setCards((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const remove = (i: number) => {
    if (!confirm("Remove this card from the homepage?")) return;
    setCards((prev) => prev.filter((_, idx) => idx !== i));
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/carousel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards, autoplayMs: autoplaySec * 1000 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: data.error || "Could not save. Please try again." });
      } else {
        setCards(data.cards);
        setMessage({ kind: "ok", text: "Saved — this is live on your homepage now." });
      }
    } catch {
      setMessage({ kind: "err", text: "Network error. Check your connection and try again." });
    }
    setSaving(false);
  };

  if (loading) return <p className="text-sm text-faint">Loading…</p>;

  const liveCount = cards.filter(
    (c) => c.isActive && (c.desktopImageUrl || c.mobileImageUrl)
  ).length;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-paper">Homepage Carousel</h1>
        <p className="text-sm text-faint">
          The sliding cards at the top of your homepage. Customers swipe through
          them on a phone.
        </p>
      </div>

      {/* What is actually live right now — the thing she most needs to know. */}
      <div
        className={`rounded-xl border px-4 py-3 text-xs ${
          liveCount > 0
            ? "border-line bg-surface text-muted"
            : "border-blush-deep bg-blush text-paper"
        }`}
      >
        {liveCount > 0 ? (
          <>
            <strong className="text-paper">{liveCount}</strong> card
            {liveCount === 1 ? "" : "s"} showing on your homepage.
          </>
        ) : (
          <>
            No cards are live yet, so your homepage is showing the older{" "}
            <Link href="/admin/settings/hero" className="underline">
              hero banner
            </Link>{" "}
            instead. Add a card below and it takes over automatically.
          </>
        )}
      </div>

      {/* Sizes, stated up front so she can brief a designer or size a Canva export. */}
      <div className="rounded-xl border border-line bg-surface-2 p-4 text-xs text-muted">
        <p className="mb-1 font-semibold text-paper">Image sizes to use</p>
        <p>
          <strong className="text-paper">Desktop:</strong> {DESKTOP_DIMS} — the
          wide strip shown on laptops.
        </p>
        <p>
          <strong className="text-paper">Mobile:</strong> {MOBILE_DIMS} — the
          tall version phones see. Most of your customers see this one.
        </p>
        <p className="mt-2">
          Keep important text near the middle — the edges get cropped on
          unusual screen sizes. Upload both for the best result; if you only
          upload one, it is used everywhere.
        </p>
      </div>

      {/* ── Cards ── */}
      <div className="space-y-4">
        {cards.map((card, i) => (
          <div
            key={card.id}
            className={`rounded-xl border bg-surface p-5 shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] ${
              card.isActive ? "border-line" : "border-line bg-surface-2 opacity-70"
            }`}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="rounded bg-volt-dim px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-volt">
                  Card {i + 1}
                </span>
                {!card.isActive && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-faint">
                    Hidden
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="text-xs font-semibold text-muted transition-colors hover:text-paper disabled:opacity-30"
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  onClick={() => move(i, 1)}
                  disabled={i === cards.length - 1}
                  className="text-xs font-semibold text-muted transition-colors hover:text-paper disabled:opacity-30"
                  aria-label="Move down"
                >
                  ↓
                </button>
                <button
                  onClick={() => update(i, { isActive: !card.isActive })}
                  className="text-[11px] font-semibold text-muted transition-colors hover:text-paper"
                >
                  {card.isActive ? "Hide" : "Show"}
                </button>
                <button
                  onClick={() => remove(i)}
                  className="text-[11px] font-semibold text-danger transition-colors hover:opacity-70"
                >
                  Remove
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ImageUploadField
                label="Desktop image"
                hint={DESKTOP_DIMS}
                value={card.desktopImageUrl}
                onChange={(url) => update(i, { desktopImageUrl: url })}
                aspect="wide"
                fit="cover"
                outputWidth={1600}
                outputHeight={600}
              />
              <ImageUploadField
                label="Mobile image"
                hint={MOBILE_DIMS}
                value={card.mobileImageUrl}
                onChange={(url) => update(i, { mobileImageUrl: url })}
                aspect="portrait"
                fit="cover"
                outputWidth={1080}
                outputHeight={1350}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
                  Where it links to
                </label>
                <input
                  value={card.link}
                  onChange={(e) => update(i, { link: e.target.value })}
                  placeholder="/shop"
                  className="admin-input"
                />
                <p className="mt-1 text-[11px] text-faint">
                  e.g. <code>/shop</code>, <code>/categories/jhumkas</code>, or{" "}
                  <code>/product/emerald-bell-jhumka</code>
                </p>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
                  Describe the image
                </label>
                <input
                  value={card.alt}
                  onChange={(e) => update(i, { alt: e.target.value })}
                  placeholder="Diwali sale — up to 40% off"
                  className="admin-input"
                />
                <p className="mt-1 text-[11px] text-faint">
                  Read aloud to customers using a screen reader, and shown if
                  the image fails to load.
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {cards.length === 0 && (
        <p className="rounded-xl border border-dashed border-line-strong p-8 text-center text-sm text-faint">
          No cards yet. Add your first one below.
        </p>
      )}

      <Button
        variant="secondary"
        size="md"
        onClick={() => setCards((prev) => [...prev, newCard()])}
        disabled={cards.length >= 12}
      >
        + Add card
      </Button>
      {cards.length >= 12 && (
        <p className="text-[11px] text-faint">
          That is the maximum of 12 cards. Remove one to add another.
        </p>
      )}

      {/* ── Timing ── */}
      <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)]">
        <h2 className="mb-3 text-sm font-bold text-paper">Slide timing</h2>
        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
          Seconds per card
        </label>
        <input
          type="number"
          min={0}
          max={30}
          value={autoplaySec}
          onChange={(e) => setAutoplaySec(Number(e.target.value))}
          className="admin-input max-w-[160px]"
        />
        <p className="mt-1 text-[11px] text-faint">
          Set to <strong>0</strong> to stop sliding automatically — customers
          then swipe through at their own pace. Sliding always pauses while
          someone is touching or hovering a card.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={save} loading={saving} size="md">
          Save changes
        </Button>
        {message && (
          <span
            className={`text-xs ${message.kind === "ok" ? "text-volt" : "text-danger"}`}
          >
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}
