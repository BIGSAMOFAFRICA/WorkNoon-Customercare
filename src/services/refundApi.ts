export type ApiRefundReason =
  | 'DAMAGED_ITEM'
  | 'WRONG_ITEM'
  | 'NEVER_ARRIVED'
  | 'DUPLICATE_CHARGE'
  | 'SUBSCRIPTION_CANCEL'
  | 'QUALITY_ISSUE'
  | 'OTHER';

export type DecisionOutcome = 'PENDING_REVIEW' | 'APPROVED' | 'DENIED' | 'ESCALATED';
export type AiAnalysisStatus = 'PENDING' | 'ANALYSING' | 'EXTRACTING' | 'AVAILABLE' | 'FAILED';
export type AiRecommendation = 'APPROVE' | 'DENY' | 'ESCALATE';

export interface RefundRecord {
  id: string;
  requestNumber: string;
  customerId: string;
  orderId: string;
  orderItemId: string;
  productId: string;
  reason: ApiRefundReason;
  explanation: string;
  requestedAmount: string | number;
  approvedAmount: string | number | null;
  decisionOutcome: DecisionOutcome;
  decisionExplanation: string;
  policyRulesTriggered: string[];
  requiresHumanReview: boolean;
  humanReviewStatus: 'NOT_REQUIRED' | 'PENDING_REVIEW' | 'REVIEWED';
  aiAnalysisStatus: AiAnalysisStatus;
  aiAnalyzedAt: string | null;
  aiSummary: string | null;
  aiDetectedIssue: string | null;
  aiExtractedDetails: Record<string, string | number | boolean | null> | null;
  aiMissingInformation: string[] | null;
  aiRiskFlags: string[] | null;
  aiRecommendation: AiRecommendation | null;
  aiExplanation: string | null;
  aiProductSummary: string | null;
  aiComplaintSummary: string | null;
  aiEligibilityObservations: string[] | null;
  policyDecisionOutcome: DecisionOutcome | null;
  policyDecisionExplanation: string | null;
  createdAt: string;
  updatedAt: string;
  order: {
    orderNumber: string;
    orderDate: string;
    paymentMethod: string;
  };
  product: {
    name: string;
    sku: string;
    category: string;
    isFinalSale: boolean;
  };
}

export interface CreateRefundInput {
  orderId: string;
  orderItemId: string;
  reason: ApiRefundReason;
  explanation: string;
}

export const refundApi = {
  async submitRefund(input: CreateRefundInput): Promise<{ refund: RefundRecord }> {
    const res = await fetch('/api/refunds', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Unable to submit refund request');
    }
    return data as { refund: RefundRecord };
  },

  async getMyRefunds(): Promise<{ refunds: RefundRecord[] }> {
    const res = await fetch('/api/refunds/me', {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Unable to load refund requests');
    }
    return data as { refunds: RefundRecord[] };
  },

  async getRefund(id: string): Promise<{ refund: RefundRecord }> {
    const res = await fetch(`/api/refunds/${encodeURIComponent(id)}`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Unable to load refund analysis');
    }
    return data as { refund: RefundRecord };
  },
};
