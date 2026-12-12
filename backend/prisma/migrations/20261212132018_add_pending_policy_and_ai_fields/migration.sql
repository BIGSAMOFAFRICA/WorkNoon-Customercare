-- AlterTable
ALTER TABLE "RefundRequest" ADD COLUMN     "aiComplaintSummary" TEXT,
ADD COLUMN     "aiEligibilityObservations" JSONB,
ADD COLUMN     "aiProductSummary" TEXT,
ADD COLUMN     "policyDecisionExplanation" TEXT,
ADD COLUMN     "policyDecisionOutcome" "DecisionOutcome";
