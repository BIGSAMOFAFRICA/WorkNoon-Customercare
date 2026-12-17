import { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Clock3,
  LogOut,
  RefreshCcw,
  Search,
  ShieldCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { adminApi, type AdminStats } from '../../services/adminApi';

type Tab = 'overview' | 'refunds' | 'customers';

function statusBadge(status: string) {
  if (status === 'APPROVED') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (status === 'DENIED') return 'border-rose-200 bg-rose-50 text-rose-700';
  return 'border-amber-200 bg-amber-50 text-amber-800';
}

function effectiveRefundStatus(refund: any) {
  if (refund.decisionOutcome === 'PENDING_REVIEW') {
    return 'PENDING';
  }
  return refund.decisionOutcome;
}

export function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [chartStatus, setChartStatus] = useState<Array<{ status: string; count: number }>>([]);
  const [chartTime, setChartTime] = useState<Array<{ date: string; count: number }>>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [refundPage, setRefundPage] = useState(1);
  const [refundTotal, setRefundTotal] = useState(0);
  const [refundTotalPages, setRefundTotalPages] = useState(1);
  const [refundSort, setRefundSort] = useState<'NEWEST' | 'OLDEST'>('NEWEST');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [refundStatus, setRefundStatus] = useState('ALL');
  const [selectedRefund, setSelectedRefund] = useState<any | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [reviewReason, setReviewReason] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getDashboard();
      setStats(data.stats);
      setChartStatus(data.charts.refundStatus);
      setChartTime(data.charts.refundsOverTime);
      setRecentActivity(data.recentActivity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const loadRefunds = async (targetPage = refundPage, quiet = false) => {
    if (!quiet) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await adminApi.listRefunds(
        search,
        refundStatus,
        refundSort,
        targetPage
      );
      setRefunds(data.refunds);
      setRefundPage(data.pagination.page);
      setRefundTotal(data.pagination.total);
      setRefundTotalPages(Math.max(1, data.pagination.totalPages));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load refunds');
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  const loadCustomers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.listCustomers(search);
      setCustomers(data.customers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'overview') void loadOverview();
    if (tab === 'refunds') void loadRefunds();
    if (tab === 'customers') void loadCustomers();
  }, [tab]);

  useEffect(() => {
    if (tab !== 'refunds') return;
    const interval = window.setInterval(() => {
      void loadRefunds(refundPage, true);
      const selectedId = selectedRefund?.id;
      if (selectedId) {
        void adminApi
          .getRefund(selectedId)
          .then(({ refund }) => {
            setSelectedRefund((current: any) =>
              current?.id === selectedId ? refund : current
            );
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : 'Unable to refresh refund details');
          });
      }
    }, 15000);
    return () => window.clearInterval(interval);
  }, [tab, refundPage, refundStatus, refundSort, search, selectedRefund?.id]);

  const openRefund = async (id: string) => {
    setError(null);
    try {
      const data = await adminApi.getRefund(id);
      setSelectedRefund(data.refund);
      setReviewReason('');
      setReviewNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load refund');
    }
  };

  const openCustomer = async (id: string) => {
    setError(null);
    try {
      const data = await adminApi.getCustomer(id);
      setSelectedCustomer({ ...data.customer, refundCounts: data.refundCounts });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer');
    }
  };

  const requestAiAssessment = async () => {
    if (!selectedRefund) return;
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const { refund } = await adminApi.requestRefundAiAssessment(selectedRefund.id);
      setSelectedRefund(refund);
      await loadRefunds(refundPage, true);
      setSuccessMessage(
        `AI assessment completed for ${refund.requestNumber}. Its recommendation is advisory; an administrator must make the final decision.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request AI assessment');
    } finally {
      setLoading(false);
    }
  };

  const review = async (
    action: 'APPROVE' | 'DENY' | 'ESCALATE' | 'REQUEST_INFO'
  ) => {
    if (!selectedRefund) return;
    if (action !== 'APPROVE' && reviewReason.trim().length < 10) {
      setError(
        action === 'DENY'
          ? 'A denial reason of at least 10 characters is required.'
          : action === 'REQUEST_INFO'
            ? 'Describe the additional information requested in at least 10 characters.'
            : 'Provide an escalation reason of at least 10 characters.'
      );
      return;
    }
    const actionLabel =
      action === 'REQUEST_INFO'
        ? 'request additional information'
        : action === 'ESCALATE'
          ? 'escalate'
          : action === 'APPROVE'
            ? 'approve'
            : 'reject';
    if (!window.confirm(`Confirm ${actionLabel} for ${selectedRefund.requestNumber}?`)) return;
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await adminApi.reviewRefund(selectedRefund.id, {
        action,
        reason: reviewReason,
        notes: reviewNotes,
      });
      await openRefund(selectedRefund.id);
      await loadRefunds(refundPage);
      setSuccessMessage(`Refund ${selectedRefund.requestNumber} updated successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review');
    } finally {
      setLoading(false);
    }
  };

  const statCards: Array<[string, number | string, LucideIcon]> = stats
    ? [
        ['Customers', stats.totalCustomers, Users],
        ['Orders', stats.totalOrders, Activity],
        ['Refunds', stats.totalRefunds, RefreshCcw],
        ['Pending', stats.pendingRefunds, Clock3],
        ['Approved', stats.approvedRefunds, CheckCircle2],
        ['Denied', stats.deniedRefunds, Ban],
        ['Escalated', stats.escalatedRefunds, Clock3],
        ['Requested amount', `$${stats.totalRequestedAmount.toFixed(2)}`, RefreshCcw],
        ['Approved amount', `$${stats.totalApprovedAmount.toFixed(2)}`, CheckCircle2],
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-50 text-[#0F172A]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F172A] text-indigo-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wider">WORKNOON</p>
              <p className="text-[11px] text-slate-500">Admin Console</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold">{user?.fullName}</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <PageHeader
          title="Administrator Dashboard"
          description="Refund operations, customer records, and real-time PostgreSQL analytics."
        />

        <nav className="mt-5 flex overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
          {([
            ['overview', 'Overview'],
            ['refunds', 'Refund Management'],
            ['customers', 'Customers'],
          ] as Array<[Tab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {error && (
          <Card className="mt-4 border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</Card>
        )}
        {successMessage && (
          <Card className="mt-4 border-emerald-200 bg-emerald-50 text-sm text-emerald-800">
            {successMessage}
          </Card>
        )}

        {tab === 'overview' && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
              {statCards.map(([label, value, Icon]) => (
                <Card key={String(label)} className="space-y-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-semibold uppercase">{String(label)}</span>
                    <Icon className="h-4 w-4 text-indigo-600" />
                  </div>
                  <p className="text-xl font-semibold">{loading ? '—' : String(value)}</p>
                </Card>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <h2 className="text-sm font-semibold">Refund status distribution</h2>
                <div className="mt-4 space-y-3">
                  {chartStatus.map((item) => (
                    <div key={item.status}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className={item.status === 'APPROVED' ? 'text-emerald-700' : item.status === 'DENIED' ? 'text-rose-700' : 'text-amber-700'}>{item.status}</span>
                        <span>{item.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100">
                        <div className={`h-2 rounded-full ${item.status === 'APPROVED' ? 'bg-emerald-500' : item.status === 'DENIED' ? 'bg-rose-500' : 'bg-amber-500'}`} style={{ width: `${stats?.totalRefunds ? Math.max(3, item.count / stats.totalRefunds * 100) : 0}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card>
                <h2 className="text-sm font-semibold">Refund requests over time</h2>
                <div className="mt-4 flex h-28 items-end gap-1">
                  {chartTime.map((item) => (
                    <div key={item.date} className="flex h-full flex-1 items-end" title={`${item.date}: ${item.count}`}>
                      <div className="w-full rounded-t bg-indigo-500" style={{ height: `${Math.max(8, item.count * 12)}%` }} />
                    </div>
                  ))}
                  {chartTime.length === 0 && <p className="m-auto text-xs text-slate-400">No refund activity</p>}
                </div>
              </Card>
            </div>

            <Card>
              <h2 className="text-sm font-semibold">Recent refund activity</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {recentActivity.map((item) => (
                  <div key={item.id} className="py-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="font-medium">{item.action.replaceAll('_', ' ')}</span>
                      <span className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                    {item.details && <p className="mt-1 text-xs text-slate-500">{item.details}</p>}
                  </div>
                ))}
                {recentActivity.length === 0 && <p className="py-6 text-center text-sm text-slate-400">No recent activity</p>}
              </div>
            </Card>
          </div>
        )}

        {tab === 'refunds' && (
          <div className="mt-6 space-y-4">
            <Card className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void loadRefunds()} placeholder="Search customer, email, refund ID or order ID..." className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm" />
              </div>
              <select
                value={refundStatus}
                onChange={(e) => {
                  setRefundStatus(e.target.value);
                  setRefundPage(1);
                }}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="ALL">All statuses</option>
                <option value="PENDING">Pending review</option>
                <option value="APPROVED">Approved</option>
                <option value="DENIED">Denied</option>
                <option value="ESCALATED">Escalated</option>
              </select>
              <select
                value={refundSort}
                onChange={(e) => {
                  setRefundSort(e.target.value as 'NEWEST' | 'OLDEST');
                  setRefundPage(1);
                }}
                aria-label="Sort refunds by submission date"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="NEWEST">Newest first</option>
                <option value="OLDEST">Oldest first</option>
              </select>
              <Button onClick={() => void loadRefunds(1)} disabled={loading}>
                <Search className="h-4 w-4" /> Search
              </Button>
              <Button
                variant="secondary"
                onClick={() => void loadRefunds(refundPage)}
                disabled={loading}
              >
                <RefreshCcw className="h-4 w-4" /> Refresh
              </Button>
            </Card>

            <Card padding="none" className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Refund</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Order / Product</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">AI assessment</th>
                    <th className="px-4 py-3">Recommendation</th>
                    <th className="px-4 py-3">Policy / risk</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {refunds.map((refund) => (
                    <tr key={refund.id} className="cursor-pointer hover:bg-slate-50" onClick={() => void openRefund(refund.id)}>
                      <td className="px-4 py-3 font-semibold">{refund.requestNumber}</td>
                      <td className="px-4 py-3"><p className="font-medium">{refund.customer?.user?.fullName}</p><p className="text-xs text-slate-500">{refund.customer?.user?.email}</p></td>
                      <td className="px-4 py-3"><p className="font-medium">{refund.order?.orderNumber}</p><p className="text-xs text-slate-500">{refund.product?.name}</p></td>
                      <td className="px-4 py-3 text-xs">{String(refund.reason).replaceAll('_', ' ')}</td>
                      <td className="max-w-56 px-4 py-3 text-xs text-slate-600">
                        {refund.aiSummary ?? refund.aiExplanation ?? 'AI analysis pending'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {refund.aiRecommendation ?? '—'}
                      </td>
                      <td className="max-w-52 px-4 py-3 text-xs text-slate-600">
                        <p>{refund.policyRulesTriggered?.join(', ') || 'No policy flags'}</p>
                        {Array.isArray(refund.aiRiskFlags) && refund.aiRiskFlags.length > 0 && (
                          <p className="mt-1 text-rose-700">Risk: {refund.aiRiskFlags.join(', ')}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">${Number(refund.requestedAmount).toFixed(2)}</td>
                      <td className="px-4 py-3"><span className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${statusBadge(effectiveRefundStatus(refund))}`}>{effectiveRefundStatus(refund)}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{new Date(refund.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {refunds.length === 0 && <p className="py-10 text-center text-sm text-slate-400">No refund requests match this filter</p>}
            </Card>
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-xs text-slate-500">
                {refundTotal} request{refundTotal === 1 ? '' : 's'} · Page {refundPage} of {refundTotalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={loading || refundPage <= 1}
                  onClick={() => {
                    const targetPage = refundPage - 1;
                    setRefundPage(targetPage);
                    void loadRefunds(targetPage);
                  }}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={loading || refundPage >= refundTotalPages}
                  onClick={() => {
                    const targetPage = refundPage + 1;
                    setRefundPage(targetPage);
                    void loadRefunds(targetPage);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}

        {tab === 'customers' && (
          <div className="mt-6 space-y-4">
            <Card className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void loadCustomers()} placeholder="Search name or email..." className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm" />
              </div>
              <Button onClick={() => void loadCustomers()}><Search className="h-4 w-4" /> Search</Button>
            </Card>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customers.map((customer) => (
                <Card key={customer.id} className="cursor-pointer space-y-3" onClick={() => void openCustomer(customer.id)}>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{customer.user?.fullName?.split(' ').map((x: string) => x[0]).join('').slice(0, 2)}</div>
                    <div><p className="text-sm font-semibold">{customer.user?.fullName}</p><p className="text-xs text-slate-500">{customer.user?.email}</p></div>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500"><span>{customer._count?.orders ?? 0} orders</span><span>{customer._count?.refundRequests ?? 0} refunds</span></div>
                </Card>
              ))}
            </div>
            {customers.length === 0 && <Card className="py-10 text-center text-sm text-slate-400">No customers found</Card>}
          </div>
        )}
      </main>

      {selectedRefund && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30" role="dialog" aria-modal="true">
          <div className="h-full w-full overflow-y-auto bg-white p-5 shadow-2xl sm:max-w-xl sm:p-7">
            <div className="flex items-start justify-between">
              <div><p className="text-xs text-slate-500">Refund detail</p><h2 className="text-xl font-semibold">{selectedRefund.requestNumber}</h2></div>
              <button type="button" onClick={() => setSelectedRefund(null)} className="rounded-lg p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 space-y-5">
              <Card className="space-y-2 text-sm">
                <p><span className="text-slate-500">Customer:</span> {selectedRefund.customer?.user?.fullName}</p>
                <p><span className="text-slate-500">Email:</span> {selectedRefund.customer?.user?.email}</p>
                <p><span className="text-slate-500">Order:</span> {selectedRefund.order?.orderNumber}</p>
                <p><span className="text-slate-500">Order date:</span> {new Date(selectedRefund.order?.orderDate).toLocaleString()}</p>
                <p><span className="text-slate-500">Product:</span> {selectedRefund.product?.name}</p>
                <p><span className="text-slate-500">Product SKU:</span> {selectedRefund.product?.sku}</p>
                <p><span className="text-slate-500">Product price:</span> ${Number(selectedRefund.product?.price ?? 0).toFixed(2)}</p>
                <p><span className="text-slate-500">Product description:</span> {selectedRefund.product?.description}</p>
                <p><span className="text-slate-500">Amount:</span> ${Number(selectedRefund.requestedAmount).toFixed(2)}</p>
                <p><span className="text-slate-500">Reason:</span> {selectedRefund.reason}</p>
                <p><span className="text-slate-500">Submitted:</span> {new Date(selectedRefund.createdAt).toLocaleString()}</p>
              </Card>
              <Card className="space-y-2">
                <h3 className="text-sm font-semibold">Customer complaint</h3>
                <p className="text-sm text-slate-600">{selectedRefund.explanation}</p>
              </Card>
              <Card className="space-y-3">
                <h3 className="text-sm font-semibold">AI-generated assistance · Gemini</h3>
                {selectedRefund.aiAnalysisStatus === 'AVAILABLE' ? (
                  <>
                    {selectedRefund.aiProductSummary && <p className="text-xs"><span className="font-semibold">Product summary:</span> {selectedRefund.aiProductSummary}</p>}
                    {selectedRefund.aiComplaintSummary && <p className="text-xs"><span className="font-semibold">Complaint summary:</span> {selectedRefund.aiComplaintSummary}</p>}
                    <p className="text-sm text-slate-600">{selectedRefund.aiSummary}</p>
                    <p className="text-xs"><span className="font-semibold">Detected issue:</span> {selectedRefund.aiDetectedIssue}</p>
                    <p className="text-xs"><span className="font-semibold">Recommendation:</span> {selectedRefund.aiRecommendation}</p>
                    {selectedRefund.aiExplanation && <p className="text-xs"><span className="font-semibold">Explanation:</span> {selectedRefund.aiExplanation}</p>}
                    {selectedRefund.aiExtractedDetails && typeof selectedRefund.aiExtractedDetails === 'object' && (
                      <div className="text-xs">
                        <p className="font-semibold">Extracted facts</p>
                        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                          {Object.entries(selectedRefund.aiExtractedDetails).map(([label, value]) => (
                            <div key={label} className="contents">
                              <dt className="text-slate-500">{label.replaceAll('_', ' ')}</dt>
                              <dd>{String(value ?? '—')}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                    {Array.isArray(selectedRefund.aiRiskFlags) && selectedRefund.aiRiskFlags.length > 0 && <p className="text-xs"><span className="font-semibold">Risk flags:</span> {selectedRefund.aiRiskFlags.join(', ')}</p>}
                    {Array.isArray(selectedRefund.aiMissingInformation) && selectedRefund.aiMissingInformation.length > 0 && <p className="text-xs"><span className="font-semibold">Missing information:</span> {selectedRefund.aiMissingInformation.join(', ')}</p>}
                    {Array.isArray(selectedRefund.aiEligibilityObservations) && selectedRefund.aiEligibilityObservations.length > 0 && <p className="text-xs"><span className="font-semibold">Eligibility observations:</span> {selectedRefund.aiEligibilityObservations.join(', ')}</p>}
                    <p className="text-xs text-amber-700">Advisory only. Gemini never makes the final refund decision.</p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">{selectedRefund.aiAnalysisStatus === 'FAILED' ? 'AI analysis unavailable.' : 'AI analysis is still processing.'}</p>
                )}
                {selectedRefund.requiresHumanReview && selectedRefund.humanReviewStatus !== 'REVIEWED' && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <p className="text-xs text-slate-500">
                      Request a fresh AI recommendation for this case. It does not approve or deny the refund.
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => void requestAiAssessment()}
                      disabled={loading || selectedRefund.aiAnalysisStatus === 'ANALYSING' || selectedRefund.aiAnalysisStatus === 'EXTRACTING'}
                    >
                      {selectedRefund.aiAnalysisStatus === 'AVAILABLE' ? 'Refresh AI assessment' : 'Request AI assessment'}
                    </Button>
                  </div>
                )}
              </Card>
              <Card className="space-y-2">
                <h3 className="text-sm font-semibold">Deterministic policy evaluation</h3>
                <p className="text-sm text-slate-600">{selectedRefund.decisionExplanation}</p>
                {selectedRefund.policyDecisionOutcome && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold">Deterministic policy outcome:</span>{' '}
                    {selectedRefund.policyDecisionOutcome}
                  </p>
                )}
                {selectedRefund.policyDecisionExplanation && (
                  <p className="text-xs text-slate-600">{selectedRefund.policyDecisionExplanation}</p>
                )}
                <p className="text-xs text-slate-500">{selectedRefund.policyRulesTriggered?.join(', ')}</p>
                <p className="text-xs font-semibold">
                  Current refund status: {effectiveRefundStatus(selectedRefund)}
                </p>
                <p className="text-xs text-slate-500">
                  Human review: {selectedRefund.humanReviewStatus}
                  {selectedRefund.reviewedByName ? ` · reviewed by ${selectedRefund.reviewedByName}` : ''}
                  {selectedRefund.reviewedAt ? ` · ${new Date(selectedRefund.reviewedAt).toLocaleString()}` : ''}
                </p>
              </Card>
              {selectedRefund.requiresHumanReview && selectedRefund.humanReviewStatus !== 'REVIEWED' && (
                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold">Human review</h3>
                  <p className="text-xs text-slate-500">
                    Approving records the approved amount; it does not initiate a payment transfer.
                  </p>
                  <textarea value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} placeholder="Decision note, rejection reason, escalation reason, or information requested..." rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                  <textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Internal administrative notes (optional)" rows={2} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => void review('APPROVE')} disabled={loading}><CheckCircle2 className="h-4 w-4" /> Approve refund</Button>
                    <Button variant="secondary" onClick={() => void review('DENY')} disabled={loading}><Ban className="h-4 w-4" /> Deny</Button>
                    <Button variant="secondary" onClick={() => void review('ESCALATE')} disabled={loading}>Escalate</Button>
                    <Button variant="secondary" onClick={() => void review('REQUEST_INFO')} disabled={loading}>Request information</Button>
                  </div>
                </Card>
              )}
              <Card>
                <h3 className="text-sm font-semibold">Audit history</h3>
                <div className="mt-3 space-y-2">
                  {selectedRefund.auditLogs?.map((log: any) => (
                    <div key={log.id} className="border-l-2 border-indigo-200 pl-3 text-xs">
                      <p className="font-semibold">{log.action.replaceAll('_', ' ')}</p>
                      {log.adminName && <p className="text-slate-500">By {log.adminName}</p>}
                      {log.details && <p className="text-slate-500">{log.details}</p>}
                      <p className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex justify-between"><div><p className="text-xs text-slate-500">Customer profile</p><h2 className="text-xl font-semibold">{selectedCustomer.user?.fullName}</h2></div><button type="button" onClick={() => setSelectedCustomer(null)} className="rounded-lg p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
            <div className="mt-5 space-y-4">
              <Card className="grid gap-2 text-sm sm:grid-cols-2"><p><span className="text-slate-500">Email:</span> {selectedCustomer.user?.email}</p><p><span className="text-slate-500">Phone:</span> {selectedCustomer.user?.phone ?? '—'}</p><p><span className="text-slate-500">Company:</span> {selectedCustomer.user?.company ?? '—'}</p><p><span className="text-slate-500">Created:</span> {new Date(selectedCustomer.user?.createdAt).toLocaleDateString()}</p></Card>
              <Card className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {([
                  ['Pending', 'PENDING_REVIEW'],
                  ['Escalated', 'ESCALATED'],
                  ['Approved', 'APPROVED'],
                  ['Rejected', 'DENIED'],
                ] as Array<[string, string]>).map(([label, key]) => (
                  <div key={key}>
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="font-semibold">{selectedCustomer.refundCounts?.[key] ?? 0}</p>
                  </div>
                ))}
              </Card>
              <Card>
                <h3 className="text-sm font-semibold">Orders</h3>
                <div className="mt-3 space-y-2">
                  {selectedCustomer.orders?.map((order: any) => (
                    <div key={order.id} className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                      <span>{order.orderNumber}</span>
                      <span className="text-slate-500">{order.status}</span>
                    </div>
                  ))}
                </div>
              </Card>
              <Card>
                <h3 className="text-sm font-semibold">Refund history</h3>
                <div className="mt-3 space-y-2">
                  {selectedCustomer.refundRequests?.map((refund: any) => (
                    <div key={refund.id} className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                      <span>{refund.requestNumber}</span>
                      <span className={refund.decisionOutcome === 'APPROVED' ? 'text-emerald-700' : refund.decisionOutcome === 'DENIED' ? 'text-rose-700' : 'text-amber-700'}>{refund.decisionOutcome}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
