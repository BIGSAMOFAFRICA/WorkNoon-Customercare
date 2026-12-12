import { useState } from 'react';
import { Bell, Check } from 'lucide-react';
import type { CustomerNotification } from '../../services/notificationApi';

interface NotificationBellProps {
  unreadCount: number;
  notifications: CustomerNotification[];
  error?: string | null;
  onMarkRead: (id: string) => Promise<void>;
}

export function NotificationBell({
  unreadCount,
  notifications,
  error,
  onMarkRead,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const markRead = async (id: string) => {
    setMarkingId(id);
    setActionError(null);
    try {
      await onMarkRead(id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to mark this notification as read.'
      );
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-4 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-slate-500">{unreadCount} unread</p>
          </div>
          {(error || actionError) && (
            <p className="px-4 py-2 text-xs text-rose-700">{actionError ?? error}</p>
          )}
          <div className="max-h-[min(65vh,28rem)] overflow-y-auto">
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`border-b border-slate-100 px-4 py-3 ${
                  notification.readAt ? 'bg-white' : 'bg-indigo-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{notification.title}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      {notification.message}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {new Date(notification.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!notification.readAt && (
                    <button
                      type="button"
                      onClick={() => void markRead(notification.id)}
                      disabled={markingId === notification.id}
                      aria-label="Mark notification as read"
                      title="Mark as read"
                      className="shrink-0 rounded-md p-1.5 text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            ))}
            {notifications.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No notifications yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
