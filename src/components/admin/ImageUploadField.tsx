"use client";

// ============================================
// ImageUploadField (admin)
// ============================================
// Pick a photo from the device, normalise it in the browser, upload to
// Cloudinary, show a preview. Shared by the category form and the hero banner
// so both behave identically.
//
// Before this, category images had no UI at all and the hero was URL-only —
// the client would have had to host an image elsewhere and paste a link.
//
// `aspect` only changes the preview framing; `fit` decides whether the upload
// pipeline letterboxes (products) or crops to fill (categories, banners).
// The old behaviour
// letterboxes to 4:5 (see lib/image/normalise).
// ============================================

import { useRef, useState } from "react";
import Image from "next/image";
import { normaliseProductImage } from "@/lib/image/normalise";

interface Props {
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  /** Preview framing only. */
  aspect?: "square" | "wide" | "portrait";
  /**
   * How the image is prepared for upload.
   *
   * "contain" (default) letterboxes onto white and never crops — correct for
   * product photos.
   *
   * "cover" crops to fill the frame. Use it wherever the image is DISPLAYED
   * cropped: a letterboxed image in a category circle renders as a ring of
   * white padding around a postage stamp.
   */
  fit?: "contain" | "cover";
  /** Output frame for "cover". Defaults to the 4:5 product frame. */
  outputWidth?: number;
  outputHeight?: number;
}

const aspectClass = {
  square: "aspect-square",
  wide: "aspect-[16/7]",
  portrait: "aspect-[3/4]",
} as const;

export default function ImageUploadField({
  label,
  hint,
  value,
  onChange,
  aspect = "square",
  fit = "contain",
  outputWidth,
  outputHeight,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "working">("idle");
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setStatus("working");
    try {
      const { file: ready } = await normaliseProductImage(file, {
        fit,
        width: outputWidth,
        height: outputHeight,
      });
      const form = new FormData();
      form.append("file", ready);

      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Upload failed. Please try again.");
      } else {
        onChange(data.url);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed. Please try again."
      );
    }
    setStatus("idle");
  };

  return (
    <div>
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-faint">
        {label}
      </label>

      {value ? (
        <div className="space-y-2">
          <div
            className={`relative w-full overflow-hidden rounded-lg border border-line bg-surface-2 ${aspectClass[aspect]}`}
          >
            <Image src={value} alt="" fill sizes="400px" className="object-cover" />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="min-h-[40px] rounded-lg border border-line-strong px-3 text-xs font-semibold text-paper transition-colors hover:border-volt hover:text-volt"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              className="min-h-[40px] rounded-lg border border-line px-3 text-xs font-semibold text-muted transition-colors hover:border-danger hover:text-danger"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={status === "working"}
          className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong bg-surface-2 transition-colors hover:border-volt/60 disabled:opacity-60 ${aspectClass[aspect]}`}
        >
          {status === "working" ? (
            <span className="text-xs text-muted">Optimising &amp; uploading…</span>
          ) : (
            <>
              <svg
                className="h-6 w-6 text-faint"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16l5-5a2 2 0 013 0l4 4m-2-2 2-2a2 2 0 013 0l3 3M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
              <span className="text-xs font-semibold text-paper">
                Choose a photo
              </span>
              <span className="px-4 text-center text-[11px] text-faint">
                From your phone or computer
              </span>
            </>
          )}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />

      {error && <p className="mt-1 text-[11px] text-danger">{error}</p>}
      {hint && !error && <p className="mt-1 text-[11px] text-faint">{hint}</p>}
    </div>
  );
}
