// ============================================
// Cloudinary delivery transforms
// ============================================
// Builds a transformed delivery URL for an image already on Cloudinary.
//
// WHY THIS EXISTS
// The admin upload pipeline letterboxes images onto a white 4:5 canvas so that
// product photos are never cropped (several client samples are marketing
// creatives with badge text baked into the edges). That is right for a product
// card, but wrong anywhere the image is DISPLAYED cropped — a category circle
// showed a white ring with a postage stamp in the middle.
//
// New uploads to those places now crop at upload time. This fixes the images
// that were ALREADY uploaded letterboxed, on delivery, with no re-upload:
//   e_trim          strips the uniform white border
//   c_fill,g_auto   crops to the subject Cloudinary detects
//
// Anything that is not a Cloudinary URL (a local /products/… seed image) is
// returned untouched, so callers can use this unconditionally.
// ============================================

const CLOUDINARY_UPLOAD_MARKER = "/image/upload/";

export interface FocalCropOptions {
  width: number;
  height: number;
  /** Strip a uniform border before cropping. On by default — that padding is
   *  exactly what this is here to remove. */
  trim?: boolean;
  /** 1-100. Cloudinary's "auto" is usually right; override for hero art. */
  quality?: number | "auto";
}

/**
 * Crop an image to fill `width` × `height`, centred on its subject.
 * Returns the input unchanged if it is not a Cloudinary upload URL.
 */
export function focalCrop(url: string, opts: FocalCropOptions): string {
  if (!url || !url.includes(CLOUDINARY_UPLOAD_MARKER)) return url;

  const { width, height, trim = true, quality = "auto" } = opts;

  const parts = [
    trim ? "e_trim" : null,
    `c_fill,g_auto,w_${Math.round(width)},h_${Math.round(height)}`,
    `q_${quality}`,
    "f_auto",
  ].filter(Boolean);

  const [prefix, rest] = url.split(CLOUDINARY_UPLOAD_MARKER);
  // Guard a malformed URL rather than producing a broken one.
  if (!rest) return url;

  return `${prefix}${CLOUDINARY_UPLOAD_MARKER}${parts.join("/")}/${rest}`;
}
