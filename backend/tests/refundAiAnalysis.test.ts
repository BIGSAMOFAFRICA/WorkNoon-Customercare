import { describe, expect, it } from 'vitest';
import { parseRefundAiAnalysisText } from '../src/services/refundAiAnalysis.ts';

describe('Refund Gemini response validation', () => {
  it('accepts a valid structured advisory assessment', () => {
    const result = parseRefundAiAnalysisText(JSON.stringify({
      summary: 'The customer reports damage on arrival.',
      detected_issue: 'DAMAGED_ITEM',
      extracted_details: {
        item: 'Desk lamp',
        quantity: 1,
        damaged: true,
      },
      missing_information: [],
      risk_flags: [],
      recommendation: 'APPROVE',
      explanation: 'Advisory only; the backend policy makes the final decision.',
    }));

    expect(result.recommendation).toBe('APPROVE');
  });

  it('rejects malformed Gemini output without allowing it to affect policy', () => {
    expect(() =>
      parseRefundAiAnalysisText(JSON.stringify({
        summary: 'Malformed',
        recommendation: 'APPROVE',
      }))
    ).toThrow('required schema');
  });
});
