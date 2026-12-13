// ============================================
// Cloudinary Image Upload API
// ============================================
// POST — Upload image to Cloudinary from device
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Cloudinary is not configured" },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // ── Server-side backstop ──
    // Images are normalised in the browser before upload, but that path is
    // trivially bypassed, so the limits are enforced here too.
    const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
    if (!ALLOWED.includes(file.type)) {
      return NextResponse.json(
        { error: "Please upload a JPG, PNG or WebP image." },
        { status: 415 }
      );
    }

    const MAX_BYTES = 8 * 1024 * 1024; // 8MB
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        {
          error: `That image is ${(file.size / 1024 / 1024).toFixed(1)}MB. Please use one under 8MB.`,
        },
        { status: 413 }
      );
    }

    // Convert file to base64 for Cloudinary upload
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64 = `data:${file.type};base64,${buffer.toString("base64")}`;

    // Generate signature for signed upload
    const timestamp = Math.round(Date.now() / 1000);
    const crypto = await import("crypto");
    // NOTE: every signed param must appear in the signature string, in
    // alphabetical order, and be sent in the form below — or Cloudinary 401s.
    //
    // `quality` is deliberately NOT here: it is a DELIVERY transformation, not
    // an upload parameter. Including it made Cloudinary reject every upload
    // ("Invalid Signature… String to sign - 'folder=products&timestamp=…'").
    // Compression already happens in the browser (lib/image/normalise), and
    // delivery-time quality belongs on the URL, not the upload.
    const signature = crypto
      .createHash("sha256")
      .update(`folder=products&timestamp=${timestamp}${apiSecret}`)
      .digest("hex");

    // Upload to Cloudinary
    const uploadForm = new FormData();
    uploadForm.append("file", base64);
    uploadForm.append("api_key", apiKey);
    uploadForm.append("timestamp", timestamp.toString());
    uploadForm.append("signature", signature);
    uploadForm.append("folder", "products");

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      { method: "POST", body: uploadForm }
    );

    const data = await res.json();

    if (!res.ok) {
      console.error("[Cloudinary] Upload failed:", data);
      return NextResponse.json(
        { error: data.error?.message || "Upload failed" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      url: data.secure_url,
      publicId: data.public_id,
      width: data.width,
      height: data.height,
    });
  } catch (err) {
    console.error("[Cloudinary] Error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
