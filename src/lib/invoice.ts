// ============================================
// Invoice Generator
// ============================================
// Generates a print-ready invoice in a new window.
// Uses browser print() for PDF export — no dependencies.
//
// Branding:
//   - Brand name and contact details (from lib/brand)
//   - Standard invoice format
// ============================================

export interface InvoiceData {
  orderId: string;
  date: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: {
    fullName: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
  };
  items: {
    name: string;
    variant: string;
    quantity: number;
    price: number; // in paise
  }[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  coupon?: string | null;
}
import { BRAND } from "@/lib/brand";

export function generateInvoice(data: InvoiceData): void {
  const invoiceWindow = window.open("", "_blank");
  if (!invoiceWindow) {
    alert("Please allow popups to download the invoice.");
    return;
  }

  const formatPrice = (paise: number) =>
    `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  const invoiceDate = new Date(data.date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const invoiceHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${data.orderId} — ${BRAND.name}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1a1a1a;
      background: #fff;
      padding: 40px;
      font-size: 13px;
      line-height: 1.5;
    }

    .invoice {
      max-width: 800px;
      margin: 0 auto;
    }

    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 24px;
      border-bottom: 3px solid #1a1a1a;
      margin-bottom: 24px;
    }

    .brand {
      display: flex;
      flex-direction: column;
    }

    .brand-name {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: 4px;
      color: #1a1a1a;
    }

    .brand-tagline {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 2px;
      color: #888;
      margin-top: 2px;
    }

    .invoice-title {
      text-align: right;
    }

    .invoice-title h1 {
      font-size: 24px;
      font-weight: 700;
      color: #1a1a1a;
      text-transform: uppercase;
      letter-spacing: 2px;
    }

    .invoice-meta {
      margin-top: 6px;
    }

    .invoice-meta p {
      font-size: 11px;
      color: #666;
    }

    .invoice-meta strong {
      color: #1a1a1a;
      font-weight: 600;
    }

    /* Info grid */
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-bottom: 32px;
    }

    .info-section h3 {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #999;
      margin-bottom: 8px;
      font-weight: 600;
    }

    .info-section p {
      font-size: 12px;
      color: #333;
      line-height: 1.6;
    }

    .info-section .name {
      font-weight: 600;
      font-size: 13px;
    }

    /* Items table */
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }

    .items-table thead th {
      background: #f5f5f5;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 1px;
      font-weight: 600;
      color: #666;
      padding: 10px 12px;
      text-align: left;
      border-bottom: 2px solid #e0e0e0;
    }

    .items-table thead th:last-child,
    .items-table thead th:nth-child(3),
    .items-table thead th:nth-child(4) {
      text-align: right;
    }

    .items-table tbody td {
      padding: 12px;
      border-bottom: 1px solid #f0f0f0;
      font-size: 12px;
      color: #333;
    }

    .items-table tbody td:last-child,
    .items-table tbody td:nth-child(3),
    .items-table tbody td:nth-child(4) {
      text-align: right;
      font-weight: 500;
    }

    .item-name {
      font-weight: 600;
      color: #1a1a1a;
    }

    .item-variant {
      font-size: 10px;
      color: #999;
      margin-top: 2px;
    }

    /* Summary */
    .summary {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 32px;
    }

    .summary-box {
      width: 280px;
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      font-size: 12px;
      color: #555;
    }

    .summary-row.discount {
      color: #16a34a;
    }

    .summary-row.total {
      border-top: 2px solid #1a1a1a;
      margin-top: 8px;
      padding-top: 12px;
      font-size: 16px;
      font-weight: 700;
      color: #1a1a1a;
    }

    /* Payment info */
    .payment-info {
      background: #f9f9f9;
      border-radius: 8px;
      padding: 16px 20px;
      margin-bottom: 32px;
    }

    .payment-info h3 {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #999;
      margin-bottom: 8px;
      font-weight: 600;
    }

    .payment-row {
      display: flex;
      gap: 24px;
      font-size: 12px;
    }

    .payment-row span:first-child {
      color: #888;
    }

    .payment-row span:last-child {
      font-weight: 600;
      color: #333;
    }

    /* Footer */
    .footer {
      text-align: center;
      padding-top: 24px;
      border-top: 1px solid #e0e0e0;
    }

    .footer p {
      font-size: 10px;
      color: #999;
      line-height: 1.8;
    }

    .footer .brand-footer {
      font-weight: 700;
      color: #1a1a1a;
      letter-spacing: 2px;
    }

    /* Print */
    @media print {
      body { padding: 20px; }
      .no-print { display: none !important; }
    }

    /* Print button */
    .print-btn {
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: #1a1a1a;
      color: #fff;
      border: none;
      padding: 12px 24px;
      border-radius: 8px;
      font-family: 'Inter', sans-serif;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .print-btn:hover { background: #333; }
  </style>
</head>
<body>
  <div class="invoice">
    <!-- Header -->
    <div class="header">
      <div class="brand">
        <div class="brand-name">${BRAND.name}</div>
        <div class="brand-tagline">${BRAND.tagline}</div>
      </div>
      <div class="invoice-title">
        <h1>Invoice</h1>
        <div class="invoice-meta">
          <p><strong>Invoice #:</strong> ${data.orderId}</p>
          <p><strong>Date:</strong> ${invoiceDate}</p>
        </div>
      </div>
    </div>

    <!-- Info -->
    <div class="info-grid">
      <div class="info-section">
        <h3>Bill To / Ship To</h3>
        <p class="name">${data.shippingAddress.fullName}</p>
        <p>${data.shippingAddress.line1}${data.shippingAddress.line2 ? `, ${data.shippingAddress.line2}` : ""}</p>
        <p>${data.shippingAddress.city}, ${data.shippingAddress.state} — ${data.shippingAddress.pincode}</p>
        <p>Phone: ${data.shippingAddress.phone}</p>
        ${data.customerEmail ? `<p>Email: ${data.customerEmail}</p>` : ""}
      </div>
      <div class="info-section" style="text-align: right;">
        <h3>From</h3>
        <p class="name">${BRAND.name}</p>
        <p>${BRAND.tagline}</p>
        <p>Email: ${BRAND.email}</p>
      </div>
    </div>

    <!-- Items -->
    <table class="items-table">
      <thead>
        <tr>
          <th style="width: 50%;">Item</th>
          <th>Qty</th>
          <th>Unit Price</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        ${data.items
          .map(
            (item) => `
        <tr>
          <td>
            <div class="item-name">${item.name}</div>
            <div class="item-variant">${item.variant}</div>
          </td>
          <td style="text-align: center;">${item.quantity}</td>
          <td style="text-align: right;">${formatPrice(item.price)}</td>
          <td style="text-align: right;">${formatPrice(item.price * item.quantity)}</td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>

    <!-- Summary -->
    <div class="summary">
      <div class="summary-box">
        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatPrice(data.subtotal)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span>${data.shipping === 0 ? "FREE" : formatPrice(data.shipping)}</span>
        </div>
        ${
          data.discount > 0
            ? `
        <div class="summary-row discount">
          <span>Discount${data.coupon ? ` (${data.coupon})` : ""}</span>
          <span>-${formatPrice(data.discount)}</span>
        </div>`
            : ""
        }
        <div class="summary-row total">
          <span>Total</span>
          <span>${formatPrice(data.total)}</span>
        </div>
      </div>
    </div>

    <!-- Payment -->
    <div class="payment-info">
      <h3>Payment Information</h3>
      <div class="payment-row">
        <span>Method:</span>
        <span>${data.paymentMethod === "cod" ? "Cash on Delivery" : "Online Payment (Razorpay)"}</span>
      </div>
      <div class="payment-row">
        <span>Status:</span>
        <span>${data.paymentStatus}</span>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p>Thank you for shopping with <span class="brand-footer">${BRAND.name}</span></p>
      <p>If you have any questions about this invoice, please contact us at ${BRAND.email}</p>
      <p style="margin-top: 8px;">© ${new Date().getFullYear()} ${BRAND.name} · All Rights Reserved</p>
    </div>
  </div>

  <button class="print-btn no-print" onclick="window.print()">
    📄 Download PDF / Print
  </button>
</body>
</html>`;

  invoiceWindow.document.write(invoiceHTML);
  invoiceWindow.document.close();
}
