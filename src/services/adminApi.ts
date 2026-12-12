export interface AdminStats {
  totalCustomers: number;
  totalOrders: number;
  totalRefunds: number;
  pendingRefunds: number;
  approvedRefunds: number;
  deniedRefunds: number;
  escalatedRefunds: number;
  totalApprovedAmount: number;
}

async function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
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
  listRefunds(search = '', status = 'ALL', sort = 'NEWEST') {
    const params = new URLSearchParams({ search, status, sort });
    return adminFetch<{ refunds: any[] }>(`/api/admin/refunds?${params}`);
  },
  getRefund(id: string) {
    return adminFetch<{ refund: any }>(`/api/admin/refunds/${encodeURIComponent(id)}`);
  },
  reviewRefund(id: string, body: { action: 'APPROVE' | 'DENY' | 'REQUEST_INFO'; reason?: string; notes?: string }) {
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
    return adminFetch<{ customer: any }>(`/api/admin/customers/${encodeURIComponent(id)}`);
  },
};
