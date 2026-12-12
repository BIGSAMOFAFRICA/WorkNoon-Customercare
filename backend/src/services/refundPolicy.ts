export type PolicyRefundReason =
  | 'DAMAGED_ITEM'
  | 'WRONG_ITEM'
  | 'NEVER_ARRIVED'
  | 'DUPLICATE_CHARGE'
  | 'SUBSCRIPTION_CANCEL'
  | 'QUALITY_ISSUE'
  | 'OTHER';

export type PolicyOrderStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type PolicyDecisionOutcome = 'APPROVED' | 'DENIED' | 'ESCALATED';

export interface RefundPolicyInput {
  orderDate: Date;
  evaluationDate?: Date;
  orderStatus: PolicyOrderStatus;
  productCategory: string;
  isFinalSale: boolean;
  requestedAmount: number;
  reason: PolicyRefundReason;
  explanation: string;
}

export interface RefundPolicyResult {
  decisionOutcome: PolicyDecisionOutcome;
  decisionExplanation: string;
  approvedAmount: number | null;
  policyRulesTriggered: string[];
  requiresHumanReview: boolean;
}

/**
 * Eligibility windows established in the Worknoon Customer Care policy:
 * - Standard hardware & physical accessories: 30 days from purchase date
 * - Software & subscriptions: 14 days from billing date
 */
export const STANDARD_ELIGIBILITY_DAYS = 30;
export const SUBSCRIPTION_ELIGIBILITY_DAYS = 14;
export const HUMAN_REVIEW_AMOUNT_THRESHOLD = 500;

const SUSPICIOUS_KEYWORDS = [
  'chargeback',
  'already refunded',
  'double refund',
  'bypass',
  'test fraud',
  'fake',
];

function getEligibilityWindowDays(category: string): number {
  return category.toLowerCase().includes('subscription')
    ? SUBSCRIPTION_ELIGIBILITY_DAYS
    : STANDARD_ELIGIBILITY_DAYS;
}

function detectSuspiciousOrContradictory(
  input: RefundPolicyInput
): string | null {
  const text = input.explanation.trim().toLowerCase();

  if (text.length < 10) {
    return 'Customer explanation is too brief to verify the claim safely.';
  }

  if (SUSPICIOUS_KEYWORDS.some((kw) => text.includes(kw))) {
    return 'Request contains flagged keywords requiring manual specialist verification.';
  }

  // Contradiction: claims "never arrived" on a delivered order while saying "received" or "opened"
  if (
    input.reason === 'NEVER_ARRIVED' &&
    input.orderStatus === 'DELIVERED' &&
    (text.includes('opened') || text.includes('received the box') || text.includes('in hand'))
  ) {
    return 'Explanation contradicts the selected "Package never arrived" reason.';
  }

  // Contradiction: claims damaged/wrong item but states item is in perfect/working condition
  if (
    (input.reason === 'DAMAGED_ITEM' || input.reason === 'WRONG_ITEM') &&
    (text.includes('no damage') ||
      text.includes('perfect condition') ||
      text.includes('changed my mind') ||
      text.includes('ordered by mistake'))
  ) {
    return 'Explanation conflicts with the selected damaged or incorrect item reason.';
  }

  return null;
}

/**
 * Deterministic Refund Policy Engine
 *
 * Rule Precedence:
 * 1. Cancelled orders -> DENIED (ORDER_CANCELLED)
 * 2. Final-sale items -> DENIED (FINAL_SALE_INELIGIBLE)
 * 3. Outside eligibility window -> DENIED (OUTSIDE_ELIGIBILITY_WINDOW)
 * 4. Amount > $500 -> ESCALATED (HIGH_VALUE_REQUIRES_HUMAN_REVIEW)
 * 5. Suspicious / contradictory explanation -> ESCALATED (SUSPICIOUS_OR_CONTRADICTORY)
 * 6. Eligible damaged, wrong, or valid in-window claim -> APPROVED (ELIGIBLE_WITHIN_POLICY)
 * 7. Fallback -> ESCALATED (MANUAL_REVIEW_FALLBACK)
 */
