export interface CustomerNotification {
  id: string;
  type:
    | 'REFUND_SUBMITTED'
    | 'REFUND_APPROVED'
    | 'REFUND_REJECTED'
    | 'REFUND_ESCALATED'
    | 'REFUND_INFO_REQUESTED';
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
  refundRequest: { requestNumber: string } | null;
}

async function notificationFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Unable to load notifications');
  }
  return data as T;
}

export const notificationApi = {
  listMine() {
    return notificationFetch<{
      unreadCount: number;
      notifications: CustomerNotification[];
    }>('/api/notifications/me');
  },
  markAsRead(id: string) {
    return notificationFetch<{ notification: { id: string; readAt: string } }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' }
    );
  },
};
