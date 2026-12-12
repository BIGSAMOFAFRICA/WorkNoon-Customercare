import { describe, expect, it } from 'vitest';
import { evaluateRefundPolicy } from '../src/services/refundPolicy.ts';

const NOW = new Date('2026-12-12T12:00:00Z');
const RECENT_ORDER_DATE = new Date('2026-12-06T12:00:00Z'); // 6 days ago
const OLD_ORDER_DATE = new Date('2026-10-01T12:00:00Z'); // 72 days ago

describe('Deterministic Refund Policy Engine', () => {
  it('denies final-sale products', () => {
    const result = evaluateRefundPolicy({
      orderDate: RECENT_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Accessories',
      isFinalSale: true,
      requestedAmount: 29,
      reason: 'DAMAGED_ITEM',
      explanation: 'Cable bundle arrived with torn packaging.',
    });

    expect(result.decisionOutcome).toBe('DENIED');
    expect(result.approvedAmount).toBeNull();
    expect(result.policyRulesTriggered).toContain('FINAL_SALE_INELIGIBLE');
  });

  it('denies orders outside the eligibility period', () => {
    const result = evaluateRefundPolicy({
      orderDate: OLD_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Workspace Hardware',
      isFinalSale: false,
      requestedAmount: 148,
      reason: 'DAMAGED_ITEM',
      explanation: 'Desk lamp stopped powering on this week.',
    });

    expect(result.decisionOutcome).toBe('DENIED');
    expect(result.approvedAmount).toBeNull();
    expect(result.policyRulesTriggered).toContain('OUTSIDE_ELIGIBILITY_WINDOW');
  });

  it('escalates refunds above $500 for human review', () => {
    const result = evaluateRefundPolicy({
      orderDate: RECENT_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Workspace Hardware',
      isFinalSale: false,
      requestedAmount: 650,
      reason: 'DAMAGED_ITEM',
      explanation: 'Monitor arm arrived bent in the shipping carton.',
    });

    expect(result.decisionOutcome).toBe('ESCALATED');
    expect(result.requiresHumanReview).toBe(true);
    expect(result.approvedAmount).toBeNull();
    expect(result.policyRulesTriggered).toContain('HIGH_VALUE_REQUIRES_HUMAN_REVIEW');
  });

  it('approves eligible damaged-item requests within policy', () => {
    const result = evaluateRefundPolicy({
      orderDate: RECENT_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Workspace Hardware',
      isFinalSale: false,
      requestedAmount: 148,
      reason: 'DAMAGED_ITEM',
      explanation: 'Lamp base has a deep crack along the power port.',
    });

    expect(result.decisionOutcome).toBe('APPROVED');
    expect(result.requiresHumanReview).toBe(false);
    expect(result.approvedAmount).toBe(148);
    expect(result.policyRulesTriggered).toContain('ELIGIBLE_WITHIN_POLICY');
  });

  it('approves eligible incorrect-item requests within policy', () => {
    const result = evaluateRefundPolicy({
      orderDate: RECENT_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Workspace Hardware',
      isFinalSale: false,
      requestedAmount: 64,
      reason: 'WRONG_ITEM',
      explanation: 'Received silver single-slot stand instead of space gray.',
    });

    expect(result.decisionOutcome).toBe('APPROVED');
    expect(result.requiresHumanReview).toBe(false);
    expect(result.approvedAmount).toBe(64);
    expect(result.policyRulesTriggered).toContain('ELIGIBLE_WITHIN_POLICY');
  });

  it('escalates suspicious requests', () => {
    const result = evaluateRefundPolicy({
      orderDate: RECENT_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Workspace Hardware',
      isFinalSale: false,
      requestedAmount: 148,
      reason: 'DAMAGED_ITEM',
      explanation: 'I will file a chargeback if not already refunded today.',
    });

    expect(result.decisionOutcome).toBe('ESCALATED');
    expect(result.requiresHumanReview).toBe(true);
    expect(result.policyRulesTriggered).toContain('SUSPICIOUS_OR_CONTRADICTORY');
  });

  it('escalates contradictory information', () => {
    const result = evaluateRefundPolicy({
      orderDate: RECENT_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Workspace Hardware',
      isFinalSale: false,
      requestedAmount: 148,
      reason: 'DAMAGED_ITEM',
      explanation: 'Actually no damage at all, it is in perfect condition, changed my mind.',
    });

    expect(result.decisionOutcome).toBe('ESCALATED');
    expect(result.requiresHumanReview).toBe(true);
    expect(result.policyRulesTriggered).toContain('SUSPICIOUS_OR_CONTRADICTORY');
  });

  it('applies documented precedence when multiple policy conditions trigger simultaneously', () => {
    const result = evaluateRefundPolicy({
      orderDate: OLD_ORDER_DATE,
      evaluationDate: NOW,
      orderStatus: 'DELIVERED',
      productCategory: 'Accessories',
      isFinalSale: true,
      requestedAmount: 750,
      reason: 'DAMAGED_ITEM',
      explanation: 'Item arrived damaged and I want a full refund.',
    });

    expect(result.decisionOutcome).toBe('DENIED');
    expect(result.policyRulesTriggered).toContain('FINAL_SALE_INELIGIBLE');
    expect(result.policyRulesTriggered).toContain('OUTSIDE_ELIGIBILITY_WINDOW');
    expect(result.policyRulesTriggered).toContain('HIGH_VALUE_REQUIRES_HUMAN_REVIEW');
  });
});
