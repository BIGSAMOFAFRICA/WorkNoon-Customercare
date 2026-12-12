-- CreateEnum
CREATE TYPE "AiAnalysisStatus" AS ENUM ('PENDING', 'ANALYSING', 'AVAILABLE', 'FAILED');

-- CreateEnum
CREATE TYPE "AiRecommendation" AS ENUM ('APPROVE', 'DENY', 'ESCALATE');

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "adminId" TEXT,
ADD COLUMN     "adminName" TEXT,
ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "newOutcome" "DecisionOutcome",
ADD COLUMN     "newReviewStatus" "HumanReviewStatus",
ADD COLUMN     "previousOutcome" "DecisionOutcome",
ADD COLUMN     "previousReviewStatus" "HumanReviewStatus";

-- AlterTable
ALTER TABLE "RefundRequest" ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "aiAnalysisStatus" "AiAnalysisStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "aiAnalyzedAt" TIMESTAMP(3),
ADD COLUMN     "aiDetectedIssue" TEXT,
ADD COLUMN     "aiExplanation" TEXT,
ADD COLUMN     "aiExtractedDetails" JSONB,
ADD COLUMN     "aiMissingInformation" JSONB,
ADD COLUMN     "aiRecommendation" "AiRecommendation",
ADD COLUMN     "aiRiskFlags" JSONB,
ADD COLUMN     "aiSummary" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "reviewedByName" TEXT;
