"use client";

// ============================================
// Admin — Seasonal Campaign Band
// ============================================
// Lets the client change the homepage campaign copy, colour and link herself,
// with a live preview. No developer, no deploy.
//
// PROJECT_BRIEF.md: "She must be able to change the text, the colour, and the
// link herself without a developer."
// ============================================

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import ImageUploadField from "@/components/admin/ImageUploadField";

type Theme = "festive" | "rose" | "gold" | "evergreen";

interface Campaign {
  isActive: boolean;
  eyebrow: string;
  headline: string;
  subcopy: string;
  ctaText: string;
  ctaLink: string;
  theme: Theme;
  backgroundType: "colour" | "image";
  backgroundImageUrl: string;
  backgroundImageMobileUrl: string;
  showText: boolean;
  overlayOpacity: number;
}

/** A quick-start the client saved herself. */
interface SavedPreset {
  id: string;
  name: string;
  config: Partial<Campaign>;
}

/** Sizes the band is actually rendered at — see CampaignBand.tsx. */
const BG_DESKTOP_DIMS = "1600 × 600 px  (16:6 wide)";
const BG_MOBILE_DIMS = "1080 × 1350 px  (4:5 tall)";

const THEME_SWATCHES: { value: Theme; label: string; swatch: string; note: string }[] = [
  { value: "festive", label: "Festive", swatch: "#7d1f2b", note: "Diwali, weddings" },
  { value: "rose", label: "Blush Gold", swatch: "#f3e9d2", note: "Valentine's, gifting" },
  { value: "gold", label: "Gold", swatch: "#8a6a27", note: "Bridal, premium" },
  { value: "evergreen", label: "Evergreen", swatch: "#1f4d3a", note: "Rakhi, everyday" },
];

const PRESETS: { name: string; apply: Partial<Campaign> }[] = [
  {
    name: "Diwali",
    apply: {
      eyebrow: "Diwali Collection",
      headline: "Light up her Diwali",
      subcopy: "Handpicked festive pieces and gift-ready combos.",
      ctaText: "Shop Diwali",
      theme: "festive",
    },
  },
  {
    name: "Valentine's",
    apply: {
      eyebrow: "Valentine's Edit",
      headline: "Say it without words",
      subcopy: "Thoughtful pieces she will actually wear every day.",
      ctaText: "Shop gifts",
      theme: "rose",
    },
  },
  {
    name: "Rakhi",
    apply: {
      eyebrow: "Rakhi Special",
      headline: "For the sister who has everything",
      subcopy: "Gifting made easy, delivered across India.",
      ctaText: "Shop Rakhi gifts",
      theme: "evergreen",
    },
  },
  {
    name: "Bridal",
    apply: {
      eyebrow: "Bridal Collection",
      headline: "Every detail, on the biggest day",
      subcopy: "Statement sets crafted for the wedding season.",
      ctaText: "Shop bridal",
      theme: "gold",
    },
  },
];

