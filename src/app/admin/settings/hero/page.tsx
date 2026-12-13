"use client";

import Image from "next/image";
import ImageUploadField from "@/components/admin/ImageUploadField";

// ============================================
// Admin: Hero Banner Management
// ============================================
// Admin can change hero images, headline, and CTA.
// Saves to database via /api/settings/hero.
// ============================================

import { useState, useEffect } from "react";
import Button from "@/components/ui/Button";

interface HeroConfig {
  desktopImageUrl: string;
  mobileImageUrl: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  ctaLink: string;
}

const DEFAULT_CONFIG: HeroConfig = {
  desktopImageUrl: "",
  mobileImageUrl: "",
  headline: "Small details.\nBig impact.",
  subheadline: "Explore handpicked accessories, everyday favourites and gifts worth keeping.",
  ctaText: "Shop the collection",
  ctaLink: "/shop",
};

export default function HeroManagementPage() {
  const [config, setConfig] = useState<HeroConfig>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load hero config from database
  useEffect(() => {
    fetch("/api/settings/hero")
      .then((res) => res.json())
      .then((data) => {
        setConfig({ ...DEFAULT_CONFIG, ...data });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/hero", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch { /* ignore */ }
    setSaving(false);
  };

  const handleReset = async () => {
    setConfig(DEFAULT_CONFIG);
    setSaving(true);
    try {
      await fetch("/api/settings/hero", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(DEFAULT_CONFIG),
      });
    } catch { /* ignore */ }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-paper">Hero Banner</h1>
        <p className="text-sm text-faint">
          Manage the homepage hero section images and text
        </p>
      </div>

      {/* Desktop Hero */}
      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <h2 className="text-sm font-bold text-paper mb-3">
          Desktop Hero Image
        </h2>
        <p className="text-[10px] text-faint mb-3">
          Shown behind the hero text on tablets and computers. Landscape works best.
        </p>
        <div className="mb-3">
          <ImageUploadField
            label="Desktop image"
            hint="Choose a photo from your device — it is optimised automatically."
            value={config.desktopImageUrl}
            onChange={(url) => setConfig({ ...config, desktopImageUrl: url })}
            aspect="wide"
          />
        </div>
        {config.desktopImageUrl && (
          <div className="relative aspect-[2.4/1] rounded-lg overflow-hidden bg-surface-2 border border-line-strong">
            <Image
              src={config.desktopImageUrl}
              alt="Desktop hero preview"
              fill
              sizes="(max-width: 1024px) 100vw, 440px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent flex items-center p-8">
              <div>
                <p className="text-xl font-bold text-paper whitespace-pre-line">{config.headline}</p>
                <p className="text-xs text-paper mt-2 max-w-sm">{config.subheadline}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Hero */}
      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5">
        <h2 className="text-sm font-bold text-paper mb-3">
          Mobile Hero Image
        </h2>
        <p className="text-[10px] text-faint mb-3">
          Shown on phones — where almost all of your visitors are.
        </p>
        <div className="mx-auto mb-3 max-w-[220px]">
          <ImageUploadField
            label="Mobile image"
            hint="Portrait works best. Optional — the desktop image is used if this is empty."
            value={config.mobileImageUrl}
            onChange={(url) => setConfig({ ...config, mobileImageUrl: url })}
            aspect="portrait"
          />
        </div>
        {config.mobileImageUrl && (
          <div className="relative w-48 aspect-[3/4] rounded-lg overflow-hidden bg-surface-2 border border-line-strong mx-auto">
            <Image
              src={config.mobileImageUrl}
              alt="Mobile hero preview"
              fill
              sizes="192px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-4">
              <p className="text-sm font-bold text-paper whitespace-pre-line">{config.headline}</p>
            </div>
          </div>
        )}
      </div>

      {/* Hero Text */}
      <div className="bg-surface border border-line rounded-xl shadow-[0_1px_2px_rgba(28,22,20,0.04),0_1px_12px_rgba(28,22,20,0.03)] p-5 space-y-4">
        <h2 className="text-sm font-bold text-paper">Hero Text & CTA</h2>
        <div>
          <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">Headline</label>
          <textarea
            value={config.headline}
            onChange={(e) => setConfig({ ...config, headline: e.target.value })}
            rows={2}
            className="admin-input resize-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">Subheadline</label>
          <input
            value={config.subheadline}
            onChange={(e) => setConfig({ ...config, subheadline: e.target.value })}
            className="admin-input"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">CTA Button Text</label>
            <input
              value={config.ctaText}
              onChange={(e) => setConfig({ ...config, ctaText: e.target.value })}
              className="admin-input"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-faint uppercase tracking-wider mb-1">CTA Link</label>
            <input
              value={config.ctaLink}
              onChange={(e) => setConfig({ ...config, ctaLink: e.target.value })}
              className="admin-input"
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} size="md" loading={saving}>
          {saved ? "✓ Saved!" : "Save Changes"}
        </Button>
        <Button variant="secondary" size="md" onClick={handleReset} loading={saving}>
          Reset to Default
        </Button>
      </div>
    </div>
  );
}
