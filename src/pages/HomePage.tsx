import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  CreditCard,
  FileText,
  PackageX,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { OrderHistorySection } from '../components/orders/OrderHistorySection';
import { StatusBadge } from '../components/ui/Badge';
import type { OrderRecord } from '../services/customerApi';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import type {
  FaqItem,
  PortalPage,
  RefundReason,
  RefundRequest,
  SupportCategory,
} from '../types/portal';

interface HomePageProps {
  customerName: string;
  categories: SupportCategory[];
  recentRequests: RefundRequest[];
  faqs: FaqItem[];
  orders: OrderRecord[];
  ordersLoading: boolean;
  ordersError: string | null;
  onRetryOrders: () => void;
  onNavigate: (page: PortalPage, options?: { presetReason?: RefundReason; requestId?: string }) => void;
}

const CATEGORY_ICONS: Record<SupportCategory['iconName'], typeof RotateCcw> = {
  'rotate-ccw': RotateCcw,
  'package-x': PackageX,
  'credit-card': CreditCard,
  truck: Truck,
  'shield-check': ShieldCheck,
  'file-text': FileText,
};

export function HomePage({
  customerName,
  categories,
  recentRequests,
  faqs,
  orders,
  ordersLoading,
  ordersError,
  onRetryOrders,
  onNavigate,
}: HomePageProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);
  const firstName = customerName.split(' ')[0];

  return (
    <div className="space-y-10">
      {/* Hero / Welcome Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Welcome back, {firstName} • Automated Refund Protection</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">
              How can we help you today?
            </h1>
            <p className="text-base leading-relaxed text-slate-600">
              Submit a refund request in under two minutes, track real-time payout status,
              or browse policy guides tailored to your Worknoon orders.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row shrink-0">
            <Button
              size="lg"
              onClick={() => onNavigate('submit-refund')}
              className="w-full sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Request a Refund</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => onNavigate('my-requests')}
              className="w-full sm:w-auto"
            >
              <span>View My Requests</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Quick Support Categories */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Quick support categories
            </h2>
            <p className="text-sm text-slate-600">
              Choose a topic to start a guided request or jump to the right resource.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => {
            const Icon = CATEGORY_ICONS[category.iconName];
            return (
              <button
                key={category.id}
                type="button"
                onClick={() =>
                  onNavigate(category.targetPage, {
                    presetReason: category.presetReason,
                  })
                }
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all hover:border-indigo-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
              >
                <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-indigo-600 transition-colors group-hover:border-indigo-200 group-hover:bg-indigo-50">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex w-full items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A] group-hover:text-indigo-700">
                    {category.title}
                  </h3>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {category.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Order History from /api/customers/me/orders */}
      <OrderHistorySection
        orders={orders}
        isLoading={ordersLoading}
        error={ordersError}
        onRetry={onRetryOrders}
      />

      {/* Recent Refund Requests + Help & FAQ */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Refund Requests */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Recent refund requests
              </h2>
              <p className="text-sm text-slate-600">
                Latest status updates across your orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my-requests')}
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <Card padding="none" className="divide-y divide-slate-100 overflow-hidden">
            {recentRequests.slice(0, 4).map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => onNavigate('my-requests', { requestId: req.id })}
                className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50/90 sm:flex-row sm:items-center sm:justify-between cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {req.id}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">
                      Order {req.orderId}
                    </span>
                  </div>
                  <p className="truncate text-sm font-medium text-[#0F172A]">
                    {req.itemName}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{req.estimatedResolution}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1.5 shrink-0">
                  <StatusBadge status={req.status} />
                  <span className="text-sm font-semibold text-[#0F172A]">
                    ${req.amount.toFixed(2)}
                  </span>
                </div>
              </button>
            ))}
          </Card>
        </section>

        {/* Help & FAQ Section */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Help &amp; FAQ
              </h2>
              <p className="text-sm text-slate-600">
                Common questions about refunds and payouts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('help-center')}
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              <span>Help Center</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <Card padding="none" className="divide-y divide-slate-100 overflow-hidden">
            {faqs.slice(0, 4).map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="px-5 py-3.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="flex w-full items-start justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#0F172A]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180 text-indigo-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </Card>
        </section>
      </div>
    </div>
  );
}
