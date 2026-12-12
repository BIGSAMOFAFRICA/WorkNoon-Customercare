-- CreateEnum
CREATE TYPE "RefundReason" AS ENUM ('DAMAGED_ITEM', 'WRONG_ITEM', 'NEVER_ARRIVED', 'DUPLICATE_CHARGE', 'SUBSCRIPTION_CANCEL', 'QUALITY_ISSUE', 'OTHER');

-- CreateEnum
CREATE TYPE "DecisionOutcome" AS ENUM ('APPROVED', 'DENIED', 'ESCALATED');

-- CreateEnum
CREATE TYPE "HumanReviewStatus" AS ENUM ('NOT_REQUIRED', 'PENDING_REVIEW', 'REVIEWED');

-- CreateTable
CREATE TABLE "RefundRequest" (
    "id" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "reason" "RefundReason" NOT NULL,
    "explanation" TEXT NOT NULL,
    "requestedAmount" DECIMAL(10,2) NOT NULL,
    "approvedAmount" DECIMAL(10,2),
    "decisionOutcome" "DecisionOutcome" NOT NULL,
    "decisionExplanation" TEXT NOT NULL,
    "policyRulesTriggered" TEXT[],
    "requiresHumanReview" BOOLEAN NOT NULL DEFAULT false,
    "humanReviewStatus" "HumanReviewStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RefundRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "refundRequestId" TEXT,
    "customerId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "decisionOutcome" "DecisionOutcome",
    "policyRulesTriggered" TEXT[],
    "details" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RefundRequest_requestNumber_key" ON "RefundRequest"("requestNumber");

-- CreateIndex
CREATE INDEX "RefundRequest_customerId_createdAt_idx" ON "RefundRequest"("customerId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "RefundRequest_decisionOutcome_idx" ON "RefundRequest"("decisionOutcome");

-- CreateIndex
CREATE UNIQUE INDEX "RefundRequest_orderId_orderItemId_key" ON "RefundRequest"("orderId", "orderItemId");

-- CreateIndex
CREATE INDEX "AuditLog_refundRequestId_idx" ON "AuditLog"("refundRequestId");

-- CreateIndex
CREATE INDEX "AuditLog_customerId_createdAt_idx" ON "AuditLog"("customerId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_refundRequestId_fkey" FOREIGN KEY ("refundRequestId") REFERENCES "RefundRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
