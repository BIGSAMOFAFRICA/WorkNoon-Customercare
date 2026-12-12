import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Package,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import type { OrderRecord } from '../services/customerApi';
import {
  refundApi,
  type ApiRefundReason,
  type RefundRecord,
} from '../services/refundApi';
import type { PortalPage, RefundReason } from '../types/portal';

interface SubmitRefundPageProps {
  orders: OrderRecord[];
  ordersLoading: boolean;
  presetReason?: RefundReason;
  onRefundSubmitted: (refund: RefundRecord) => void;
  onNavigate: (page: PortalPage) => void;
}

const REASON_OPTIONS: {
  value: ApiRefundReason;
  label: string;
  hint: string;
}[] = [
  {
    value: 'DAMAGED_ITEM',
    label: 'Item arrived damaged',
    hint: 'Physical damage, broken seal, or missing components on arrival.',
  },
  {
    value: 'WRONG_ITEM',
    label: 'Wrong item delivered',
    hint: 'Received an incorrect model, size, or accessory.',
  },
  {
    value: 'NEVER_ARRIVED',
    label: 'Package never arrived',
    hint: 'Carrier tracking stalled or marked delivered without receipt.',
  },
  {
    value: 'DUPLICATE_CHARGE',
    label: 'Duplicate billing charge',
    hint: 'Charged more than once for the same order or subscription.',
  },
  {
    value: 'SUBSCRIPTION_CANCEL',
    label: 'Subscription cancellation',
    hint: 'Unintended renewal or seat adjustment within 14 days.',
  },
  {
    value: 'QUALITY_ISSUE',
    label: 'Product quality issue',
    hint: 'Item does not perform as described in specifications.',
  },
  {
    value: 'OTHER',
    label: 'Other issue',
    hint: 'Requires manual specialist review.',
  },
];

function mapPresetReason(preset?: RefundReason): ApiRefundReason {
  switch (preset) {
    case 'damaged_item':
      return 'DAMAGED_ITEM';
    case 'wrong_item':
      return 'WRONG_ITEM';
    case 'never_arrived':
      return 'NEVER_ARRIVED';
    case 'duplicate_charge':
      return 'DUPLICATE_CHARGE';
    case 'subscription_cancel':
      return 'SUBSCRIPTION_CANCEL';
    case 'quality_issue':
      return 'QUALITY_ISSUE';
    default:
      return 'DAMAGED_ITEM';
  }
}

