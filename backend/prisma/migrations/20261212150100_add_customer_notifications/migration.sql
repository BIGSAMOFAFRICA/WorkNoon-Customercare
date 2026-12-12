UPDATE "RefundRequest"
SET "decisionOutcome" = CASE
  WHEN "policyDecisionOutcome" = 'ESCALATED' OR "policyDecisionOutcome" IS NULL
    THEN 'ESCALATED'::"DecisionOutcome"
  ELSE 'PENDING_REVIEW'::"DecisionOutcome"
END
WHERE "requiresHumanReview" = true
  AND "humanReviewStatus" = 'PENDING_REVIEW';

CREATE TYPE "NotificationType" AS ENUM (
  'REFUND_SUBMITTED',
  'REFUND_APPROVED',
  'REFUND_REJECTED',
  'REFUND_ESCALATED',
  'REFUND_INFO_REQUESTED'
);

CREATE TABLE "Notification" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "refundRequestId" TEXT,
  "type" "NotificationType" NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notification_customerId_createdAt_idx"
  ON "Notification"("customerId", "createdAt" DESC);
CREATE INDEX "Notification_customerId_readAt_idx"
  ON "Notification"("customerId", "readAt");
CREATE INDEX "Notification_refundRequestId_idx"
  ON "Notification"("refundRequestId");

ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_refundRequestId_fkey"
  FOREIGN KEY ("refundRequestId") REFERENCES "RefundRequest"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
