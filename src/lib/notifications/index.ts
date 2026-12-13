// ============================================
// Notifications — transactional email
// ============================================
// Sends via the Resend REST API directly (one fetch call) rather than adding
// the `resend` SDK — no new dependency for what is a single HTTP POST.
//
// DESIGN RULE: sending email must NEVER break an order.
// Every send is wrapped so a failure is logged and swallowed. A customer who
// paid must get their order recorded even if the mail provider is down; the
// email is a courtesy, the order is the transaction.
//
// Local dev: Supabase ships Mailpit at http://127.0.0.1:54424 — but that only
// catches Supabase's own auth mail, not ours. Without RESEND_API_KEY we log
// the email to the console instead of sending, so the flow is still testable.
// ============================================

import "server-only";
import { BRAND } from "@/lib/brand";

export type NotificationChannel = "EMAIL";

export interface NotificationPayload {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

/**
 * Send a notification. Returns success/failure but never throws —
 * callers are order paths and must not fail because of email.
 */
export async function sendNotification(
  channel: NotificationChannel,
  payload: NotificationPayload
): Promise<{ success: boolean; error?: string }> {
  switch (channel) {
    case "EMAIL":
      return sendEmail(payload);
    default:
      console.warn(`[Notification] Channel "${channel}" not implemented`);
      return { success: false, error: `Channel "${channel}" not supported` };
  }
}

async function sendEmail(
  payload: NotificationPayload
): Promise<{ success: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || `${BRAND.name} <${BRAND.email}>`;

  // No key configured (local dev): log instead of sending, so the flow can
  // still be exercised end to end without a provider account.
  if (!apiKey || apiKey.includes("placeholder")) {
    console.log("[Notification] (not sent — RESEND_API_KEY unset)", {
      to: payload.to,
      subject: payload.subject,
    });
    return { success: true };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[Notification] Resend rejected the email", {
        status: res.status,
        to: payload.to,
        subject: payload.subject,
        detail: detail.slice(0, 300),
      });
      return { success: false, error: `Resend ${res.status}` };
    }

    return { success: true };
  } catch (err) {
    console.error("[Notification] Email send threw", {
      to: payload.to,
      subject: payload.subject,
      error: err,
    });
    return { success: false, error: String(err) };
  }
}
