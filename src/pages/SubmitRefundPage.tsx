import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FileUp,
  Info,
  Package,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import type {
  EligibleOrder,
  PortalPage,
  RefundReason,
  RefundRequest,
} from '../types/portal';

interface SubmitRefundPageProps {
  eligibleOrders: EligibleOrder[];
  presetReason?: RefundReason;
  onSubmitMockRequest: (request: RefundRequest) => void;
  onNavigate: (page: PortalPage) => void;
}

const REASON_OPTIONS: { value: RefundReason; label: string; hint: string }[] = [
  {
    value: 'damaged_item',
    label: 'Item arrived damaged',
    hint: 'Physical damage, broken seal, or missing components on arrival.',
  },
  {
    value: 'wrong_item',
    label: 'Wrong item delivered',
    hint: 'Received an incorrect model, size, or accessory.',
  },
  {
    value: 'never_arrived',
    label: 'Package never arrived',
    hint: 'Carrier tracking stalled or marked delivered without receipt.',
  },
  {
    value: 'duplicate_charge',
    label: 'Duplicate billing charge',
    hint: 'Charged more than once for the same order or subscription.',
  },
  {
    value: 'subscription_cancel',
    label: 'Subscription cancellation',
    hint: 'Unintended renewal or seat adjustment within 14 days.',
  },
  {
    value: 'quality_issue',
    label: 'Product quality issue',
    hint: 'Item does not perform as described in specifications.',
  },
];

