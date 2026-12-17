// ============================================
// Razorpay Webhook — server-to-server payment truth
// ============================================
// POST /api/webhooks/razorpay
//
// WHY THIS EXISTS
// The browser callback (api/payments/verify) only runs if the customer's
// browser makes it back from the Razorpay popup. If they close the tab, lose
// signal, or the redirect fails, the money is captured at Razorpay while the
// order sits PENDING forever — invisible to the customer AND the store owner.
// This endpoint is the safety net: Razorpay calls it directly, and retries
// until it gets a 2xx.
//
// SECURITY
//   • Signature is verified against the RAW body using RAZORPAY_WEBHOOK_SECRET
//     (a different secret from the API key). An unverified request is rejected
//     before anything is read from it — the payload is attacker-controlled.
//   • No auth check: Razorpay is not a logged-in user. The signature IS the
//     authentication.
//
// IDEMPOTENCY
// Razorpay retries on any non-2xx, and the browser path may confirm the same
// order first. confirmRazorpayOrder() is idempotent via a conditional update,
// so stock is never deducted twice.
//
// STATUS CODES MATTER HERE
//   200 → Razorpay stops retrying. Return this once we have safely handled the
//         event, INCLUDING when it was already processed.
//   4xx → bad signature / malformed. Retrying will not help.
//   5xx → we failed transiently. Razorpay SHOULD retry, so return this on an
//         unexpected error rather than swallowing it.
// ============================================

import { processOrder } from "@/lib/cj/orders";
import { enabled } from "@/lib/cj/client";
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyWebhookSignature } from "@/lib/razorpay";
import {
  confirmRazorpayOrder,
  markRazorpayOrderFailed,
} from "@/lib/payments/confirm";
import { recordExternalRefund } from "@/lib/payments/refund";

/** Minimal shape of the Razorpay webhook payload we rely on. */
interface RazorpayWebhookBody {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        status?: string;
        amount?: number;
        currency?: string;
        error_description?: string;
        amount_refunded?: number;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        notes?:{requestId?:string;reason?:string};
        amount?: number;
      };
    };
  };
}

export async function POST(request: NextRequest) {
  // The signature covers the exact bytes received. Read as text and never
  // JSON.parse-then-restringify before verifying — that changes key order and
  // whitespace and would break an otherwise valid signature.
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    console.error(
      "[Webhook] RAZORPAY_WEBHOOK_SECRET is not set — cannot verify webhooks. " +
        "Set it from the Razorpay dashboard (Settings → Webhooks)."
    );
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 500 }
    );
  }

  if (!verifyWebhookSignature(rawBody, signature)) {
    // Do NOT log the body — it is unverified and attacker-controlled.
    console.error("[Webhook] Rejected: invalid signature", {
      hasSignature: Boolean(signature),
      bodyBytes: rawBody.length,
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // ── Signature verified: the payload can now be trusted ──
  let body: RazorpayWebhookBody;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const event = body.event ?? "";
  const payment = body.payload?.payment?.entity;
  const refundEntity=body.payload?.refund?.entity;
  const refundPayment=event.startsWith("refund.")?refundEntity?.payment_id:undefined;
  const razorpayPaymentId = payment?.id ?? refundPayment;
  const razorpayOrderId = payment?.order_id ?? (refundPayment ? (await prisma.order.findFirst({where:{razorpayPaymentId:refundPayment},select:{razorpayOrderId:true}}))?.razorpayOrderId : undefined);

  if (!razorpayOrderId || !razorpayPaymentId) {
    // An event we do not act on (refunds, settlements, subscriptions…).
    // 200 so Razorpay stops retrying something we deliberately ignore.
    console.log("[Webhook] Ignoring event without payment ids", { event });
    return NextResponse.json({ received: true, ignored: event });
  }

  try {
    switch (event) {
      case "payment.captured":
      case "order.paid": {
        if (payment?.status !== "captured" || payment.currency !== "INR" ||
            typeof payment.amount !== "number") {
          return NextResponse.json({ error: "Missing captured INR payment" }, { status: 400 });
        }
        const result = await confirmRazorpayOrder({
          amount: payment.amount,
          razorpayOrderId,
          razorpayPaymentId,
          source: "webhook",
        });

        if (result.status === "mismatch") {
          return NextResponse.json({ error: "Payment requires review" }, { status: 409 });
        }
        if (result.status === "not_found") {
          // The order genuinely is not ours, or create-order never committed.
          // Loud, because money moved and we have nothing to attach it to.
          console.error(
            "[Webhook] CAPTURED PAYMENT WITH NO MATCHING ORDER — manual reconciliation required.",
            { event, razorpayOrderId, razorpayPaymentId }
          );
          // 200: retrying will not make the order appear.
          return NextResponse.json({ received: true, matched: false });
        }

    if(enabled() && result.status==="confirmed") after(()=>processOrder(result.orderId));
        return NextResponse.json({
          received: true,
          orderNumber: result.orderNumber,
          outcome: result.status, // "confirmed" | "already_processed"
        });
      }

      // A refund made directly in the Razorpay dashboard (rather than through
      // our admin) must still be reflected here, or the store owner sees an
      // order marked paid for money she has already returned.
      case "refund.failed": {
        if(!refundEntity?.id || refundPayment!==razorpayPaymentId)return NextResponse.json({error:"Invalid refund"},{status:400});
        const linked=await prisma.order.findUnique({where:{razorpayOrderId,razorpayPaymentId}});
        const requestId=refundEntity.notes?.requestId;
        if(linked)await prisma.auditLog.updateMany({where:{entity:"Order",entityId:linked.id,action:"refund.pending",
          OR:[{details:{path:["refundId"],equals:refundEntity.id}},...(requestId?[{id:requestId}]:[])]},data:{action:"refund.failed"}});
        return NextResponse.json({received:true});
      }
      case "refund.processed": {
        const refund = body.payload?.refund?.entity;
        if(!refund?.id || !refund.amount || refund.payment_id!==razorpayPaymentId) return NextResponse.json({error:"Invalid refund"},{status:400});
        const result = await recordExternalRefund({
          razorpayOrderId,
          razorpayPaymentId,
          refundId: refund.id,requestId:refund.notes?.requestId,reason:refund.notes?.reason,
          amount: refund?.amount ?? payment?.amount_refunded ?? null,
        });
        console.log("[Webhook] Refund recorded", {
          razorpayOrderId,
          refundId: refund?.id,
          outcome: result,
        });
        return NextResponse.json({ received: true, outcome: result });
      }

      case "payment.failed": {
        const marked = await markRazorpayOrderFailed(razorpayOrderId);
        console.log("[Webhook] Payment failed", {
          razorpayOrderId,
          razorpayPaymentId,
          reason: payment?.error_description,
          orderUpdated: marked,
        });
        return NextResponse.json({ received: true, outcome: "failed" });
      }

      default:
        console.log("[Webhook] Unhandled event", { event });
        return NextResponse.json({ received: true, ignored: event });
    }
  } catch (err) {
    // 500 so Razorpay retries — the payment is real and must not be dropped.
    console.error("[Webhook] Handler threw — Razorpay will retry", {
      event,
      razorpayOrderId,
      razorpayPaymentId,
      error: err,
    });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
