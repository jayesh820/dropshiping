import { BRAND } from "@/lib/brand";
// ============================================
// Shared Utilities
// ============================================

/**
 * Format paise amount to INR display string.
 * 79900 → "₹799.00" or "₹799" (if no decimals needed)
 */
export function formatPrice(paise: number, showDecimals = false): string {
  const rupees = paise / 100;
  if (showDecimals) {
    return `₹${rupees.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `₹${rupees.toLocaleString("en-IN")}`;
}

/**
 * Convert rupees to paise for storage.
 * 799 → 79900
 */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Convert paise to rupees for display.
 * 79900 → 799
 */
export function toRupees(paise: number): number {
  return paise / 100;
}

/**
 * Generate a URL-safe slug from a string.
 * "Pearl Drop Jhumka" → "pearl-drop-jhumka"
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // Remove special characters
    .replace(/[\s_]+/g, "-") // Replace spaces/underscores with hyphens
    .replace(/-+/g, "-") // Collapse multiple hyphens
    .replace(/^-|-$/g, ""); // Trim leading/trailing hyphens
}

/**
 * Sanitize user input — strips HTML tags to prevent XSS.
 * For display purposes. For DB queries, Prisma parameterizes automatically.
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Validate Indian PIN code (6 digits, first digit 1-9).
 */
export function isValidPincode(pincode: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pincode);
}

/**
 * Validate Indian phone number (10 digits, starts with 6-9).
 */
export function isValidPhone(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(phone);
}

/**
 * Validate email address (basic check).
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Calculate discount percentage between original and sale price.
 * Both in paise. Returns whole number (e.g. 15 for 15% off).
 */
export function calcDiscountPercent(
  originalPaise: number,
  salePaise: number
): number {
  if (originalPaise <= 0) return 0;
  return Math.round(((originalPaise - salePaise) / originalPaise) * 100);
}

/**
 * Truncate text to a max length with ellipsis.
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + "…";
}

/**
 * Generate a human-readable order number.
 * Format: <PREFIX>-YYYYMMDD-XXXX  e.g. MJ-20260913-4821
 *
 * The prefix comes from BRAND so renaming the store renames order numbers.
 * Both order-creation routes call THIS function — previously each inlined its
 * own `Math.floor(Math.random() * 9999)` version, which could emit a 1-3 digit
 * suffix and collide on the `orderNumber @unique` constraint at checkout.
 */
export function generateOrderNumber(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000); // always 4 digits
  return `${BRAND.orderPrefix}-${date}-${rand}`;
}

/**
 * Build the display subtitle for a purchased/carted variant.
 *
 * Every axis is optional since the jewellery conversion: a single-SKU item
 * has none at all. Returns null when there is nothing to show, so callers
 * can omit the line entirely rather than rendering a stray " / ".
 *
 * e.g. { optionText: "Plating: Gold" }            -> "Plating: Gold"
 *      { size: "M", color: "Black" }              -> "M / Black"
 *      { }                                        -> null
 */
export function variantLabel(parts: {
  optionText?: string | null;
  size?: string | null;
  color?: string | null;
}): string | null {
  const joined = [parts.optionText, parts.size, parts.color]
    .filter(Boolean)
    .join(" / ");
  return joined || null;
}