export default function AdminCampaignPage() {
  const [form, setForm] = useState<Campaign | null>(null);
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/campaign")
      .then((r) => r.json())
      .then(setForm)
      .catch(() =>
        setMessage({ kind: "err", text: "Could not load the current campaign." })
      );

    fetch("/api/settings/campaign/presets")
      .then((r) => r.json())
      .then((d) => setSavedPresets(d.presets ?? []))
      .catch(() => {
        /* Built-in quick-starts still work without these. */
      });
  }, []);

  /** Persist the client's own quick-starts. */
  const persistPresets = async (next: SavedPreset[]) => {
    setSavedPresets(next);
    try {
      await fetch("/api/settings/campaign/presets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presets: next }),
      });
    } catch {
      setMessage({ kind: "err", text: "Could not save your quick-start." });
    }
  };

  const saveCurrentAsPreset = () => {
    if (!form) return;
    const name = window.prompt(
      "Name this quick-start (e.g. \"Navratri\", \"Summer Sale\"):",
      form.eyebrow || "My campaign"
    );
    if (!name?.trim()) return;
    if (savedPresets.length >= 24) {
      setMessage({ kind: "err", text: "You already have 24 quick-starts. Remove one first." });
      return;
    }
    persistPresets([
      ...savedPresets,
      {
        id: `preset-${Date.now()}`,
        name: name.trim().slice(0, 40),
        // Copy the look and wording, not the on/off switch: applying a
        // quick-start should never silently publish the band.
        config: {
          eyebrow: form.eyebrow,
          headline: form.headline,
          subcopy: form.subcopy,
          ctaText: form.ctaText,
          ctaLink: form.ctaLink,
          theme: form.theme,
          backgroundType: form.backgroundType,
          backgroundImageUrl: form.backgroundImageUrl,
          backgroundImageMobileUrl: form.backgroundImageMobileUrl,
          showText: form.showText,
          overlayOpacity: form.overlayOpacity,
        },
      },
    ]);
    setMessage({ kind: "ok", text: `Saved "${name.trim()}" as a quick-start.` });
  };

  const removePreset = (id: string) => {
    const p = savedPresets.find((x) => x.id === id);
    if (!p || !confirm(`Remove the "${p.name}" quick-start?`)) return;
    persistPresets(savedPresets.filter((x) => x.id !== id));
  };

  const set = <K extends keyof Campaign>(key: K, value: Campaign[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/campaign", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: data.error || "Could not save. Please try again." });
      } else {
        setForm(data);
        setMessage({
          kind: "ok",
          text: form.isActive
            ? "Saved — this is live on the homepage now."
            : "Saved — the band is switched off and hidden from the homepage.",
        });
      }
    } catch {
      setMessage({ kind: "err", text: "Network error. Check your connection and try again." });
    }
    setSaving(false);
  };

  if (!form) {
    return <p className="text-sm text-faint">Loading…</p>;
  }

  const swatch = THEME_SWATCHES.find((t) => t.value === form.theme) ?? THEME_SWATCHES[0];
  const usingImage =
    form.backgroundType === "image" && Boolean(form.backgroundImageUrl);
  // Over an image the text is always white; over a colour it depends on the swatch.
  const lightText = !usingImage && form.theme === "rose";
  const previewText = usingImage ? "#ffffff" : lightText ? "#05261a" : "#ffffff";
  const previewSub = usingImage
    ? "rgba(255,255,255,0.85)"
    : lightText
      ? "#0a3f2b"
      : "rgba(255,255,255,0.8)";

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-paper">Seasonal Campaign</h1>
        <p className="text-sm text-faint">
          The banner on your homepage. Change the words, the colour and where it
          links — it updates straight away.
        </p>
      </div>

      {/* Live preview */}
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-faint">
          Preview
        </p>
        <div
          className="relative isolate overflow-hidden rounded-xl px-6 py-8 text-center"
          style={
            usingImage
              ? undefined
              : { backgroundColor: swatch.swatch }
          }
        >
          {/* Preview the real artwork, so what she sees here is what ships. */}
          {usingImage && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={form.backgroundImageUrl}
                alt=""
                className="absolute inset-0 -z-20 h-full w-full object-cover"
              />
              {form.showText && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 bg-black"
                  style={{ opacity: form.overlayOpacity / 100 }}
                />
              )}
            </>
          )}
          {form.showText !== false || !usingImage ? (
            <>
          {form.eyebrow && (
            <p
              className="mb-2 text-[10px] font-semibold uppercase tracking-[0.28em]"
              style={{ color: previewSub }}
            >
              {form.eyebrow}
            </p>
          )}
          <p
            className="font-display text-xl leading-tight md:text-2xl"
            style={{ color: previewText }}
          >
            {form.headline || "Your headline here"}
          </p>
          {form.subcopy && (
            <p
              className="mx-auto mt-2 max-w-md text-sm"
              style={{ color: previewSub }}
            >
              {form.subcopy}
            </p>
          )}
          <span
            className="mt-4 inline-block rounded-lg px-5 py-2.5 text-sm font-semibold"
            style={{
              backgroundColor: lightText ? "#0a3f2b" : "#ffffff",
              color: usingImage ? "#1c1614" : lightText ? "#ffffff" : swatch.swatch,
            }}
          >
            {form.ctaText || "Button text"}
          </span>
            </>
          ) : (
            /* Image-only: the artwork is the whole band. Keep the preview the
               right height so she can judge it. */
            <span className="block h-24" />
          )}
        </div>
      </div>

      {/* On/off */}
      <label className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => set("isActive", e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-volt"
        />
        <span>
          <span className="block text-sm font-medium text-paper">
            Show this banner on the homepage
          </span>
          <span className="block text-xs text-faint">
            Turn it off between festivals — nothing is deleted, and the space
            closes up.
          </span>
        </span>
      </label>

      {/* Presets */}
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <p className="mb-1 text-sm font-bold text-paper">Quick start</p>
        <p className="mb-3 text-xs text-faint">
          Fills in the wording for you. You can change any of it afterwards.
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => setForm((f) => (f ? { ...f, ...p.apply } : f))}
              className="min-h-[40px] rounded-lg border border-line-strong px-4 text-xs font-semibold text-paper transition-colors hover:border-volt hover:text-volt"
            >
              {p.name}
            </button>
          ))}

          {/* The client's own quick-starts, with a remove affordance. */}
          {savedPresets.map((p) => (
            <span
              key={p.id}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-volt/40 bg-volt-dim pl-4 pr-2 text-xs font-semibold text-volt"
            >
              <button
                type="button"
                onClick={() => setForm((f) => (f ? { ...f, ...p.config } : f))}
                className="py-2"
              >
                {p.name}
              </button>
              <button
                type="button"
                onClick={() => removePreset(p.id)}
                aria-label={`Remove ${p.name}`}
                className="px-1 text-sm leading-none text-volt/60 transition-colors hover:text-danger"
              >
                ×
              </button>
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={saveCurrentAsPreset}
          className="mt-3 text-[11px] font-semibold text-muted underline underline-offset-4 transition-colors hover:text-volt"
        >
          + Save what I have now as a quick-start
        </button>
        <p className="mt-1 text-[11px] text-faint">
          Saves the current wording, colour and background so you can reuse it
          next year in one click. It does not switch the banner on.
        </p>
      </div>

      {/* Background — colour or your own artwork */}
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <p className="mb-3 text-sm font-bold text-paper">Background</p>

        <div className="mb-4 flex gap-2">
          {(["colour", "image"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => set("backgroundType", t)}
              aria-pressed={form.backgroundType === t}
              className={`min-h-[40px] flex-1 rounded-lg border-2 px-4 text-xs font-semibold transition-colors ${
                form.backgroundType === t
                  ? "border-volt bg-volt-dim text-volt"
                  : "border-line text-muted hover:border-line-strong"
              }`}
            >
              {t === "colour" ? "Solid colour" : "My own image"}
            </button>
          ))}
        </div>

        {form.backgroundType === "image" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ImageUploadField
                label="Desktop banner"
                hint={BG_DESKTOP_DIMS}
                value={form.backgroundImageUrl}
                onChange={(url) => set("backgroundImageUrl", url)}
                aspect="wide"
                fit="cover"
                outputWidth={1600}
                outputHeight={600}
              />
              <ImageUploadField
                label="Mobile banner"
                hint={`${BG_MOBILE_DIMS} — optional`}
                value={form.backgroundImageMobileUrl}
                onChange={(url) => set("backgroundImageMobileUrl", url)}
                aspect="portrait"
                fit="cover"
                outputWidth={1080}
                outputHeight={1350}
              />
            </div>

            <p className="rounded-lg border border-line bg-surface-2 p-3 text-[11px] text-muted">
              Most of your customers are on a phone. If you skip the mobile
              banner the wide one is used and gets cropped at the sides, so keep
              anything important near the middle.
            </p>

            <label className="flex items-start gap-3 rounded-lg border border-line bg-surface-2 p-3">
              <input
                type="checkbox"
                checked={form.showText}
                onChange={(e) => set("showText", e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-volt"
              />
              <span>
                <span className="block text-sm font-medium text-paper">
                  Show the wording on top of the image
                </span>
                <span className="block text-xs text-faint">
                  Turn this off if your banner already has the words designed
                  into it. The whole image then becomes the button.
                </span>
              </span>
            </label>

            {form.showText && (
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
                  Darken the image behind the text — {form.overlayOpacity}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={form.overlayOpacity}
                  onChange={(e) => set("overlayOpacity", Number(e.target.value))}
                  className="w-full accent-volt"
                />
                <p className="mt-1 text-[11px] text-faint">
                  The text is white. Raise this if your banner is light and the
                  words are hard to read.
                </p>
              </div>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {THEME_SWATCHES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => set("theme", t.value)}
              aria-pressed={form.theme === t.value}
              className={`rounded-lg border-2 p-3 text-left transition-colors ${
                form.theme === t.value ? "border-volt" : "border-line hover:border-line-strong"
              }`}
            >
              <span
                className="mb-2 block h-8 w-full rounded"
                style={{ backgroundColor: t.swatch }}
              />
              <span className="block text-xs font-semibold text-paper">{t.label}</span>
              <span className="block text-[10px] text-faint">{t.note}</span>
            </button>
          ))}
        </div>
        )}
      </div>

      {/* Wording */}
      <div className="space-y-4 rounded-xl border border-line bg-surface p-5">
        <p className="text-sm font-bold text-paper">Wording</p>

        <Field label="Small label above" hint="e.g. Diwali Collection">
          <input
            value={form.eyebrow}
            onChange={(e) => set("eyebrow", e.target.value)}
            maxLength={60}
            className="admin-input"
          />
        </Field>

        <Field label="Headline" hint="The main line people read first">
          <input
            value={form.headline}
            onChange={(e) => set("headline", e.target.value)}
            maxLength={120}
            className="admin-input"
          />
        </Field>

        <Field label="Supporting line" hint="One sentence, optional">
          <input
            value={form.subcopy}
            onChange={(e) => set("subcopy", e.target.value)}
            maxLength={200}
            className="admin-input"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Button text">
            <input
              value={form.ctaText}
              onChange={(e) => set("ctaText", e.target.value)}
              maxLength={40}
              className="admin-input"
            />
          </Field>
          <Field label="Button goes to" hint="A page on your site, e.g. /categories/combo">
            <input
              value={form.ctaLink}
              onChange={(e) => set("ctaLink", e.target.value)}
              placeholder="/shop"
              className="admin-input font-mono text-xs"
            />
          </Field>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={save} loading={saving} size="md">
          Save changes
        </Button>
        {message && (
          <span className={`text-xs ${message.kind === "ok" ? "text-volt" : "text-danger"}`}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-faint">{hint}</p>}
    </div>
  );
}
