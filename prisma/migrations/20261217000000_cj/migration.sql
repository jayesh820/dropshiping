-- CreateTable
CREATE TABLE "cj_products" (
    "pid" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "margin" INTEGER NOT NULL,
    "origin" TEXT NOT NULL,
    "freight" JSONB NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cj_products_pkey" PRIMARY KEY ("pid")
);

-- CreateTable
CREATE TABLE "cj_variants" (
    "vid" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "costUsd" DECIMAL(14,4) NOT NULL,

    CONSTRAINT "cj_variants_pkey" PRIMARY KEY ("vid")
);

-- CreateTable
CREATE TABLE "cj_fulfillments" (
    "orderId" TEXT NOT NULL,
    "remoteId" TEXT,
    "lines" JSONB NOT NULL,
    "origin" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'QUEUED',
    "remoteStatus" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRun" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lease" TEXT,
    "error" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cj_fulfillments_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "cj_sessions" (
    "account" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "nextCall" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cj_sessions_pkey" PRIMARY KEY ("account")
);

-- CreateIndex
CREATE UNIQUE INDEX "cj_products_productId_key" ON "cj_products"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "cj_variants_variantId_key" ON "cj_variants"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "cj_fulfillments_remoteId_key" ON "cj_fulfillments"("remoteId");

-- CreateIndex
CREATE INDEX "cj_fulfillments_state_nextRun_idx" ON "cj_fulfillments"("state", "nextRun");

-- AddForeignKey
ALTER TABLE "cj_products" ADD CONSTRAINT "cj_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cj_variants" ADD CONSTRAINT "cj_variants_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cj_fulfillments" ADD CONSTRAINT "cj_fulfillments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
