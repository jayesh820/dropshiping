// ============================================
// Client-side image normalisation
// ============================================
// Runs in the browser BEFORE upload, so Cloudinary only ever stores a
// consistent, bounded image. No dependency, no server CPU cost.
//
// WHY (measured across the client's 24 sample photos):
//   aspect ratios  0.75 ×18, 1.25 ×3, 1.0 ×2, 0.8 ×1   — four different shapes
//   widths         384px … 1402px                      — a 3.6× spread
// Unnormalised, the shop grid renders ragged and the small files are too
// low-res for PDP zoom.
//
// LETTERBOX, NEVER CROP: several of the client's photos are marketing
// creatives with branding and badge text baked into the edges — a centre-crop
// would slice them. Padding to 4:5 on white keeps every image intact, matches
// the dominant ratio (18 of 24), and suits the portrait product cards of the
// Giva reference.
// ============================================

export const TARGET_WIDTH = 1200;
export const TARGET_HEIGHT = 1500; // 4:5 portrait
export const MAX_LONG_EDGE = 1400;
export const JPEG_QUALITY = 0.82;

export interface NormaliseResult {
  file: File;
  width: number;
  height: number;
  originalBytes: number;
  bytes: number;
}

/** Browsers that can encode WebP get a smaller file for the same quality. */
function supportsWebp(): boolean {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

/**
 * Fit an image onto a 4:5 white canvas without cropping.
 * Images already smaller than the target are padded, never upscaled — blowing
 * a 384px photo up to 1200px just produces a blurry 1200px photo.
 */
export interface NormaliseOptions {
  /**
   * "contain" (default) letterboxes onto a white canvas and never crops —
   * right for product photos, where slicing a marketing creative's baked-in
   * badge text would ruin it.
   *
   * "cover" fills the frame and crops the overflow — required anywhere the
   * image is DISPLAYED cropped (category circles, carousel cards, campaign
   * banners). Letterboxing there produces a frame of white padding with a
   * postage stamp in the middle, which is exactly what it looks like.
   */
  fit?: "contain" | "cover";
  /** Output frame. Defaults to the 4:5 product frame. */
  width?: number;
  height?: number;
}

export async function normaliseProductImage(
  file: File,
  options: NormaliseOptions = {}
): Promise<NormaliseResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (JPG, PNG or WebP).");
  }

  const fit = options.fit ?? "contain";
  const frameW = options.width ?? TARGET_WIDTH;
  const frameH = options.height ?? TARGET_HEIGHT;

  const img = await loadImage(file);

  // "contain" never enlarges (blowing a 384px photo up to 1200px just yields a
  // blurry 1200px photo). "cover" MUST fill the frame, so it is allowed to
  // upscale — a gap would otherwise show as a hard edge in a circle or banner.
  const scale =
    fit === "cover"
      ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight)
      : Math.min(frameW / img.naturalWidth, frameH / img.naturalHeight, 1);

  const drawW = Math.round(img.naturalWidth * scale);
  const drawH = Math.round(img.naturalHeight * scale);

  let canvasW = frameW;
  let canvasH = frameH;

  // Guard the long edge for unusually large originals (DSLR uploads).
  const longEdge = Math.max(canvasW, canvasH);
  if (longEdge > MAX_LONG_EDGE) {
    const shrink = MAX_LONG_EDGE / longEdge;
    canvasW = Math.round(canvasW * shrink);
    canvasH = Math.round(canvasH * shrink);
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process this image.");

  // White ground — product photography reads better letterboxed on white than
  // on transparency (which renders black in most PDF/print paths).
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const scaleToCanvas = Math.min(canvasW / frameW, canvasH / frameH);
  const finalW = Math.round(drawW * scaleToCanvas);
  const finalH = Math.round(drawH * scaleToCanvas);

  ctx.drawImage(
    img,
    Math.round((canvasW - finalW) / 2),
    Math.round((canvasH - finalH) / 2),
    finalW,
    finalH
  );

  const mime = supportsWebp() ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, JPEG_QUALITY)
  );

  if (!blob) throw new Error("Could not process this image. Please try another file.");

  const ext = mime === "image/webp" ? "webp" : "jpg";
  const base = file.name.replace(/\.[^.]+$/, "") || "product";
  const normalised = new File([blob], `${base}.${ext}`, { type: mime });

  return {
    file: normalised,
    width: canvasW,
    height: canvasH,
    originalBytes: file.size,
    bytes: normalised.size,
  };
}
