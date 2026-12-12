import { beforeEach, describe, expect, it, vi } from 'vitest';

const { generateContentMock } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: generateContentMock };
  },
}));

vi.mock('../src/config/env.ts', () => ({
  env: {
    GEMINI_API_KEY: 'test-gemini-api-key',
    GEMINI_MODEL: 'gemini-3.1-flash-lite',
  },
  isProduction: false,
}));

import { generateGeminiReply } from '../src/services/geminiChat.ts';
import {
  analyseRefundWithGemini,
  type RefundAiInput,
} from '../src/services/refundAiAnalysis.ts';

const refundInput: RefundAiInput = {
  customerName: 'Test Customer',
  reason: 'DAMAGED_ITEM',
  explanation: 'The desk lamp arrived with a cracked base.',
  orderNumber: 'WN-TEST-10001',
  orderDate: '2026-12-10T12:00:00.000Z',
  orderStatus: 'DELIVERED',
  productName: 'Studio Desk Lamp',
  productSku: 'WN-HW-101',
  productCategory: 'Workspace Hardware',
  isFinalSale: false,
  requestedAmount: 148,
};

const validRefundAssessment = {
  summary: 'The customer reports a cracked lamp base.',
  detected_issue: 'Damage on arrival',
  product_summary: 'Studio Desk Lamp, $148',
  complaint_summary: 'The base arrived cracked.',
  eligibility_observations: ['Within the standard 30-day window.'],
  extracted_details: { damaged: true, product: 'Studio Desk Lamp' },
  missing_information: [],
  risk_flags: [],
  recommendation: 'APPROVE',
  explanation: 'Advisory only; an administrator makes the final decision.',
};

beforeEach(() => {
  generateContentMock.mockReset();
});

describe('Gemini integration with mocked SDK responses', () => {
  it('parses a structured refund assessment and passes final-sale facts to Gemini', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify(validRefundAssessment),
    });

    const result = await analyseRefundWithGemini({
      ...refundInput,
      isFinalSale: true,
    });

    expect(result.recommendation).toBe('APPROVE');
    expect(generateContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-3.1-flash-lite',
        contents: expect.stringContaining('"isFinalSale":true'),
      })
    );
  });

  it('rejects invalid structured refund assessments', async () => {
    generateContentMock.mockResolvedValue({ text: '{"recommendation":"APPROVE"}' });

    await expect(analyseRefundWithGemini(refundInput)).rejects.toThrow(
      'required schema'
    );
  });

  it('returns a mocked Gemini support response using only supplied context', async () => {
    generateContentMock.mockResolvedValue({
      text: 'The final decision is made by a Worknoon administrator.',
    });

    const reply = await generateGeminiReply(
      'Can you approve my refund?',
      [],
      {
        customerName: 'Test Customer',
        tier: 'Standard',
        orders: [],
        refunds: [],
      }
    );

    expect(reply).toContain('administrator');
  });

  it('surfaces provider failures to the caller for safe fallback handling', async () => {
    generateContentMock.mockRejectedValue(new Error('provider unavailable'));

    await expect(analyseRefundWithGemini(refundInput)).rejects.toThrow(
      'provider unavailable'
    );
    await expect(
      generateGeminiReply('Hi', [], {
        customerName: 'Test Customer',
        tier: 'Standard',
        orders: [],
        refunds: [],
      })
    ).rejects.toThrow('provider unavailable');
  });
});
