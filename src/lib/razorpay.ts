// ============================================
// Razorpay Server Instance
// ============================================
// Singleton Razorpay SDK instance for server-side API routes.
// Uses RAZORPAY_KEY_SECRET (never exposed to client).
// ============================================

import Razorpay from "razorpay";
import crypto from "crypto";

let razorpayInstance: Razorpay | null = null;

export function isRazorpayConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";
  const secret = process.env.RAZORPAY_KEY_SECRET;
  const mode = process.env.VERCEL_ENV === "production" ? "live" : "test";
  return key.startsWith(`rzp_${mode}_`) && !key.includes("placeholder") &&
    !!secret?.trim() && !secret.includes("placeholder");
}

/**
 * Get the server-side Razorpay instance.
 * Returns null if keys are not configured.
 */
export function getRazorpay(): Razorpay | null {
  if (!isRazorpayConfigured()) return null;
  if (razorpayInstance) return razorpayInstance;

  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret || keyId.includes("placeholder") || keySecret.includes("placeholder")) {
    console.warn("[Razorpay] Keys not configured — payment processing disabled.");
    return null;
  }

  razorpayInstance = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  return razorpayInstance;
}

/**
 * Verify Razorpay payment signature using HMAC SHA256.
 * This ensures the payment callback is authentic and wasn't tampered with.
 */
export function verifyPaymentSignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret || !isRazorpayConfigured()) return false;

  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(body)
    .digest("hex");

  return safeEqual(expectedSignature, razorpaySignature);
}

/**
 * Constant-time string comparison.
 *
 * A plain `===` on a signature leaks information through timing: it returns as
 * soon as two bytes differ, so an attacker can discover a valid signature byte
 * by byte. timingSafeEqual always compares the full buffer.
 */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  // timingSafeEqual throws on length mismatch, so check length first — the
  // length of a hex digest is not secret.
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verify a Razorpay WEBHOOK signature.
 *
 * Different from verifyPaymentSignature above in two important ways:
 *   • it signs the ENTIRE raw request body, not "orderId|paymentId"
 *   • it uses RAZORPAY_WEBHOOK_SECRET (set in the Razorpay dashboard when you
 *     create the webhook), NOT the API key secret
 *
 * The body must be the raw text exactly as received. Parsing and re-stringifying
 * JSON changes key order and whitespace, which breaks the signature.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || secret.includes("placeholder") || !signature || !isRazorpayConfigured()) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  return safeEqual(expected, signature);
}