export function SubmitRefundPage({
  orders,
  ordersLoading,
  presetReason,
  onRefundSubmitted,
  onNavigate,
}: SubmitRefundPageProps) {
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    orders[0]?.id ?? ''
  );
  const [selectedItemId, setSelectedItemId] = useState<string>(
    orders[0]?.items[0]?.id ?? ''
  );
  const [reason, setReason] = useState<ApiRefundReason>(
    mapPresetReason(presetReason)
  );
  const [explanation, setExplanation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRefund, setSubmittedRefund] = useState<RefundRecord | null>(
    null
  );

  useEffect(() => {
    if (!selectedOrderId && orders.length > 0) {
      setSelectedOrderId(orders[0].id);
      setSelectedItemId(orders[0].items[0]?.id ?? '');
    }
  }, [orders, selectedOrderId]);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);
  const selectedItem =
    selectedOrder?.items.find((i) => i.id === selectedItemId) ??
    selectedOrder?.items[0];
  const selectedReasonObj = REASON_OPTIONS.find((r) => r.value === reason);

  const handleOrderChange = (orderId: string) => {
    setSelectedOrderId(orderId);
    const nextOrder = orders.find((o) => o.id === orderId);
    setSelectedItemId(nextOrder?.items[0]?.id ?? '');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !selectedItem) return;

    setError(null);
    setSubmitting(true);

    try {
      const { refund } = await refundApi.submitRefund({
        orderId: selectedOrder.id,
        orderItemId: selectedItem.id,
        reason,
        explanation,
      });
      onRefundSubmitted(refund);
      setSubmittedRefund(refund);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit refund request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRefund) {
    const outcome = submittedRefund.decisionOutcome;
    const outcomeConfig =
      outcome === 'APPROVED'
        ? {
            icon: CheckCircle2,
            badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            title: 'Refund Approved',
            iconColor: 'text-emerald-600 bg-emerald-50 border-emerald-200',
          }
        : outcome === 'DENIED'
          ? {
              icon: XCircle,
              badge: 'bg-rose-50 text-rose-700 border-rose-200',
              title: 'Refund Denied',
              iconColor: 'text-rose-600 bg-rose-50 border-rose-200',
            }
          : {
              icon: Clock,
              badge: 'bg-amber-50 text-amber-800 border-amber-200',
              title: 'Escalated for Human Review',
              iconColor: 'text-amber-600 bg-amber-50 border-amber-200',
            };

    const OutcomeIcon = outcomeConfig.icon;

    return (
      <div className="mx-auto max-w-2xl py-6">
        <Card padding="lg" className="space-y-5">
          <div className="text-center space-y-2">
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${outcomeConfig.iconColor}`}
            >
              <OutcomeIcon className="h-6 w-6" />
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${outcomeConfig.badge}`}
            >
              {outcome}
            </span>
            <h1 className="text-2xl font-semibold text-[#0F172A]">
              {outcomeConfig.title}
            </h1>
            <p className="text-sm text-slate-600">
              {submittedRefund.decisionExplanation}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Request Number</span>
              <span className="font-semibold text-[#0F172A]">
                {submittedRefund.requestNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Order / Product</span>
              <span className="font-medium text-[#0F172A]">
                {submittedRefund.order.orderNumber} • {submittedRefund.product.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Requested Amount</span>
              <span className="font-semibold text-[#0F172A]">
                ${Number(submittedRefund.requestedAmount).toFixed(2)}
              </span>
            </div>
            {submittedRefund.approvedAmount !== null && (
              <div className="flex justify-between">
                <span className="text-slate-500">Approved Amount</span>
                <span className="font-semibold text-emerald-700">
                  ${Number(submittedRefund.approvedAmount).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Human Review Required</span>
              <span className="font-medium text-[#0F172A]">
                {submittedRefund.requiresHumanReview ? 'Yes (Pending Review)' : 'No'}
              </span>
            </div>
            {submittedRefund.policyRulesTriggered.length > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs text-slate-500 mb-1.5">
                  Policy Rules Triggered
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {submittedRefund.policyRulesTriggered.map((rule) => (
                    <span
                      key={rule}
                      className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-mono text-slate-700"
                    >
                      {rule}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button onClick={() => onNavigate('my-requests')}>
              View in My Requests
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setSubmittedRefund(null);
                setExplanation('');
                setError(null);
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
        description="Select one of your orders and the affected item. Our policy engine evaluates eligibility immediately."
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {ordersLoading ? (
        <Card className="py-10 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <p className="mt-2 text-sm text-slate-600">Loading your orders...</p>
        </Card>
      ) : orders.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm font-medium text-[#0F172A]">
            No orders available for refund
          </p>
          <p className="mt-1 text-xs text-slate-500">
            You do not have any orders on record yet.
          </p>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {/* Step 1: Order & Item Selector */}
            <Card className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                  1
                </span>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Select order and affected item
                </h2>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="order-select"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Order
                </label>
                <select
                  id="order-select"
                  value={selectedOrderId}
                  onChange={(e) => handleOrderChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {orders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.orderNumber} —{' '}
                      {new Date(order.orderDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}{' '}
                      (${Number(order.total).toFixed(2)} • {order.status})
                    </option>
                  ))}
                </select>
              </div>

              {selectedOrder && (
                <div className="space-y-2">
                  <label
                    htmlFor="item-select"
                    className="block text-sm font-medium text-[#0F172A]"
                  >
                    Product / Order Item
                  </label>
                  <select
                    id="item-select"
                    value={selectedItem?.id ?? ''}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {selectedOrder.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.product.name} (×{item.quantity}) — $
                        {Number(item.lineTotal).toFixed(2)}
                        {item.product.isFinalSale ? ' [Final Sale]' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </Card>

            {/* Step 2: Reason & Explanation */}
            <Card className="space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                  2
                </span>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Reason &amp; explanation
                </h2>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="refund-reason"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Refund reason
                </label>
                <select
                  id="refund-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value as ApiRefundReason)}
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
                  htmlFor="refund-explanation"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Describe the problem
                </label>
                <textarea
                  id="refund-explanation"
                  rows={4}
                  required
                  minLength={10}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Provide at least 10 characters explaining what happened..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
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

              {selectedOrder && selectedItem && (
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Selected Item</p>
                    <p className="font-medium text-[#0F172A]">
                      {selectedItem.product.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {selectedOrder.orderNumber} • Qty {selectedItem.quantity}
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                    <span className="text-slate-600">Item Refund Amount</span>
                    <span className="text-lg font-semibold text-[#0F172A]">
                      ${Number(selectedItem.lineTotal).toFixed(2)}
                    </span>
                  </div>

                  <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <span>
                        Eligible refund amount is calculated securely from your
                        verified order record.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={submitting || !selectedOrder || !selectedItem}
                className="w-full"
              >
                {submitting ? 'Evaluating & Submitting...' : 'Submit Refund Request'}
              </Button>

              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Requests above $500 or requiring verification are escalated to a
                  support specialist.
                </span>
              </p>
            </Card>
          </div>
        </form>
      )}
    </div>
  );
}
