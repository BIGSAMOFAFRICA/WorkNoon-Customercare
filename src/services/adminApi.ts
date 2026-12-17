export interface AdminStats {
  totalCustomers: number;
  totalOrders: number;
  totalRefunds: number;
  pendingRefunds: number;
  approvedRefunds: number;
  deniedRefunds: number;
  escalatedRefunds: number;
  totalRequestedAmount: number;
  totalApprovedAmount: number;
}

async function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Unable to reach the server. Check that the application is running and try again.');
    }
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Admin request failed');
  return data as T;
}

export const adminApi = {
  getDashboard() {
    return adminFetch<{
      stats: AdminStats;
      charts: {
        refundStatus: Array<{ status: string; count: number }>;
        refundsOverTime: Array<{ date: string; count: number }>;
      };
      recentActivity: Array<{
        id: string;
        action: string;
        details: string | null;
        adminName: string | null;
        createdAt: string;
      }>;
    }>('/api/admin/dashboard/stats');
  },
  listRefunds(
    search = '',
    status = 'ALL',
    sort = 'NEWEST',
    page = 1,
    pageSize = 25
  ) {
    const params = new URLSearchParams({
      search,
      status,
      sort,
      page: String(page),
      pageSize: String(pageSize),
    });
    return adminFetch<{
      refunds: any[];
      pagination: { page: number; pageSize: number; total: number; totalPages: number };
    }>(`/api/admin/refunds?${params}`);
  },
  getRefund(id: string) {
    return adminFetch<{ refund: any }>(`/api/admin/refunds/${encodeURIComponent(id)}`);
  },
  requestRefundAiAssessment(id: string) {
    return adminFetch<{ refund: any }>(
      `/api/admin/refunds/${encodeURIComponent(id)}/ai-assessment`,
      { method: 'POST' }
    );
  },
  reviewRefund(id: string, body: { action: 'APPROVE' | 'DENY' | 'ESCALATE' | 'REQUEST_INFO'; reason?: string; notes?: string }) {
    return adminFetch<{ refund: any }>(`/api/admin/refunds/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  listCustomers(search = '') {
    const params = new URLSearchParams(search ? { search } : {});
    return adminFetch<{ customers: any[] }>(`/api/admin/customers?${params}`);
  },
  getCustomer(id: string) {
    return adminFetch<{
      customer: any;
      refundCounts: Record<string, number>;
    }>(`/api/admin/customers/${encodeURIComponent(id)}`);
  },
};