export function SubmitRefundPage({
  eligibleOrders,
  presetReason,
  onSubmitMockRequest,
  onNavigate,
}: SubmitRefundPageProps) {
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    eligibleOrders[0]?.orderId ?? ''
  );
  const [reason, setReason] = useState<RefundReason>(
    presetReason ?? 'damaged_item'
  );
  const [payoutPreference, setPayoutPreference] = useState<'original' | 'wallet'>(
    'original'
  );
  const [notes, setNotes] = useState('');
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const selectedOrder = eligibleOrders.find(
    (order) => order.orderId === selectedOrderId
  );

  const selectedReasonObj = REASON_OPTIONS.find((r) => r.value === reason);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const newId = `RF-2026-${Math.floor(420 + Math.random() * 500)}`;
    const newRequest: RefundRequest = {
      id: newId,
      orderId: selectedOrder.orderId,
      itemName: selectedOrder.itemName,
      category: selectedOrder.category,
      amount: selectedOrder.amount,
      currency: selectedOrder.currency,
      reason,
      reasonLabel: selectedReasonObj?.label ?? 'Refund request',
      status: 'under_review',
      submittedAt: 'Dec 12, 2026',
      updatedAt: 'Just now',
      estimatedResolution:
        payoutPreference === 'wallet' ? 'Instant upon approval' : '1–3 business days',
      payoutMethod:
        payoutPreference === 'wallet'
          ? 'Worknoon Wallet Credit'
          : selectedOrder.paymentMethod,
      customerNotes:
        notes.trim() || 'Submitted via Worknoon Customer Portal.',
      aiSummary:
        'Order verified within active refund window. Queued for automated policy review.',
      timeline: [
        {
          id: 't1',
          label: 'Request submitted',
          timestamp: 'Just now',
          completed: true,
        },
        {
          id: 't2',
          label: 'Order & policy verification',
          timestamp: 'In progress',
          completed: false,
          current: true,
          note: 'Automated check typically finishes within minutes.',
        },
        {
          id: 't3',
          label: 'Refund issued',
          timestamp: 'Pending',
          completed: false,
        },
      ],
    };

    onSubmitMockRequest(newRequest);
    setSubmittedId(newId);
  };

  if (submittedId && selectedOrder) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <Card padding="lg" className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-[#0F172A]">
            Refund request submitted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your request <span className="font-semibold text-[#0F172A]">{submittedId}</span> for{' '}
            <span className="font-medium text-[#0F172A]">{selectedOrder.itemName}</span> has been
            received and is entering automated policy verification.
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Order ID</span>
              <span className="font-medium text-[#0F172A]">{selectedOrder.orderId}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Requested Amount</span>
              <span className="font-semibold text-[#0F172A]">
                ${selectedOrder.amount.toFixed(2)} {selectedOrder.currency}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Payout Method</span>
              <span className="font-medium text-[#0F172A]">
                {payoutPreference === 'wallet'
                  ? 'Worknoon Wallet Credit (Instant)'
                  : selectedOrder.paymentMethod}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button onClick={() => onNavigate('my-requests')}>
              Track in My Requests
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setSubmittedId(null);
                setNotes('');
                setAttachedFileName(null);
              }}
            >
              Submit Another Request
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Request a Refund"
        description="Select an eligible order and tell us what happened. Most eligible claims are reviewed automatically."
      />

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Form */}
        <div className="space-y-6 lg:col-span-8">
          {/* Step 1: Select Order */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                1
              </span>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Select an eligible order
              </h2>
            </div>

            <div className="space-y-3">
              {eligibleOrders.map((order) => {
                const isSelected = order.orderId === selectedOrderId;
                return (
                  <label
                    key={order.orderId}
                    className={`flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="orderId"
                        value={order.orderId}
                        checked={isSelected}
                        onChange={() => setSelectedOrderId(order.orderId)}
                        className="mt-1 h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">
                            {order.itemName}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Order {order.orderId} • Purchased {order.purchaseDate} • Eligible until{' '}
                          {order.eligibleUntil}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-[#0F172A]">
                      ${order.amount.toFixed(2)}
                    </span>
                  </label>
                );
              })}
            </div>
          </Card>

          {/* Step 2: Reason & Details */}
          <Card className="space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                2
              </span>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Reason &amp; supporting details
              </h2>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="refund-reason"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Why are you requesting a refund?
              </label>
              <select
                id="refund-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as RefundReason)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {REASON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {selectedReasonObj && (
                <p className="text-xs text-slate-500">{selectedReasonObj.hint}</p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="refund-notes"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Additional details
              </label>
              <textarea
                id="refund-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe the issue briefly (e.g., condition of packaging, missing part, or billing discrepancy)..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#0F172A]">
                Supporting photo or receipt (optional)
              </span>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/30">
                <FileUp className="h-5 w-5 text-slate-500" />
                <span className="mt-2 text-xs font-medium text-[#0F172A]">
                  {attachedFileName
                    ? `Selected: ${attachedFileName}`
                    : 'Click to attach an image or PDF (UI preview only)'}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  PNG, JPG, or PDF up to 10 MB
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="sr-only"
                  onChange={(e) =>
                    setAttachedFileName(e.target.files?.[0]?.name ?? null)
                  }
                />
              </label>
            </div>
          </Card>

          {/* Step 3: Payout Preference */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                3
              </span>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Preferred refund method
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  payoutPreference === 'original'
                    ? 'border-indigo-500 bg-indigo-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payout"
                  checked={payoutPreference === 'original'}
                  onChange={() => setPayoutPreference('original')}
                  className="mt-1 h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                    <CreditCard className="h-4 w-4 text-slate-500" />
                    <span>Original Payment</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedOrder?.paymentMethod ?? 'Original card'} • 2–5 business days
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  payoutPreference === 'wallet'
                    ? 'border-indigo-500 bg-indigo-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payout"
                  checked={payoutPreference === 'wallet'}
                  onChange={() => setPayoutPreference('wallet')}
                  className="mt-1 h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                    <RotateCcw className="h-4 w-4 text-indigo-600" />
                    <span>Worknoon Wallet Credit</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Instant credit upon approval
                  </p>
                </div>
              </label>
            </div>
          </Card>
        </div>

        {/* Right Summary Sidebar */}
        <div className="space-y-4 lg:col-span-4">
          <Card className="sticky top-24 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Package className="h-4.5 w-4.5 text-indigo-600" />
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Refund Summary
              </h3>
            </div>

            {selectedOrder ? (
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Selected Order</p>
                  <p className="font-medium text-[#0F172A]">{selectedOrder.itemName}</p>
                  <p className="text-xs text-slate-500">
                    {selectedOrder.orderId} • {selectedOrder.category}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                  <span className="text-slate-600">Estimated Refund</span>
                  <span className="text-lg font-semibold text-[#0F172A]">
                    ${selectedOrder.amount.toFixed(2)}
                  </span>
                </div>

                <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      <strong>Policy Check:</strong> Eligible for automated review until{' '}
                      {selectedOrder.eligibleUntil}.
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select an order to see summary.</p>
            )}

            <Button type="submit" size="lg" className="w-full">
              Submit Refund Request
            </Button>

            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                You can track progress or cancel a pending request anytime from My Requests.
              </span>
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}
