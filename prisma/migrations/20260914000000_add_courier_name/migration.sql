-- Manual courier tracking: the client arranges couriers herself (no Shiprocket),
-- so she types the courier name in admin and the customer sees it on their order.
ALTER TABLE "orders" ADD COLUMN "courierName" TEXT;