export function evaluateRefundPolicy(
  input: RefundPolicyInput
): RefundPolicyResult {
  const triggered: string[] = [];
  const now = input.evaluationDate ?? new Date();
  const msPerDay = 1000 * 60 * 60 * 24;
  const ageDays = Math.floor((now.getTime() - input.orderDate.getTime()) / msPerDay);
  const maxDays = getEligibilityWindowDays(input.productCategory);

  // Collect all applicable conditions for audit transparency
  if (input.orderStatus === 'CANCELLED') {
    triggered.push('ORDER_CANCELLED');
  }
  if (input.isFinalSale) {
    triggered.push('FINAL_SALE_INELIGIBLE');
  }
  if (ageDays > maxDays) {
    triggered.push('OUTSIDE_ELIGIBILITY_WINDOW');
  }
  if (input.requestedAmount > HUMAN_REVIEW_AMOUNT_THRESHOLD) {
    triggered.push('HIGH_VALUE_REQUIRES_HUMAN_REVIEW');
  }

  const conflictReason = detectSuspiciousOrContradictory(input);
  if (conflictReason) {
    triggered.push('SUSPICIOUS_OR_CONTRADICTORY');
  }

  // Precedence 1–3: Hard Denials
  if (triggered.includes('ORDER_CANCELLED')) {
    return {
      decisionOutcome: 'DENIED',
      decisionExplanation:
        'This order was cancelled prior to fulfillment and is not eligible for a refund.',
      approvedAmount: null,
      policyRulesTriggered: triggered,
      requiresHumanReview: false,
    };
  }

  if (triggered.includes('FINAL_SALE_INELIGIBLE')) {
    return {
      decisionOutcome: 'DENIED',
      decisionExplanation:
        'This item is marked as Final Sale and is ineligible for refunds under Worknoon policy.',
      approvedAmount: null,
      policyRulesTriggered: triggered,
      requiresHumanReview: false,
    };
  }

  if (triggered.includes('OUTSIDE_ELIGIBILITY_WINDOW')) {
    return {
      decisionOutcome: 'DENIED',
      decisionExplanation: `This order is ${ageDays} days old, which exceeds the ${maxDays}-day refund eligibility window for ${input.productCategory}.`,
      approvedAmount: null,
      policyRulesTriggered: triggered,
      requiresHumanReview: false,
    };
  }

  // Precedence 4–5: Escalations (must never be auto-approved)
  if (triggered.includes('HIGH_VALUE_REQUIRES_HUMAN_REVIEW')) {
    return {
      decisionOutcome: 'ESCALATED',
      decisionExplanation: `Refund requests above $${HUMAN_REVIEW_AMOUNT_THRESHOLD.toFixed(2)} require human specialist review before approval.`,
      approvedAmount: null,
      policyRulesTriggered: triggered,
      requiresHumanReview: true,
    };
  }

  if (triggered.includes('SUSPICIOUS_OR_CONTRADICTORY')) {
    return {
      decisionOutcome: 'ESCALATED',
      decisionExplanation: `${conflictReason} Your request has been escalated to a support specialist.`,
      approvedAmount: null,
      policyRulesTriggered: triggered,
      requiresHumanReview: true,
    };
  }

  // Precedence 6: Eligible automated approval
  if (
    input.reason === 'DAMAGED_ITEM' ||
    input.reason === 'WRONG_ITEM' ||
    input.reason === 'DUPLICATE_CHARGE' ||
    input.reason === 'QUALITY_ISSUE' ||
    input.reason === 'SUBSCRIPTION_CANCEL'
  ) {
    triggered.push('ELIGIBLE_WITHIN_POLICY');
    return {
      decisionOutcome: 'APPROVED',
      decisionExplanation: `Approved automatically: item qualifies within the ${maxDays}-day policy window.`,
      approvedAmount: Number(input.requestedAmount.toFixed(2)),
      policyRulesTriggered: triggered,
      requiresHumanReview: false,
    };
  }

  // Precedence 7: Safe fallback for OTHER / NEVER_ARRIVED
  triggered.push('MANUAL_REVIEW_FALLBACK');
  return {
    decisionOutcome: 'ESCALATED',
    decisionExplanation:
      'This request requires carrier or specialist verification and has been escalated for human review.',
    approvedAmount: null,
    policyRulesTriggered: triggered,
    requiresHumanReview: true,
  };
}
