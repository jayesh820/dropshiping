// ============================================
// Order emails — customer receipt + owner alert
// ============================================
// Two emails per order:
//   1. To the CUSTOMER — their receipt. Without this they get silence after
//      paying, which for a new brand generates immediate support load.
//   2. To the STORE OWNER — so she knows to pack something without having to
//      sit refreshing the admin panel.
//
// Both are best-effort: a failure is logged and swallowed so it can never
// break an order that has already been paid for.
//
// Inline CSS and table layout on purpose — email clients (Gmail, Outlook)
// strip <style> blocks and do not support flex/grid reliably.
// ============================================

import "server-only";
import { BRAND } from "@/lib/brand";
import { sendNotification } from "@/lib/notifications";
import { formatPrice } from "@/lib/utils";

export interface OrderEmailItem {
  productName: string;
  variantLabel?: string | null;
  quantity: number;
  unitPrice: number; // paise
}

export interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  items: OrderEmailItem[];
  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: "cod" | "online";
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  shippingPhone: string;
}

const INK = "#111111";
const MUTED = "#666666";
const LINE = "#e5e5e5";

/** Escape user-supplied text before putting it in HTML. */
function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemRows(items: OrderEmailItem[]): string {
  return items
    .map(
      (i) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid ${LINE};">
        <div style="color:${INK};font-size:14px;">${esc(i.productName)}</div>
        ${
          i.variantLabel
            ? `<div style="color:${MUTED};font-size:12px;">${esc(i.variantLabel)}</div>`
            : ""
        }
        <div style="color:${MUTED};font-size:12px;">Qty: ${i.quantity}</div>
      </td>
      <td align="right" style="padding:10px 0;border-bottom:1px solid ${LINE};color:${INK};font-size:14px;white-space:nowrap;">
        ${formatPrice(i.unitPrice * i.quantity)}
      </td>
    </tr>`
    )
    .join("");
}

function summaryRow(label: string, value: string, bold = false): string {
  return `
    <tr>
      <td style="padding:4px 0;color:${bold ? INK : MUTED};font-size:${bold ? "16px" : "13px"};font-weight:${bold ? "700" : "400"};">${label}</td>
      <td align="right" style="padding:4px 0;color:${INK};font-size:${bold ? "16px" : "13px"};font-weight:${bold ? "700" : "400"};">${value}</td>
    </tr>`;
}

function shell(inner: string): string {
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid ${LINE};">
    <tr><td style="padding:24px;">
      <div style="font-size:20px;font-weight:700;color:${INK};letter-spacing:0.5px;">${esc(BRAND.name)}</div>
      <div style="font-size:12px;color:${MUTED};margin-top:2px;">${esc(BRAND.tagline)}</div>
    </td></tr>
    <tr><td style="padding:0 24px 24px;">${inner}</td></tr>
    <tr><td style="padding:16px 24px;border-top:1px solid ${LINE};color:${MUTED};font-size:12px;">
      Questions? Reply to this email or write to
      <a href="mailto:${esc(BRAND.email)}" style="color:${INK};">${esc(BRAND.email)}</a>.
    </td></tr>
  </table>
</body></html>`;
}

/** Receipt sent to the customer. */
export function customerOrderEmail(data: OrderEmailData): string {
  const paymentLabel =
    data.paymentMethod === "cod"
      ? `Cash on Delivery — please keep ${formatPrice(data.totalAmount)} ready`
      : "Paid online";

  return shell(`
    <h1 style="margin:0 0 4px;font-size:18px;color:${INK};">Thank you for your order</h1>
    <p style="margin:0 0 16px;color:${MUTED};font-size:14px;">
      Hi ${esc(data.customerName)}, we have received your order
      <strong style="color:${INK};">${esc(data.orderNumber)}</strong>.
      We will email you again as soon as it is dispatched.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${itemRows(data.items)}
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
      ${summaryRow("Subtotal", formatPrice(data.subtotal))}
      ${data.discountAmount > 0 ? summaryRow("Discount", `− ${formatPrice(data.discountAmount)}`) : ""}
      ${summaryRow("Shipping", data.shippingAmount === 0 ? "Free" : formatPrice(data.shippingAmount))}
      ${summaryRow("Total", formatPrice(data.totalAmount), true)}
    </table>

    <div style="margin-top:20px;padding:12px;background:#fafafa;border:1px solid ${LINE};">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${MUTED};margin-bottom:6px;">Delivering to</div>
      <div style="font-size:13px;color:${INK};">${esc(data.customerName)}</div>
      <div style="font-size:13px;color:${MUTED};">${esc(data.shippingAddress)}</div>
      <div style="font-size:13px;color:${MUTED};">${esc(data.shippingCity)}, ${esc(data.shippingState)} ${esc(data.shippingPincode)}</div>
      <div style="font-size:13px;color:${MUTED};">${esc(data.shippingPhone)}</div>
      <div style="font-size:13px;color:${INK};margin-top:8px;">${paymentLabel}</div>
    </div>
  `);
}

/** Alert sent to the store owner. */
export function ownerOrderEmail(data: OrderEmailData): string {
  return shell(`
    <h1 style="margin:0 0 4px;font-size:18px;color:${INK};">New order — ${esc(data.orderNumber)}</h1>
    <p style="margin:0 0 16px;color:${MUTED};font-size:14px;">
      ${formatPrice(data.totalAmount)} ·
      ${data.paymentMethod === "cod" ? "Cash on Delivery" : "Paid online"} ·
      ${esc(data.customerName)}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${itemRows(data.items)}
    </table>

    <div style="margin-top:20px;padding:12px;background:#fafafa;border:1px solid ${LINE};">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${MUTED};margin-bottom:6px;">Ship to</div>
      <div style="font-size:13px;color:${INK};">${esc(data.customerName)} · ${esc(data.shippingPhone)}</div>
      <div style="font-size:13px;color:${MUTED};">${esc(data.shippingAddress)}</div>
      <div style="font-size:13px;color:${MUTED};">${esc(data.shippingCity)}, ${esc(data.shippingState)} ${esc(data.shippingPincode)}</div>
      <div style="font-size:13px;color:${MUTED};margin-top:6px;">${esc(data.customerEmail)}</div>
    </div>
  `);
}

/**
 * Send both order emails. Never throws — a mail failure must not break an
 * order that has already been placed and possibly paid for.
 */
export async function sendOrderEmails(data: OrderEmailData): Promise<void> {
  try {
    await sendNotification("EMAIL", {
      to: data.customerEmail,
      subject: `Order confirmed — ${data.orderNumber}`,
      html: customerOrderEmail(data),
      replyTo: BRAND.email,
    });

    // Owner copy. Skipped if it would just email the customer back.
    if (BRAND.email && BRAND.email !== data.customerEmail) {
      await sendNotification("EMAIL", {
        to: BRAND.email,
        subject: `New order ${data.orderNumber} — ${formatPrice(data.totalAmount)}`,
        html: ownerOrderEmail(data),
        replyTo: data.customerEmail,
      });
    }
  } catch (err) {
    console.error("[Notification] Order emails failed (order is unaffected)", {
      orderNumber: data.orderNumber,
      error: err,
    });
  }
}
