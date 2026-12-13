-- Refund tracking. `refundedAmount` is the double-refund guard: refunds are
-- only permitted while refundedAmount < totalAmount, so partial refunds
-- accumulate and a repeated full refund is rejected.
ALTER TABLE "orders" ADD COLUMN "razorpayRefundId" TEXT;
ALTER TABLE "orders" ADD COLUMN "refundedAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN "refundedAt" TIMESTAMP(3);
ALTER TABLE "orders" ADD COLUMN "refundReason" TEXT;
