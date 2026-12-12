import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import type { PortalPage, RefundRequest, RefundStatus } from '../types/portal';

interface MyRequestsPageProps {
  requests: RefundRequest[];
  initialSelectedId?: string;
  onNavigate: (page: PortalPage) => void;
}

const FILTER_TABS: { id: 'all' | RefundStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'under_review', label: 'Under Review' },
  { id: 'action_required', label: 'Action Required' },
  { id: 'approved', label: 'Approved' },
  { id: 'refunded', label: 'Refunded' },
];

export function MyRequestsPage({
  requests,
  initialSelectedId,
  onNavigate,
}: MyRequestsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RefundStatus>('all');
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedId ?? requests[0]?.id ?? ''
  );

  const filteredRequests = requests.filter((req) => {
    const matchesStatus =
      statusFilter === 'all' || req.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      req.id.toLowerCase().includes(q) ||
      req.orderId.toLowerCase().includes(q) ||
      req.itemName.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const activeRequest =
    filteredRequests.find((r) => r.id === selectedId) ?? filteredRequests[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Refund Requests"
        description="Track real-time review status, return instructions, and payout settlement timelines."
        action={
          <Button onClick={() => onNavigate('submit-refund')}>
            <Plus className="h-4 w-4" />
            <span>New Refund Request</span>
          </Button>
        }
      />

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, order, or item..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Master-Detail Layout */}
      {filteredRequests.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm font-medium text-[#0F172A]">
            No refund requests match your filters
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search query or switching status tabs.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Request List */}
          <div className="space-y-3 lg:col-span-5">
            {filteredRequests.map((req) => {
              const isSelected = activeRequest?.id === req.id;
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedId(req.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-500 bg-white ring-1 ring-indigo-500 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {req.id}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                    {req.itemName}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>Order {req.orderId} • {req.submittedAt}</span>
                    <span className="font-semibold text-[#0F172A]">
                      ${req.amount.toFixed(2)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail Panel */}
          {activeRequest && (
            <div className="lg:col-span-7">
              <Card className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-indigo-600">
                        {activeRequest.id}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500">
                        Order {activeRequest.orderId}
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-[#0F172A]">
                      {activeRequest.itemName}
                    </h2>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <StatusBadge status={activeRequest.status} />
                    <span className="text-lg font-semibold text-[#0F172A]">
                      ${activeRequest.amount.toFixed(2)} {activeRequest.currency}
                    </span>
                  </div>
                </div>

                {/* AI / Policy Assessment Note */}
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-indigo-600" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
                        Automated Policy Assessment
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {activeRequest.aiSummary}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Reason</p>
                    <p className="font-medium text-[#0F172A]">
                      {activeRequest.reasonLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Payout Method</p>
                    <p className="font-medium text-[#0F172A]">
                      {activeRequest.payoutMethod}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Submitted On</p>
                    <p className="font-medium text-[#0F172A]">
                      {activeRequest.submittedAt}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Estimated Resolution</p>
                    <p className="font-medium text-[#0F172A]">
                      {activeRequest.estimatedResolution}
                    </p>
                  </div>
                </div>

                {/* Customer Notes */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Your Notes
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-700">
                    {activeRequest.customerNotes}
                  </p>
                </div>

                {/* Timeline */}
                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Progress Timeline
                  </h3>
                  <ol className="space-y-4">
                    {activeRequest.timeline.map((step, index) => {
                      const isLast = index === activeRequest.timeline.length - 1;
                      return (
                        <li key={step.id} className="relative flex gap-3">
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-2.5 top-6 h-full w-px ${
                                step.completed ? 'bg-indigo-300' : 'bg-slate-200'
                              }`}
                            />
                          )}
                          <div className="relative z-10 mt-0.5 shrink-0">
                            {step.completed ? (
                              <CheckCircle2 className="h-5 w-5 text-indigo-600 bg-white" />
                            ) : step.current ? (
                              <Clock className="h-5 w-5 text-amber-500 bg-white" />
                            ) : (
                              <span className="block h-5 w-5 rounded-full border-2 border-slate-200 bg-white" />
                            )}
                          </div>
                          <div className="flex-1 pb-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`text-sm font-medium ${
                                  step.completed || step.current
                                    ? 'text-[#0F172A]'
                                    : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </span>
                              <span className="text-xs text-slate-500">
                                {step.timestamp}
                              </span>
                            </div>
                            {step.note && (
                              <p className="mt-1 text-xs text-slate-600">
                                {step.note}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
